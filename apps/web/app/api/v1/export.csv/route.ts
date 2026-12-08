import { exportFilingsCsv, listFilings } from "@/lib/db";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? "all";
  const q = searchParams.get("q") ?? "";

  const filings = await listFilings({ status, q, limit: 500 });
  const csv = exportFilingsCsv(filings);

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="origin-register.csv"',
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    },
  });
}
