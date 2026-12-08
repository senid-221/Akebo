import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser, isSameOriginRequest } from "@/lib/auth";

export const runtime = "nodejs";

function authorized(email: string) {
  return (process.env.AKEBO_AGRI_INTELLIGENCE_ADMINS ?? "")
    .split(",").map(value => value.trim().toLowerCase()).filter(Boolean)
    .includes(email.toLowerCase());
}

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!authorized(user.email)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  try {
    const [districtRows, alerts] = await Promise.all([
      prisma.farm.findMany({
        where: { district: { not: null } },
        distinct: ["district"],
        select: { district: true },
        orderBy: { district: "asc" },
      }),
      prisma.agricultureAlert.findMany({
        where: { expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true, title: true, district: true, crop: true, level: true,
          expiresAt: true, createdAt: true,
        },
      }),
    ]);
    return NextResponse.json({
      districts: districtRows.map(row => row.district).filter((value): value is string => Boolean(value)),
      alerts,
    });
  } catch (error) {
    console.error("GET agriculture alerts failed", error);
    return NextResponse.json({ error: "Could not load agriculture alerts." }, { status: 503 });
  }
}

const alertSchema = z.object({
  title: z.string().trim().min(5).max(120),
  message: z.string().trim().min(20).max(1500),
  district: z.string().trim().min(2).max(80),
  crop: z.string().trim().max(80).optional().nullable(),
  level: z.enum(["ADVISORY", "WATCH", "URGENT"]).default("ADVISORY"),
  expiresInDays: z.union([z.literal(1), z.literal(3), z.literal(7)]).default(3),
  sourceReportId: z.string().cuid().optional().nullable(),
});

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!authorized(user.email)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = alertSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Please check the alert details.", details: parsed.error.flatten() }, { status: 400 });

  const data = parsed.data;
  const district = data.district.trim();
  const crop = data.crop?.trim() || null;

  try {
    if (data.sourceReportId) {
      const source = await prisma.diseaseReport.findUnique({
        where: { id: data.sourceReportId },
        select: { reviewStatus: true, farm: { select: { district: true } } },
      });
      if (!source || source.reviewStatus !== "VERIFIED") {
        return NextResponse.json({ error: "An alert linked to a report requires a verified source report." }, { status: 400 });
      }
      if ((source.farm.district ?? "").toLowerCase() !== district.toLowerCase()) {
        return NextResponse.json({ error: "The alert district must match the verified report's district." }, { status: 400 });
      }
    }

    const farms = await prisma.farm.findMany({
      where: {
        district: { equals: district, mode: "insensitive" },
        ownerId: { not: null },
        ...(crop ? { fields: { some: { cropCycles: { some: { crop: { equals: crop, mode: "insensitive" } } } } } } : {}),
      },
      select: { ownerId: true },
      take: 10000,
    });
    const recipients = [...new Set(farms.map(farm => farm.ownerId).filter((id): id is string => Boolean(id)))];
    if (!recipients.length) {
      return NextResponse.json({ error: "No matching farmer accounts were found for this district and crop selection. No alert was sent." }, { status: 409 });
    }

    const expiresAt = new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000);
    const result = await prisma.$transaction(async tx => {
      const alert = await tx.agricultureAlert.create({
        data: {
          title: data.title,
          message: data.message,
          district,
          crop,
          level: data.level,
          issuedByEmail: user.email,
          sourceReportId: data.sourceReportId || null,
          expiresAt,
        },
        select: { id: true, title: true, district: true, crop: true, level: true, expiresAt: true, createdAt: true },
      });
      await tx.farmNotification.createMany({
        data: recipients.map(userId => ({
          userId,
          title: data.title,
          message: `[${data.level}] ${data.message} Area: ${district}.${crop ? ` Crop: ${crop}.` : ""} Valid until ${expiresAt.toLocaleDateString("en-GB")}.`,
          type: "AGRICULTURE_ALERT",
        })),
      });
      return alert;
    });

    return NextResponse.json({ alert: result, recipientCount: recipients.length }, { status: 201 });
  } catch (error) {
    console.error("POST agriculture alert failed", error);
    return NextResponse.json({ error: "Could not issue the agriculture alert." }, { status: 503 });
  }
}
