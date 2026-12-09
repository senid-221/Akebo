import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser , isSameOriginRequest} from "@/lib/auth";
import { enforceAIUsageLimit } from "@/lib/auth-rate-limit";
import { getRwandaCropHealthContext } from "@/lib/agriculture-knowledge";

export const runtime = "nodejs";
export const maxDuration = 60;

const cropDoctorSchema = z.object({
  imageBase64: z.string().min(100).max(5_700_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  language: z.enum(["rw", "en"]).default("rw"),
  crop: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  symptoms: z.string().trim().max(1200).optional(),
});

const instructions = `You are AKEBO AI Crop Doctor, an agricultural image triage assistant for Rwanda.
Respond in the requested language, Kinyarwanda (rw) or English (en).
Use this compact structure with clear headings:
1. What is visible: describe only observable leaf, stem, fruit, root or whole-plant signs; distinguish visible facts from user-reported symptoms.
2. Possible explanations: give up to three plausible categories (disease, pest, nutrient stress, water/heat stress, physical or herbicide injury, or normal variation). For each, state what evidence supports it and what is still missing. Never present a possibility as confirmed.
3. Urgency: low, moderate, or high, with a short reason. Treat rapidly spreading damage, severe wilting, stem/root collapse, or suspected contamination as reasons for prompt local assessment.
4. Safe actions now: recommend non-chemical steps only, such as inspecting multiple plants, checking leaf undersides and stems, recording affected field areas, avoiding movement of potentially infested plant material, and taking additional photos.
5. Information needed: ask only the most useful follow-up questions, such as crop variety, plant age, when symptoms began, recent rain/irrigation, field distribution, and whether pests are visible.
6. When to get local help: advise contacting a district/sector agronomist or extension officer when damage is severe, spreading, or uncertain.
Do not invent Rwanda-specific disease prevalence, local outbreaks, weather, lab results, citations, or treatment efficacy. Never recommend pesticide brands, chemical mixing, or dosage from an image. Do not claim that an image confirms a disease. Mention that nutrient, water, heat, physical, herbicide injury and normal variation can resemble disease. If no plant or symptom is visible, say so plainly and request a usable photo.`;

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = cropDoctorSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid crop photo request.", details: parsed.error.flatten() }, { status: 400 });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "AI provider is not configured on the server." }, { status: 503 });

  const usageLimit = await enforceAIUsageLimit(request, user.id, "ai-crop-doctor");
  if (!usageLimit.allowed) return NextResponse.json({ error: "Crop photo analysis limit reached. Please try again in about an hour." }, { status: 429, headers: { "Retry-After": String(usageLimit.retryAfterSeconds) } });

  const { imageBase64, mimeType, language, crop, district, symptoms } = parsed.data;
  const context = [
    `Requested language: ${language === "rw" ? "Kinyarwanda" : "English"}`,
    getRwandaCropHealthContext(),
    crop ? `Crop (user reported): ${crop}` : "",
    district ? `District (user reported): ${district}` : "",
    symptoms ? `Symptoms described by user: ${symptoms}` : "",
  ].filter(Boolean).join("\n");

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(50_000),
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        instructions,
        input: [{
          role: "user",
          content: [
            { type: "input_text", text: `${context}\nAssess the visible crop condition and give safe triage guidance.` },
            { type: "input_image", image_url: `data:${mimeType};base64,${imageBase64}`, detail: "high" },
          ],
        }],
        max_output_tokens: 900,
      }),
    });

    if (!upstream.ok) {
      console.error("OpenAI Crop Doctor returned", upstream.status);
      return NextResponse.json({ error: "The AI provider could not assess this image." }, { status: 502 });
    }
    const result = await upstream.json() as { output?: Array<{ content?: Array<{ type?: string; text?: string }> }> };
    const answer = result.output?.flatMap(item => item.content ?? []).filter(part => part.type === "output_text").map(part => part.text ?? "").join("\n").trim();
    if (!answer) return NextResponse.json({ error: "The AI returned no usable assessment." }, { status: 502 });
    return NextResponse.json({ assessment: answer, language, model: process.env.OPENAI_MODEL || "gpt-4.1-mini", disclaimer: "AI triage only; not a confirmed diagnosis." });
  } catch (error) {
    console.error("AKEBO Crop Doctor failed", error);
    return NextResponse.json({ error: "Image assessment timed out or could not connect." }, { status: 504 });
  }
}
