import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { RWANDA_DISTRICT_CENTERS } from "@/lib/rwanda-district-centers";

export const runtime = "nodejs";

const MIN_REPORTS_TO_DISPLAY = 3;
const LOOKBACK_DAYS = 365;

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
    const [reports, activeAlertCount] = await Promise.all([
      prisma.diseaseReport.findMany({
        where: { observedAt: { gte: since } },
        select: {
          crop: true,
          suspectedIssue: true,
          severity: true,
          status: true,
          reviewStatus: true,
          observedAt: true,
          farm: { select: { district: true } },
        },
        orderBy: { observedAt: "desc" },
        take: 10000,
      }),
      prisma.agricultureAlert.count({ where: { expiresAt: { gt: new Date() } } }),
    ]);

    const districts = new Map<string, number>();
    const crops = new Map<string, number>();
    const issues = new Map<string, number>();
    const severities = { LOW: 0, MODERATE: 0, HIGH: 0 };
    const statuses = { OPEN: 0, MONITORING: 0, RESOLVED: 0 };
    const verifiedByDistrict = new Map<string, number>();
    const verifiedByMonth = new Map<string, number>();
    let verifiedTotal = 0;

    for (const report of reports) {
      const district = report.farm.district?.trim();
      if (district) districts.set(district, (districts.get(district) ?? 0) + 1);
      crops.set(report.crop, (crops.get(report.crop) ?? 0) + 1);
      issues.set(report.suspectedIssue, (issues.get(report.suspectedIssue) ?? 0) + 1);
      if (report.severity in severities) severities[report.severity as keyof typeof severities] += 1;
      if (report.status in statuses) statuses[report.status as keyof typeof statuses] += 1;
      if (report.reviewStatus === "VERIFIED") {
        verifiedTotal += 1;
        if (district) verifiedByDistrict.set(district, (verifiedByDistrict.get(district) ?? 0) + 1);
        const month = `${report.observedAt.getUTCFullYear()}-${String(report.observedAt.getUTCMonth() + 1).padStart(2, "0")}`;
        verifiedByMonth.set(month, (verifiedByMonth.get(month) ?? 0) + 1);
      }
    }

    const suppressSmallGroups = (map: Map<string, number>) =>
      [...map.entries()]
        .filter(([, count]) => count >= MIN_REPORTS_TO_DISPLAY)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);

    const suppressCounts = <T extends Record<string, number>>(counts: T) =>
      Object.fromEntries(Object.entries(counts).map(([key, count]) => [key, count >= MIN_REPORTS_TO_DISPLAY ? count : null]));
    const months = Array.from({ length: 12 }, (_, index) => {
      const date = new Date();
      date.setUTCDate(1);
      date.setUTCMonth(date.getUTCMonth() - (11 - index));
      return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    });
    const verifiedMonthlyTrend = months.map(month => ({
      month,
      count: (verifiedByMonth.get(month) ?? 0) >= MIN_REPORTS_TO_DISPLAY ? verifiedByMonth.get(month)! : null,
    }));
    const districtMap = RWANDA_DISTRICT_CENTERS.map(center => {
      const entry = [...verifiedByDistrict.entries()].find(([name]) => name.toLowerCase() === center.name.toLowerCase());
      const count = entry?.[1] ?? 0;
      return { ...center, verifiedReports: count >= MIN_REPORTS_TO_DISPLAY ? count : null, dataBand: count === 0 ? "NO_VERIFIED_REPORTS" : count < MIN_REPORTS_TO_DISPLAY ? "SUPPRESSED" : "DISPLAYABLE" };
    });

    return NextResponse.json({
      periodDays: LOOKBACK_DAYS,
      generatedAt: new Date().toISOString(),
      totalReports: reports.length >= MIN_REPORTS_TO_DISPLAY ? reports.length : null,
      verifiedReports: verifiedTotal >= MIN_REPORTS_TO_DISPLAY ? verifiedTotal : null,
      activeAlerts: activeAlertCount >= MIN_REPORTS_TO_DISPLAY ? activeAlertCount : null,
      districtMap,
      verifiedMonthlyTrend,
      privacyThreshold: MIN_REPORTS_TO_DISPLAY,
      districts: suppressSmallGroups(districts),
      crops: suppressSmallGroups(crops),
      suspectedIssues: suppressSmallGroups(issues),
      severities: suppressCounts(severities),
      statuses: suppressCounts(statuses),
      notice: "Submitted observations and verified observations are reported separately. Only authorized reviewer decisions are counted as verified. District markers use published district-centre coordinates, not farm locations. Groups smaller than the privacy threshold are suppressed.",
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("National agriculture intelligence query failed", error);
    return NextResponse.json({ error: "Could not load national agriculture intelligence." }, { status: 503 });
  }
}
