import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ service: "akebo-ai-agriculture", status: "ok", timestamp: new Date().toISOString() });
}
