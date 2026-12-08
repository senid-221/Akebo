import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

const MIN_REPORTS_TO_DISPLAY = 3;
const LOOKBACK_DAYS = 90;

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const allowedEmails = (process.env.AKEBO_AGRI_INTELLIGENCE_ADMINS ?? "")
    .split(",")
    .map(value => value.trim().toLowerCase())
    .filter(Boolean);
  if (!allowedEmails.includes(user.email.toLowerCase())) {
    return NextResponse.json({ error: "You are not authorized to view national agriculture intelligence." }, { status: 403 });
  }

  const since = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  try {
    const reports = await prisma.diseaseReport.findMany({
      where: { observedAt: { gte: since } },
      select: {
        crop: true,
        suspectedIssue: true,
        severity: true,
        status: true,
        farm: { select: { district: true } },
      },
      orderBy: { observedAt: "desc" },
      take: 10000,
    });

    const districts = new Map<string, number>();
    const crops = new Map<string, number>();
    const issues = new Map<string, number>();
    const severities = { LOW: 0, MODERATE: 0, HIGH: 0 };
    const statuses = { OPEN: 0, MONITORING: 0, RESOLVED: 0 };

    for (const report of reports) {
      const district = report.farm.district?.trim();
      if (district) districts.set(district, (districts.get(district) ?? 0) + 1);
      crops.set(report.crop, (crops.get(report.crop) ?? 0) + 1);
      issues.set(report.suspectedIssue, (issues.get(report.suspectedIssue) ?? 0) + 1);
      if (report.severity in severities) severities[report.severity as keyof typeof severities] += 1;
      if (report.status in statuses) statuses[report.status as keyof typeof statuses] += 1;
    }

    const suppressSmallGroups = (map: Map<string, number>) =>
      [...map.entries()]
        .filter(([, count]) => count >= MIN_REPORTS_TO_DISPLAY)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);

    const suppressCounts = <T extends Record<string, number>>(counts: T) =>
      Object.fromEntries(Object.entries(counts).map(([key, count]) => [key, count >= MIN_REPORTS_TO_DISPLAY ? count : null]));

    return NextResponse.json({
      periodDays: LOOKBACK_DAYS,
      generatedAt: new Date().toISOString(),
      totalReports: reports.length >= MIN_REPORTS_TO_DISPLAY ? reports.length : null,
      privacyThreshold: MIN_REPORTS_TO_DISPLAY,
      districts: suppressSmallGroups(districts),
      crops: suppressSmallGroups(crops),
      suspectedIssues: suppressSmallGroups(issues),
      severities: suppressCounts(severities),
      statuses: suppressCounts(statuses),
      notice: "Aggregated farmer-submitted observations only. These are not verified diagnoses or confirmed outbreak alerts. Small groups are suppressed.",
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("National agriculture intelligence query failed", error);
    return NextResponse.json({ error: "Could not load national agriculture intelligence." }, { status: 503 });
  }
}
