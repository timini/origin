import { NextResponse } from "next/server";
import { createDispute, listDisputes } from "@/lib/db";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET() {
  const disputes = await listDisputes();
  return NextResponse.json({ count: disputes.length, disputes });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const entityMbid = String(body.entityMbid ?? "").trim();
    const entityName = String(body.entityName ?? "").trim();
    const reason = String(body.reason ?? "").trim();
    const entityTypeRaw = String(body.entityType ?? "artist");
    const entityType =
      entityTypeRaw === "release_group" || entityTypeRaw === "recording"
        ? entityTypeRaw
        : "artist";

    if (!entityMbid || !UUID_RE.test(entityMbid)) {
      return NextResponse.json(
        { error: "A valid MusicBrainz UUID (MBID) is required." },
        { status: 400 }
      );
    }
    if (!entityName || reason.length < 12) {
      return NextResponse.json(
        { error: "Entity name and a detailed dispute reason (at least 12 characters) are required." },
        { status: 400 }
      );
    }

    const result = await createDispute({
      entityMbid,
      entityType,
      entityName,
      reason,
      evidenceUrl: body.evidenceUrl ? String(body.evidenceUrl) : undefined,
      reporterName: body.reporterName ? String(body.reporterName) : undefined,
    });

    return NextResponse.json(
      { ok: true, dispute: result.dispute, badge: result.badge },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: "Unable to file dispute.",
        detail: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
