import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { enforceAIUsageLimit } from "@/lib/auth-rate-limit";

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
Inspect the supplied plant image and explain only visible observations. Give a short list of possible causes, clearly marked as possibilities, not a confirmed diagnosis. Ask for a clearer close-up or more context if the image is insufficient.
Provide low-risk next steps: inspect several plants, check both sides of leaves and stems, note field pattern and recent weather, and contact a local agronomist or extension officer for severe or spreading damage.
Never recommend pesticide brand, chemical mixing, or dosage from image alone. Do not claim that an image confirms a disease. Mention when the image may show nutrient stress, water stress, physical damage, or normal variation rather than a pathogen.
Keep advice practical and safe. If no plant or symptom is visible, say so plainly.`;

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const usageLimit = await enforceAIUsageLimit(request, user.id, "ai-crop-doctor");
  if (!usageLimit.allowed) return NextResponse.json({ error: "Crop photo analysis limit reached. Please try again in about an hour." }, { status: 429, headers: { "Retry-After": String(usageLimit.retryAfterSeconds) } });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "AI provider is not configured on the server." }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  const parsed = cropDoctorSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid crop photo request.", details: parsed.error.flatten() }, { status: 400 });

  const { imageBase64, mimeType, language, crop, district, symptoms } = parsed.data;
  const context = [
    `Requested language: ${language === "rw" ? "Kinyarwanda" : "English"}`,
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
