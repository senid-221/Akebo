import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser, isSameOriginRequest } from "@/lib/auth";

export const runtime = "nodejs";

function isAuthorizedOfficial(email: string) {
  const allowed = (process.env.AKEBO_AGRI_INTELLIGENCE_ADMINS ?? "")
    .split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(email.toLowerCase());
}

const reviewSchema = z.object({
  reportId: z.string().cuid(),
  reviewStatus: z.enum(["VERIFIED", "DISMISSED"]),
  reviewNotes: z.string().trim().max(1000).optional().default(""),
});

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!isAuthorizedOfficial(user.email)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });

  try {
    const reports = await prisma.diseaseReport.findMany({
      where: { reviewStatus: "PENDING" },
      select: {
        id: true, crop: true, suspectedIssue: true, severity: true, symptoms: true,
        affectedArea: true, observedAt: true, createdAt: true,
        farm: { select: { district: true, sector: true } },
      },
      orderBy: [{ severity: "desc" }, { observedAt: "asc" }],
      take: 100,
    });
    return NextResponse.json({ reports });
  } catch (error) {
    console.error("GET official disease review queue failed", error);
    return NextResponse.json({ error: "Could not load review queue. Apply the latest database migration." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!isAuthorizedOfficial(user.email)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid review decision.", details: parsed.error.flatten() }, { status: 400 });

  try {
    const existing = await prisma.diseaseReport.findFirst({
      where: { id: parsed.data.reportId, reviewStatus: "PENDING" },
      select: { id: true, crop: true, suspectedIssue: true, farm: { select: { ownerId: true } } },
    });
    if (!existing) return NextResponse.json({ error: "Pending report not found. It may already have been reviewed." }, { status: 404 });

    const reviewedAt = new Date();
    const message = parsed.data.reviewStatus === "VERIFIED"
      ? `An authorized agriculture official reviewed your ${existing.crop} observation (${existing.suspectedIssue}) and marked it verified for follow-up. This does not by itself confirm a wider outbreak.`
      : `An authorized agriculture official reviewed your ${existing.crop} observation (${existing.suspectedIssue}) and did not verify it. Please continue monitoring and consult a local agronomist if symptoms persist.`;

    const result = await prisma.$transaction(async tx => {
      const report = await tx.diseaseReport.update({
        where: { id: existing.id },
        data: {
          reviewStatus: parsed.data.reviewStatus,
          reviewNotes: parsed.data.reviewNotes || null,
          reviewedAt,
          reviewedByEmail: user.email,
        },
        select: { id: true, reviewStatus: true, reviewedAt: true },
      });
      if (existing.farm.ownerId) {
        await tx.farmNotification.create({
          data: {
            userId: existing.farm.ownerId,
            title: parsed.data.reviewStatus === "VERIFIED" ? "Crop observation reviewed" : "Crop observation update",
            message,
            type: parsed.data.reviewStatus === "VERIFIED" ? "AGRICULTURE_VERIFIED" : "AGRICULTURE_REVIEW",
          },
        });
      }
      return report;
    });
    return NextResponse.json({ report: result });
  } catch (error) {
    console.error("PATCH official disease review failed", error);
    return NextResponse.json({ error: "Could not save the official review." }, { status: 503 });
  }
}
