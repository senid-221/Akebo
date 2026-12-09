import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { enforceAIUsageLimit } from "@/lib/auth-rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({
  farmId: z.string().cuid(),
  language: z.enum(["rw", "en"]).default("rw"),
});

const instructions = `You are AKEBO AI Yield Analyst for farmers in Rwanda.
Respond in the requested language: Kinyarwanda or English. Analyze only the supplied farm records.
Separate measured facts from possible explanations and missing information. Never invent harvests, field areas, prices, weather, soil tests, fertilizer use, pest pressure, crop varieties, or market conditions.
Compare years only where the same crop has records in more than one year. State clearly when fields, areas, crop varieties, seasons, or record coverage differ, so comparisons may not be like-for-like. Yield per hectare is meaningful only where a reliable field area is recorded; do not calculate it from missing areas or add the same field area more than once within a crop-year group.
Do not claim that a factor caused a yield change unless the records establish it. Offer plausible factors only as hypotheses and identify what evidence the farmer should record next (planting date, variety, confirmed crop stage, rainfall/irrigation, soil test, input use, pest/disease observations, labour and harvest losses).
Treat sales as recorded sales only, not total crop value or profit. Do not present gross sales as profit. Do not recommend pesticide or fertilizer doses. Give a short, practical analysis with: 1) what the records show, 2) trend/comparison with caveats, 3) possible factors to investigate, 4) next records/actions. If there are too few records, say so and give useful steps to build a baseline.`;

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid yield analysis request.", details: parsed.error.flatten() }, { status: 400 });

  const farm = await prisma.farm.findFirst({
    where: { id: parsed.data.farmId, ownerId: user.id },
    select: {
      id: true, name: true, district: true, sector: true, areaHectare: true,
      fields: {
        select: {
          id: true, name: true, areaHectare: true, soilType: true,
          cropCycles: { select: { crop: true, variety: true, status: true, growthStage: true, plantingDate: true, actualHarvestDate: true } },
          harvests: { orderBy: { harvestDate: "desc" }, take: 250, select: { crop: true, quantityKg: true, saleAmountRwf: true, harvestDate: true } },
          expenses: { orderBy: { expenseDate: "desc" }, take: 100, select: { category: true, amountRwf: true, expenseDate: true } },
        },
      },
    },
  });
  if (!farm) return NextResponse.json({ error: "Farm not found." }, { status: 404 });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "AI provider is not configured on the server." }, { status: 503 });
  const usage = await enforceAIUsageLimit(request, user.id, "ai-yield-analysis");
  if (!usage.allowed) return NextResponse.json({ error: "AI request limit reached. Please try again later." }, { status: 429, headers: { "Retry-After": String(usage.retryAfterSeconds) } });

  const fields = farm.fields.map(field => ({
    fieldName: field.name,
    fieldAreaHectares: field.areaHectare,
    soilTypeFarmerRecorded: field.soilType,
    cropCycles: field.cropCycles.map(cycle => ({
      crop: cycle.crop, variety: cycle.variety, status: cycle.status, confirmedGrowthStage: cycle.growthStage,
      plantingDate: cycle.plantingDate?.toISOString().slice(0, 10) ?? null,
      actualHarvestDate: cycle.actualHarvestDate?.toISOString().slice(0, 10) ?? null,
    })),
    harvestRecords: field.harvests.map(h => ({
      crop: h.crop, quantityKg: h.quantityKg.toString(),
      recordedSalesRwf: h.saleAmountRwf?.toString() ?? null,
      harvestDate: h.harvestDate.toISOString().slice(0, 10),
      yieldKgPerHectare: field.areaHectare && field.areaHectare > 0 ? Number(h.quantityKg) / field.areaHectare : null,
    })),
    recordedExpenses: field.expenses.map(e => ({ category: e.category, amountRwf: e.amountRwf.toString(), date: e.expenseDate.toISOString().slice(0, 10) })),
  }));

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(50_000),
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        instructions,
        input: `Language: ${parsed.data.language === "rw" ? "Kinyarwanda" : "English"}\nFarm records (farmer-entered, not independently verified):\n${JSON.stringify({ farm: { name: farm.name, district: farm.district, sector: farm.sector, farmAreaHectares: farm.areaHectare }, fields }, null, 2)}`,
        max_output_tokens: 1100,
      }),
    });
    if (!upstream.ok) {
      console.error("OpenAI yield analysis returned", upstream.status);
      return NextResponse.json({ error: "The AI provider could not complete the yield analysis." }, { status: 502 });
    }
    const result = await upstream.json() as { output?: Array<{ content?: Array<{ type?: string; text?: string }> }> };
    const analysis = result.output?.flatMap(item => item.content ?? []).filter(part => part.type === "output_text").map(part => part.text ?? "").join("\n").trim();
    if (!analysis) return NextResponse.json({ error: "The AI returned no usable analysis." }, { status: 502 });
    return NextResponse.json({ analysis, language: parsed.data.language, recordCount: farm.fields.reduce((n, field) => n + field.harvests.length, 0), model: process.env.OPENAI_MODEL || "gpt-4.1-mini" });
  } catch (error) {
    console.error("AKEBO yield analysis failed", error);
    return NextResponse.json({ error: "Yield analysis timed out or could not connect. Please try again." }, { status: 504 });
  }
}
