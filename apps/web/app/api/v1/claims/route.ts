import { NextResponse } from "next/server";
import { createClaim } from "@/lib/db";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const artistMbid = String(body.artistMbid ?? "").trim();
    const artistName = String(body.artistName ?? "").trim();
    const signatoryName = String(body.signatoryName ?? "").trim();
    const signatoryEmail = String(body.signatoryEmail ?? "").trim();
    const witnessName = String(body.witnessName ?? "Self").trim();
    const attestationText = String(body.attestationText ?? "").trim();

    if (!artistMbid || !UUID_RE.test(artistMbid)) {
      return NextResponse.json(
        { error: "Please select or enter a valid MusicBrainz Artist UUID (MBID)." },
        { status: 400 }
      );
    }
    if (!artistName || !signatoryName || !signatoryEmail.includes("@")) {
      return NextResponse.json(
        { error: "Artist name, legal signatory name, and a valid email are required." },
        { status: 400 }
      );
    }
    if (attestationText.length < 20) {
      return NextResponse.json(
        { error: "Please sign the full human-origin attestation text." },
        { status: 400 }
      );
    }

    const result = await createClaim({
      artistMbid,
      artistName,
      signatoryName,
      signatoryEmail,
      witnessName: witnessName || "Self",
      workTitle: body.workTitle ? String(body.workTitle) : undefined,
      isrc: body.isrc ? String(body.isrc) : undefined,
      country: body.country ? String(body.country) : undefined,
      proofUrl: body.proofUrl ? String(body.proofUrl) : undefined,
      attestationText,
      spotifyUrl: body.spotifyUrl ? String(body.spotifyUrl) : undefined,
      appleUrl: body.appleUrl ? String(body.appleUrl) : undefined,
      youtubeUrl: body.youtubeUrl ? String(body.youtubeUrl) : undefined,
    });

    return NextResponse.json(
      { ok: true, claim: result.claim, badge: result.badge },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: "Unable to record attestation.",
        detail: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
