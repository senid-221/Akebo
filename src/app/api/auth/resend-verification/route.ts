import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isSameOriginRequest } from "@/lib/auth";
import { enforceAuthRateLimit } from "@/lib/auth-rate-limit";
import { createOpaqueToken, getAppUrl, sendAuthEmail } from "@/lib/auth-email";

export const runtime = "nodejs";
const schema = z.object({ email: z.string().trim().email().max(254) });

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  const email = parsed.data.email.toLowerCase();
  try {
    const limit = await enforceAuthRateLimit(request, email, "verify-resend");
    if (!limit.allowed) return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, emailVerifiedAt: true } });
    if (user && !user.emailVerifiedAt) {
      await prisma.emailVerificationToken.deleteMany({ where: { userId: user.id } });
      const { token, tokenHash } = createOpaqueToken();
      await prisma.emailVerificationToken.create({ data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } });
      const url = `${getAppUrl(request.url)}/verify-email?token=${encodeURIComponent(token)}`;
      await sendAuthEmail({ to: user.email, subject: "Verify your AKEBO account", text: `Verify your AKEBO email within 24 hours: ${url}`, html: `<p><a href="${url}">Verify your AKEBO email</a></p><p>This link expires in 24 hours.</p>` });
    }
    return NextResponse.json({ message: "If the account is unverified, a new verification link will be sent." });
  } catch (error) {
    console.error("Resend verification failed", error);
    return NextResponse.json({ error: "Could not send verification email. Please try again later." }, { status: 503 });
  }
}
