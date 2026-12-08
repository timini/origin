"use client";

import { useState, type FormEvent } from "react";

const EXAMPLES = [
  "/api/v1/works/SE-ABC-26-00041",
  "/api/v1/artists/a74b1b7f-71a5-4011-9441-d0b5e4122711",
  "/api/v1/register?status=verified",
  "/api/v1/search?q=Khruangbin&type=artist",
  "/api/v1/health",
];

export function ApiPlayground() {
  const [endpoint, setEndpoint] = useState<string>(EXAMPLES[0] ?? "/api/v1/health");
  const [loading, setLoading] = useState(false);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [responseBody, setResponseBody] = useState<string>(
    "Click 'Send GET Request' or pick an example endpoint above to inspect live JSON."
  );

  async function runRequest(path: string) {
    setEndpoint(path);
    setLoading(true);
    try {
      const res = await fetch(path);
      setStatusCode(res.status);
      const text = await res.text();
      try {
        setResponseBody(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setResponseBody(text);
      }
    } catch (err) {
      setStatusCode(null);
      setResponseBody(
        err instanceof Error ? err.message : "Failed to fetch endpoint"
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    runRequest(endpoint);
  }

  return (
    <div className="card bordered-ink" style={{ padding: "28px 32px" }}>
      <h3 style={{ marginBottom: 12 }}>Interactive API Playground</h3>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            className="filter-tab"
            onClick={() => runRequest(ex)}
          >
            {ex}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}
      >
        <label htmlFor="api-endpoint" className="visually-hidden">
          API endpoint path
        </label>
        <input
          id="api-endpoint"
          type="text"
          className="field mono"
          style={{ flex: "1 1 300px" }}
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value)}
        />
        <button type="submit" className="btn sm" disabled={loading}>
          {loading ? "Fetching…" : "Send GET Request →"}
        </button>
      </form>

      {statusCode !== null ? (
        <div className="mono" style={{ fontSize: 12, marginBottom: 8, color: statusCode < 400 ? "var(--stamp-blue)" : "var(--stamp-red)" }}>
          HTTP {statusCode}
        </div>
      ) : null}

      <pre className="api-block" style={{ margin: 0, maxHeight: 420, overflow: "auto" }}>
        <code>{responseBody}</code>
      </pre>
    </div>
  );
}
