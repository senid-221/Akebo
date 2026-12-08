import { NextRequest, NextResponse } from "next/server";

function notFound(request: NextRequest) {
  const pathname = new URL(request.url).pathname;
  return NextResponse.json(
    {
      error: "The requested API endpoint was not found.",
      code: "API_ROUTE_NOT_FOUND",
      path: pathname,
    },
    {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
export const OPTIONS = notFound;
