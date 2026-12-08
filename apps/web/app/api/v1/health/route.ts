import { NextResponse } from "next/server";
import { getRegistryStats } from "@/lib/db";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
};

export async function GET() {
  const stats = await getRegistryStats();
  return NextResponse.json(
    {
      ok: true,
      service: "origin-music",
      charter: "v.2026.04",
      license: "CC0 1.0",
      stats,
      timestamp: new Date().toISOString(),
    },
    { headers: CORS_HEADERS }
  );
}
