import { describe, expect, it } from "vitest";
import type { D1Database, D1PreparedStatement } from "../env";
import { handleRequest } from "../index";
import { escapeHtml } from "../ui";

interface SeedState {
  badges: Array<Record<string, unknown>>;
  claims: Array<Record<string, unknown>>;
  disputes: Array<Record<string, unknown>>;
  events: Array<Record<string, unknown>>;
  links: Array<Record<string, unknown>>;
  audits: Array<Record<string, unknown>>;
  auditTracks: Array<Record<string, unknown>>;
}

function createMockDb(): { db: D1Database; state: SeedState } {
  const state: SeedState = {
    badges: [
      {
        mbid: "00000001-0284-4109-8000-000000000001",
        entity_type: "artist",
        entity_name: "Móra Lindqvist",
        work_title: "Midnight Loom",
        isrc: "SEABC2600041",
        release_date: "2026-04-12",
        country: "SE",
        status: "verified",
        confidence: 1,
        witness: "Atlantis Studio Stockholm",
        registry_number: "№ 000412",
        attestation_text: "Recorded live to 2-inch tape at Atlantis Studio.",
        updated_at: "2026-04-12T10:00:00Z",
        source: "claim",
      },
    ],
    claims: [],
    disputes: [],
    events: [
      {
        event_id: "ev-1",
        entity_mbid: "00000001-0284-4109-8000-000000000001",
        entity_type: "artist",
        new_status: "verified",
        actor: "Origin Registry",
        reason: "Verified session stems and tape log.",
        occurred_at: "2026-04-12T10:00:00Z",
      },
    ],
    links: [],
    audits: [],
    auditTracks: [],
  };

  function execQuery(sql: string, args: unknown[]) {
    const norm = sql.replace(/\s+/g, " ").trim().toLowerCase();

    if (norm.includes("group by status")) {
      const counts = new Map<string, number>();
      for (const b of state.badges) {
        const s = String(b.status);
        counts.set(s, (counts.get(s) ?? 0) + 1);
      }
      return {
        results: Array.from(counts.entries()).map(([status, n]) => ({ status, n })),
      };
    }

    if (norm.startsWith("select") && norm.includes("from audits")) {
      return { results: state.audits };
    }

    if (norm.startsWith("select") && norm.includes("from audit_tracks")) {
      return { results: state.auditTracks };
    }

    if (norm.startsWith("select") && norm.includes("from badges")) {
      if (norm.includes("isrc = ?")) {
        const key = String(args[0] || "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
        return { results: state.badges.filter((b) => String(b.isrc || "").toUpperCase() === key) };
      }
      if (norm.includes("where mbid = ?")) {
        const mbid = String(args[0] || "");
        return { results: state.badges.filter((b) => b.mbid === mbid) };
      }
      if (norm.includes("where mbid in")) {
        const set = new Set(args.map(String));
        return { results: state.badges.filter((b) => set.has(String(b.mbid))) };
      }
      return { results: state.badges };
    }

    if (norm.startsWith("select") && norm.includes("from verification_events")) {
      const mbid = String(args[0] || "");
      return { results: state.events.filter((e) => e.entity_mbid === mbid) };
    }

    if (norm.startsWith("select") && norm.includes("from disputes")) {
      return { results: state.disputes };
    }

    if (norm.startsWith("select") && norm.includes("from streaming_links")) {
      return { results: state.links };
    }

    if (norm.startsWith("insert into claims")) {
      state.claims.push({
        id: args[0],
        artist_mbid: args[1],
        artist_name: args[2],
        registry_number: args[8],
        created_at: new Date().toISOString(),
      });
      return { results: [] };
    }

    if (norm.startsWith("insert into badges")) {
      const mbid = String(args[0]);
      const existingIdx = state.badges.findIndex((b) => b.mbid === mbid);
      const row = {
        mbid,
        entity_type: "artist",
        entity_name: args[1] ?? "Submitted Artist",
        work_title: args[2] ?? null,
        isrc: args[3] ?? null,
        release_date: null,
        country: args[4] ?? null,
        status: args[5] ?? "verified",
        confidence: 1,
        witness: args[6] ?? "Self",
        registry_number: args[7] ?? "№ 000999",
        attestation_text: args[8] ?? "",
        updated_at: args[9] ?? new Date().toISOString(),
        source: "claim",
      };
      if (existingIdx >= 0) state.badges[existingIdx] = { ...state.badges[existingIdx], ...row };
      else state.badges.push(row);
      return { results: [] };
    }

    if (norm.startsWith("insert into disputes")) {
      state.disputes.push({
        id: args[0],
        entity_mbid: args[1],
        entity_type: args[2],
        entity_name: args[3],
        reason: args[4],
        evidence_url: args[5] ?? null,
        reporter_name: args[6] ?? "Auditor",
        created_at: args[7] ?? new Date().toISOString(),
      });
      return { results: [] };
    }

    if (norm.startsWith("insert into verification_events")) {
      state.events.push({
        event_id: args[0],
        entity_mbid: args[1],
        entity_type: args[2],
        new_status: args[3],
        actor: args[4],
        reason: args[5],
        occurred_at: args[6] ?? new Date().toISOString(),
      });
      return { results: [] };
    }

    return { results: [] };
  }

  function makeStmt(sql: string, args: unknown[] = []): D1PreparedStatement {
    return {
      bind(...nextArgs: unknown[]) {
        return makeStmt(sql, nextArgs);
      },
      async first<T = Record<string, unknown>>() {
        const res = execQuery(sql, args);
        return (res.results[0] as T | undefined) ?? null;
      },
      async all<T = Record<string, unknown>>() {
        const res = execQuery(sql, args);
        return { results: res.results as T[], success: true };
      },
      async run() {
        execQuery(sql, args);
        return { success: true };
      },
    };
  }

  const db: D1Database = {
    prepare(sql: string) {
      return makeStmt(sql);
    },
  };

  return { db, state };
}

describe("@origin/worker", () => {
  it("escapes unsafe HTML characters", () => {
    expect(escapeHtml(`<script>"xss"&'</script>`)).toBe("&lt;script&gt;&quot;xss&quot;&amp;&#39;&lt;/script&gt;");
  });

  it("serves SSR homepage and /styles.css", async () => {
    const { db } = createMockDb();
    const homeRes = await handleRequest(new Request("https://origin.test/"), { DB: db });
    expect(homeRes.status).toBe(200);
    const html = await homeRes.text();
    expect(html).toContain("Móra Lindqvist");
    expect(html).toContain("№ 000412");

    const cssRes = await handleRequest(new Request("https://origin.test/styles.css"), { DB: db });
    expect(cssRes.status).toBe(200);
    expect(cssRes.headers.get("content-type")).toContain("text/css");
    const css = await cssRes.text();
    expect(css).toContain("--ink");
  });

  it("serves /api/v1/health and /api/v1/works/:isrc", async () => {
    const { db } = createMockDb();

    const healthRes = await handleRequest(new Request("https://origin.test/api/v1/health"), { DB: db });
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as { ok: boolean; runtime: string };
    expect(health.ok).toBe(true);
    expect(health.runtime).toBe("cloudflare-workers");

    const workRes = await handleRequest(new Request("https://origin.test/api/v1/works/SE-ABC-26-00041"), { DB: db });
    expect(workRes.status).toBe(200);
    const work = (await workRes.json()) as { mbid: string; id: string; status: string };
    expect(work.mbid).toBe("00000001-0284-4109-8000-000000000001");
    expect(work.id).toBe("№ 000412");
    expect(work.status).toBe("registered");
  });

  it("exports CSV from /api/v1/export.csv", async () => {
    const { db } = createMockDb();
    const res = await handleRequest(new Request("https://origin.test/api/v1/export.csv"), { DB: db });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    const csv = await res.text();
    expect(csv).toContain("Móra Lindqvist");
    expect(csv).toContain("№ 000412");
  });

  it("creates claims and disputes via POST endpoints", async () => {
    const { db } = createMockDb();

    const claimRes = await handleRequest(
      new Request("https://origin.test/api/v1/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          artistMbid: "11111111-2222-3333-4444-555555555555",
          artistName: "Studio Quartet",
          workTitle: "Tape Etude",
          isrc: "GB-XYZ-26-00099",
          signatoryName: "Ada Svensson",
          signatoryEmail: "ada@example.org",
          witnessName: "Gothenburg Tape House",
          attestationText: "Recorded live on Neumann KM184 microphones in Gothenburg with full tape reel sheets.",
        }),
      }),
      { DB: db },
    );
    expect(claimRes.status).toBe(201);
    const claimBody = (await claimRes.json()) as { badge?: { status: string }; claim?: { artist_mbid: string } };
    expect(claimBody.badge?.status).toBe("verified");

    const disputeRes = await handleRequest(
      new Request("https://origin.test/api/v1/disputes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityMbid: "11111111-2222-3333-4444-555555555555",
          entityType: "artist",
          entityName: "Studio Quartet",
          reporterName: "Registry Auditor",
          reason: "Submitting counter-evidence showing synthetic spectral periodicity artifacts.",
        }),
      }),
      { DB: db },
    );
    expect(disputeRes.status).toBe(201);
  });
});
