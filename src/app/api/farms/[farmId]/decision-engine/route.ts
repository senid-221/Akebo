import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type Evidence = { source: string; recordedAt?: string; detail: string };
type Candidate = {
  key: string; fieldId: string | null; category: string; priority: string;
  title: string; rationale: string; nextAction: string; evidence: Evidence[];
  missingData: string[]; dueDate: Date | null;
};

const actionSchema = z.object({
  recommendationId: z.string().cuid(),
  action: z.enum(["create_task", "dismiss"]),
});

export async function GET(_request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  const farm = await prisma.farm.findFirst({
    where: { id: farmId, ownerId: user.id },
    include: {
      fields: {
        include: {
          tasks: { where: { status: { notIn: ["COMPLETED", "DONE", "CANCELLED"] } }, orderBy: { dueDate: "asc" }, take: 30 },
          cropCycles: { where: { status: "ACTIVE" }, select: { id: true, crop: true, growthStage: true } },
          soilSensorDevices: { include: { alerts: { where: { status: "OPEN" } } } },
        },
      },
      diseaseReports: { where: { reviewStatus: "PENDING", status: "OPEN" }, orderBy: { observedAt: "desc" }, take: 20 },
    },
  });
  if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });

  const now = new Date();
  const candidates: Candidate[] = [];
  for (const field of farm.fields) {
    for (const task of field.tasks) {
      if (!task.dueDate) continue;
      const daysLate = Math.floor((now.getTime() - task.dueDate.getTime()) / 86400000);
      if (daysLate >= 0) candidates.push({
        key: `overdue-task:${task.id}`, fieldId: field.id, category: "TASK_FOLLOW_UP",
        priority: daysLate >= 7 ? "HIGH" : "MEDIUM",
        title: `Overdue task: ${task.title}`,
        rationale: daysLate === 0 ? "The recorded due date is today." : `This task is ${daysLate} day(s) past its recorded due date.`,
        nextAction: "Check whether the work is still needed, complete it, or update its due date.",
        evidence: [{ source: "FarmTask", recordedAt: task.dueDate.toISOString(), detail: `${task.title}; status ${task.status}; field ${field.name}` }],
        missingData: ["Confirm the task is still relevant and whether field conditions have changed."],
        dueDate: now,
      });
    }
    for (const device of field.soilSensorDevices) {
      for (const alert of device.alerts) candidates.push({
        key: `sensor-alert:${device.id}:${alert.code}`, fieldId: field.id, category: "SENSOR_DIAGNOSTIC",
        priority: alert.severity === "CRITICAL" ? "HIGH" : "MEDIUM",
        title: `Check soil sensor: ${alert.code.replaceAll("_", " ").toLowerCase()}`,
        rationale: alert.message,
        nextAction: "Inspect the probe, cable, power and network; compare with a suitable reference measurement before changing farm inputs.",
        evidence: [{ source: "SoilSensorAlert", recordedAt: alert.lastSeenAt.toISOString(), detail: `${device.name}: ${alert.message}` }],
        missingData: ["Independent reference measurement and physical inspection are not recorded."],
        dueDate: now,
      });
      if (device.lastSeenAt && now.getTime() - device.lastSeenAt.getTime() > 15 * 60 * 1000) candidates.push({
        key: `sensor-stale:${device.id}`, fieldId: field.id, category: "SENSOR_DIAGNOSTIC",
        priority: "MEDIUM", title: `Sensor has not checked in: ${device.name}`,
        rationale: `Last contact was ${device.lastSeenAt.toISOString()}; the device has been silent for more than 15 minutes.`,
        nextAction: "Check device power, 4G signal, SIM/data plan, wiring and ingestion logs. Do not treat missing readings as zero.",
        evidence: [{ source: "SoilSensorDevice.lastSeenAt", recordedAt: device.lastSeenAt.toISOString(), detail: "Last successful device contact." }],
        missingData: ["Current physical probe state and modem/network diagnostics."],
        dueDate: now,
      });
    }
    for (const cycle of field.cropCycles) if (!cycle.growthStage) candidates.push({
      key: `confirm-stage:${cycle.id}`, fieldId: field.id, category: "CROP_RECORD_COMPLETENESS",
      priority: "LOW", title: `Confirm growth stage for ${cycle.crop}`,
      rationale: "An active crop cycle is saved without a confirmed biological growth stage.",
      nextAction: "Inspect the crop and record its actual stage before using stage-specific recommendations.",
      evidence: [{ source: "CropCycle", detail: `${cycle.crop}; active cycle on field ${field.name}; no growth stage recorded.` }],
      missingData: ["Farmer-confirmed growth stage and observation date."],
      dueDate: null,
    });
    for (const task of field.tasks) {
      if (!task.dueDate) continue;
      const daysUntil = Math.ceil((task.dueDate.getTime() - now.getTime()) / 86400000);
      if (daysUntil > 0 && daysUntil <= 3) candidates.push({
        key: `upcoming-task:${task.id}`, fieldId: field.id, category: "TASK_PLANNING",
        priority: "LOW", title: `Upcoming task: ${task.title}`,
        rationale: `The saved task is due in ${daysUntil} day(s).`,
        nextAction: "Check that labour, tools and inputs are ready; adjust the date if the plan has changed.",
        evidence: [{ source: "FarmTask", recordedAt: task.dueDate.toISOString(), detail: `${task.title}; field ${field.name}` }],
        missingData: ["Current readiness and field conditions."],
        dueDate: task.dueDate,
      });
    }
  }
  for (const report of farm.diseaseReports) candidates.push({
    key: `observation-review:${report.id}`, fieldId: null, category: "CROP_OBSERVATION_REVIEW",
    priority: report.severity === "SEVERE" ? "HIGH" : "MEDIUM",
    title: `Review crop observation: ${report.crop}`,
    rationale: `A farmer-submitted observation about “${report.suspectedIssue}” is still awaiting review; it is not a confirmed diagnosis.`,
    nextAction: "Capture clear photos, note affected area and recent changes, then request review by a qualified local agronomist.",
    evidence: [{ source: "DiseaseReport", recordedAt: report.observedAt.toISOString(), detail: `${report.crop}; reported symptoms: ${report.symptoms}; review status PENDING.` }],
    missingData: ["Expert review, field inspection and confirmation of the suspected issue."],
    dueDate: null,
  });

  try {
    await prisma.$transaction(async tx => {
      for (const item of candidates) {
        await tx.farmRecommendation.upsert({
          where: { farmId_key: { farmId, key: item.key } },
          create: { farmId, ...item, evidence: item.evidence, missingData: item.missingData },
          update: { fieldId: item.fieldId, category: item.category, priority: item.priority, title: item.title, rationale: item.rationale, nextAction: item.nextAction, evidence: item.evidence, missingData: item.missingData, dueDate: item.dueDate },
        });
      }
      const activeKeys = candidates.map(item => item.key);
      const openRows = await tx.farmRecommendation.findMany({ where: { farmId, status: "OPEN" }, select: { id: true, key: true } });
      const staleIds = openRows.filter(row => !activeKeys.includes(row.key)).map(row => row.id);
      if (staleIds.length) await tx.farmRecommendation.updateMany({ where: { id: { in: staleIds } }, data: { status: "RESOLVED" } });
    });
    const recommendations = await prisma.farmRecommendation.findMany({
      where: { farmId, status: { not: "RESOLVED" } },
      orderBy: [{ priority: "asc" }, { updatedAt: "desc" }], take: 40,
    });
    return NextResponse.json({ recommendations, generatedAt: now.toISOString(), method: "deterministic_saved_record_rules" });
  } catch (error) {
    console.error("Farm decision engine failed", error);
    return NextResponse.json({ error: "Could not generate farm recommendations. Apply database migrations and try again." }, { status: 503 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ farmId: string }> }) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { farmId } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid recommendation action.", details: parsed.error.flatten() }, { status: 400 });

  const recommendation = await prisma.farmRecommendation.findFirst({
    where: { id: parsed.data.recommendationId, farmId, farm: { ownerId: user.id }, status: "OPEN" },
  });
  if (!recommendation) return NextResponse.json({ error: "Open recommendation not found." }, { status: 404 });

  if (parsed.data.action === "dismiss") {
    const updated = await prisma.farmRecommendation.update({ where: { id: recommendation.id }, data: { status: "DISMISSED" } });
    return NextResponse.json({ recommendation: updated });
  }
  if (!recommendation.fieldId) return NextResponse.json({ error: "This recommendation cannot be converted into a field task." }, { status: 400 });

  try {
    const result = await prisma.$transaction(async tx => {
      const field = await tx.field.findFirst({ where: { id: recommendation.fieldId!, farmId, farm: { ownerId: user.id } }, select: { id: true } });
      if (!field) throw new Error("FIELD_NOT_FOUND");
      const task = await tx.farmTask.create({
        data: {
          fieldId: field.id, title: recommendation.nextAction.slice(0, 160),
          description: `${recommendation.rationale}\nEvidence: ${JSON.stringify(recommendation.evidence)}\nMissing information: ${JSON.stringify(recommendation.missingData)}`,
          dueDate: recommendation.dueDate,
        },
      });
      const updated = await tx.farmRecommendation.update({ where: { id: recommendation.id }, data: { status: "CONVERTED" } });
      return { task, recommendation: updated };
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("Convert farm recommendation to task failed", error);
    return NextResponse.json({ error: "Could not create the task. Refresh and try again." }, { status: 503 });
  }
}
