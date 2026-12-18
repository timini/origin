import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { D1Database, D1PreparedStatement, R2Bucket, R2ObjectBody } from "../env";
import { handleRequest } from "../index";
import { resetLegacyManifestCache } from "../legacy-r2";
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

    if (norm.includes("count(*) as total") && norm.includes("from badges")) {
      let verified = 0;
      let legacy = 0;
      let disputed = 0;
      for (const b of state.badges) {
        if (b.status === "verified") verified += 1;
        else if (b.status === "legacy") legacy += 1;
        else if (b.status === "disputed" || b.status === "flagged") disputed += 1;
      }
      return { results: [{ total: state.badges.length, verified, legacy, disputed }] };
    }

    if (norm.startsWith("select") && norm.includes("from audits")) {
      return { results: state.audits };
    }

    if (norm.startsWith("select") && norm.includes("from audit_tracks")) {
      return { results: state.auditTracks };
    }

    if (norm.startsWith("select") && norm.includes("from badges")) {
      if (norm.includes("isrc")) {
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

function createMockR2(files: Record<string, string | Uint8Array>): R2Bucket {
  return {
    async get(key: string): Promise<R2ObjectBody | null> {
      const val = files[key];
      if (val === undefined) return null;
      const bytes = typeof val === "string" ? new TextEncoder().encode(val) : val;
      return {
        key,
        size: bytes.byteLength,
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(bytes);
            controller.close();
          },
        }),
        async arrayBuffer() {
          const copy = new Uint8Array(bytes.byteLength);
          copy.set(bytes);
          return copy.buffer;
        },
        async text() {
          return new TextDecoder().decode(bytes);
        },
        async json<T>() {
          return JSON.parse(new TextDecoder().decode(bytes)) as T;
        },
      };
    },
  };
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

    expect(homeRes.headers.get("content-security-policy")).toContain("script-src 'self'");
    expect(homeRes.headers.get("x-frame-options")).toBe("DENY");
    expect(html).toContain('<main id="main-content"');
    expect(html).toContain('class="skip-link visually-hidden"');
    expect(html).toContain('<link rel="canonical" href="https://origin-music.tim-5f9.workers.dev/"');
    expect(html).toContain('property="og:image"');
    expect(html).toContain('"@type":"Dataset"');
    expect(html).toContain('"@type":"WebSite"');
  });

  it("serves /app.js, SEO/GEO assets, and /how FAQ schema", async () => {
    resetLegacyManifestCache();
    const { db } = createMockDb();
    const r2 = createMockR2({
      "manifest.json": JSON.stringify({
        version: 1,
        cutoffDate: "2023-01-01",
        dumpVersion: "20261216-002810",
        generatedAt: "2026-12-18T18:09:05Z",
        counts: { artists: 10, releaseGroups: 20, recordings: 30, isrcs: 5, totalWorks: 60 },
        shardPrefixLen: 3,
        format: "tsv-gz-v1",
      }),
    });

    const jsRes = await handleRequest(new Request("https://origin.test/app.js"), { DB: db });
    expect(jsRes.status).toBe(200);
    expect(jsRes.headers.get("content-type")).toContain("application/javascript");
    expect(await jsRes.text()).toContain("aria-invalid");

    const robotsRes = await handleRequest(new Request("https://origin.test/robots.txt"), { DB: db });
    expect(robotsRes.status).toBe(200);
    const robots = await robotsRes.text();
    expect(robots).toContain("Sitemap: https://origin-music.tim-5f9.workers.dev/sitemap.xml");
    expect(robots).toContain("Llms-Txt: https://origin-music.tim-5f9.workers.dev/llms.txt");

    const sitemapRes = await handleRequest(new Request("https://origin.test/sitemap.xml"), { DB: db });
    expect(sitemapRes.status).toBe(200);
    expect(sitemapRes.headers.get("content-type")).toContain("application/xml");
    const sitemap = await sitemapRes.text();
    expect(sitemap).toContain("/artist/00000001-0284-4109-8000-000000000001");

    const llmsRes = await handleRequest(new Request("https://origin.test/llms.txt"), { DB: db, LEGACY_CATALOG: r2 });
    expect(llmsRes.status).toBe(200);
    expect(await llmsRes.text()).toContain("Total indexed works: 61");

    const llmsFullRes = await handleRequest(new Request("https://origin.test/llms-full.txt"), { DB: db, LEGACY_CATALOG: r2 });
    expect(llmsFullRes.status).toBe(200);
    expect(await llmsFullRes.text()).toContain("Precedence Rules (ADR-0004)");

    const ogRes = await handleRequest(new Request("https://origin.test/og-image.svg"), { DB: db, LEGACY_CATALOG: r2 });
    expect(ogRes.status).toBe(200);
    expect(ogRes.headers.get("content-type")).toContain("image/svg+xml");
    expect(await ogRes.text()).toContain("Origin");

    const howRes = await handleRequest(new Request("https://origin.test/how"), { DB: db });
    expect(howRes.status).toBe(200);
    const howHtml = await howRes.text();
    expect(howHtml).toContain('"@type":"FAQPage"');
    expect(howHtml).toContain('<details name="origin-faq"');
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

  it("resolves pre-2023 works from gzipped R2 shards and preserves D1 override precedence", async () => {
    resetLegacyManifestCache();
    const { db, state } = createMockDb();
    const beatlesMbid = "b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d";
    const okComputerRecMbid = "22222222-3333-4444-5555-666666666666";
    const overriddenMbid = "00000001-0284-4109-8000-000000000001";

    const r2 = createMockR2({
      "manifest.json": JSON.stringify({
        version: 1,
        cutoffDate: "2023-01-01",
        dumpVersion: "20261216-002810",
        generatedAt: "2026-12-18T17:40:00Z",
        counts: { artists: 2400000, releaseGroups: 3400000, recordings: 31000000, isrcs: 6800000, totalWorks: 36800000 },
        shardPrefixLen: 3,
        format: "tsv-gz-v1",
      }),
      "mbid/b10.tsv.gz": gzipSync(`${beatlesMbid}\ta\t1960\tThe Beatles\tThe Beatles\tGB\n`),
      "mbid/000.tsv.gz": gzipSync(`${overriddenMbid}\ta\t2015\tMóra Lindqvist\tMóra Lindqvist\tSE\n`),
      "isrc/GBU.tsv.gz": gzipSync(`GBUM71705988\t${okComputerRecMbid}\t1997\tParanoid Android\tRadiohead\n`),
    });

    const healthRes = await handleRequest(new Request("https://origin.test/api/v1/health"), {
      DB: db,
      LEGACY_CATALOG: r2,
    });
    const health = (await healthRes.json()) as {
      database: string;
      legacyCatalog: { counts: { totalWorks: number } } | null;
    };
    expect(health.database).toBe("d1+r2");
    expect(health.legacyCatalog?.counts.totalWorks).toBe(36800000);

    const homeRes = await handleRequest(new Request("https://origin.test/"), {
      DB: db,
      LEGACY_CATALOG: r2,
    });
    expect(await homeRes.text()).toContain("36,800,000");

    const mbidRes = await handleRequest(new Request(`https://origin.test/api/v1/works/${beatlesMbid}`), {
      DB: db,
      LEGACY_CATALOG: r2,
    });
    expect(mbidRes.status).toBe(200);
    const mbidBody = (await mbidRes.json()) as { status: string; signatory: string; source: string };
    expect(mbidBody.status).toBe("legacy");
    expect(mbidBody.signatory).toBe("The Beatles");
    expect(mbidBody.source).toBe("etl");

    const isrcRes = await handleRequest(new Request("https://origin.test/api/v1/works/GB-UM7-17-05988"), {
      DB: db,
      LEGACY_CATALOG: r2,
    });
    expect(isrcRes.status).toBe(200);
    const isrcBody = (await isrcRes.json()) as { status: string; work: string; signatory: string };
    expect(isrcBody.status).toBe("legacy");
    expect(isrcBody.work).toBe("Paranoid Android");
    expect(isrcBody.signatory).toBe("Radiohead");

    // D1 verified row must win over R2 legacy row for the same MBID
    const overrideRes = await handleRequest(new Request(`https://origin.test/api/v1/works/${overriddenMbid}`), {
      DB: db,
      LEGACY_CATALOG: r2,
    });
    const overrideBody = (await overrideRes.json()) as { status: string; source: string };
    expect(overrideBody.status).toBe("registered");
    expect(overrideBody.source).toBe("claim");

    // Adding a D1 dispute overrides even if someone later adds verified/legacy
    if (state.badges[0]) state.badges[0].status = "disputed";
    const disputedRes = await handleRequest(new Request(`https://origin.test/api/v1/works/${overriddenMbid}`), {
      DB: db,
      LEGACY_CATALOG: r2,
    });
    expect(((await disputedRes.json()) as { status: string }).status).toBe("disputed");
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
