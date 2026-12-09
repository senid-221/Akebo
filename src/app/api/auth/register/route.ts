import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, isSameOriginRequest } from "@/lib/auth";
import { enforceAuthRateLimit } from "@/lib/auth-rate-limit";
import { createOpaqueToken, getAppUrl, sendAuthEmail } from "@/lib/auth-email";

export const runtime = "nodejs";
const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
});

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Please enter a valid name, email, and password of at least 10 characters.", details: parsed.error.flatten() }, { status: 400 });
  const email = parsed.data.email.toLowerCase();
  try {
    const limit = await enforceAuthRateLimit(request, email, "register");
    if (!limit.allowed) return NextResponse.json({ error: "Too many registration attempts. Please try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, emailVerifiedAt: true },
    });
    if (existing?.emailVerifiedAt) {
      return NextResponse.json({ error: "An account with this email already exists. Please sign in instead." }, { status: 409 });
    }

    const user = existing ?? await prisma.user.create({
      data: { name: parsed.data.name, email, passwordHash: await hashPassword(parsed.data.password) },
      select: { id: true, name: true, email: true },
    });

    // Rotate any previous link so a failed delivery can be retried safely.
    await prisma.emailVerificationToken.deleteMany({ where: { userId: user.id } });
    const { token, tokenHash } = createOpaqueToken();
    await prisma.emailVerificationToken.create({ data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } });
    const url = `${getAppUrl(request.url)}/verify-email?token=${encodeURIComponent(token)}`;
    await sendAuthEmail({
      to: user.email,
      subject: "Verify your AKEBO account",
      text: `Welcome to AKEBO. Verify your email within 24 hours: ${url}`,
      html: `<p>Welcome to AKEBO AI Agriculture.</p><p><a href="${url}">Verify your email address</a></p><p>This link expires in 24 hours.</p>`,
    });
    return NextResponse.json({ message: existing ? "Your account is awaiting verification. A new verification link has been sent." : "Account created. Check your email for a verification link." }, { status: existing ? 200 : 201 });
  } catch (error) {

  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    console.error("Registration failed", error);
    return NextResponse.json({ error: "Could not create account or send verification email. Check email service configuration and try again." }, { status: 503 });
  }
}
