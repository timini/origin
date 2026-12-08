import { NextResponse } from "next/server";
import { getRegistryStats, listFilings } from "@/lib/db";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? "all";
  const q = searchParams.get("q") ?? "";
  const limit = Number(searchParams.get("limit") ?? "50");
  const offset = Number(searchParams.get("offset") ?? "0");

  const [stats, filings] = await Promise.all([
    getRegistryStats(),
    listFilings({ status, q, limit, offset }),
  ]);

  return NextResponse.json(
    {
      charter: "v.2026.04",
      license: "CC0 1.0",
      stats,
      count: filings.length,
      filings,
    },
    { headers: CORS_HEADERS }
  );
}
