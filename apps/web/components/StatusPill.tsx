"use client";

import { Pill } from "@pulse/ui";

export type AnyOriginStatus =
  | "verified"
  | "registered"
  | "legacy"
  | "disputed"
  | "flagged"
  | "unverified";

export function StatusPill({ status }: { status: AnyOriginStatus }) {
  if (status === "verified" || status === "registered") {
    return (
      <Pill tone="blue" dot>
        Registered
      </Pill>
    );
  }
  if (status === "legacy") {
    return (
      <Pill tone="grey" dot>
        Legacy
      </Pill>
    );
  }
  if (status === "disputed" || status === "flagged") {
    return (
      <Pill tone="red" dot>
        Disputed
      </Pill>
    );
  }
  return (
    <Pill tone="red" dot>
      No human signatory
    </Pill>
  );
}
