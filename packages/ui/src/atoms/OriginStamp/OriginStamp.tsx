"use client";

import type { SVGAttributes } from "react";
import { useI18n } from "../../i18n";

export type StampKind = "registered" | "legacy" | "disputed";

export interface OriginStampProps extends Omit<SVGAttributes<SVGSVGElement>, "fill"> {
  kind?: StampKind;
  /** Serial number rendered under the wordmark, e.g. "№ 01·284·109". For legacy/disputed defaults to a kind word. */
  serial?: string;
  /** Date or year line under the serial, e.g. "2026·04·11". Optional. */
  date?: string;
  /** Rotation angle in degrees. Defaults vary by kind to feel hand-stamped. */
  rotation?: number;
  /** Pixel size. Square. */
  size?: number;
}

type Cfg = {
  color: string;
  defaultRotation: number;
  /** key for the arc text on the top half */
  arcKey: string;
  /** Default serial for non-registered states */
  defaultSerial: string;
  /** Inner pulse rendering */
  pulse: "solid" | "dashed" | "flat";
};

const KIND_CFG: Record<StampKind, Cfg> = {
  registered: {
    color: "#1F8A5B",
    defaultRotation: -6,
    arcKey: "stamp.arcRegistered",
    defaultSerial: "№ 01·284·109",
    pulse: "solid",
  },
  legacy: {
    color: "#6F6A60",
    defaultRotation: -3,
    arcKey: "stamp.arcLegacy",
    defaultSerial: "LEGACY",
    pulse: "dashed",
  },
  disputed: {
    color: "#9C2A2A",
    defaultRotation: 8,
    arcKey: "stamp.arcDisputed",
    defaultSerial: "DISPUTED",
    pulse: "flat",
  },
};

export function OriginStamp({
  kind = "registered",
  serial,
  date,
  rotation,
  size = 200,
  className,
  ...rest
}: OriginStampProps) {
  const { t } = useI18n();
  const cfg = KIND_CFG[kind];
  const rot = rotation ?? cfg.defaultRotation;
  const c = cfg.color;
  const idBase = `os-${kind}`;

  const arcTop = t(cfg.arcKey);
  const arcBot = t("stamp.arcBottom");
  const wordmark = t("stamp.wordmark");
  const serialText = serial ?? cfg.defaultSerial;
  const dateText = date ?? (kind === "legacy" ? "PRE · 2023" : kind === "disputed" ? "REVIEW · 2026" : undefined);

  const pulsePath = cfg.pulse === "flat"
    ? "M 0 8 L 100 8"
    : "M 0 8 L 24 8 L 30 2 L 36 14 L 42 5 L 48 8 L 100 8";

  const ariaLabel = `Origin · ${t(`stamp.${kind}`)} · ${t("stamp.humanOrigin")}`;

  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={ariaLabel}
      data-kind={kind}
      className={className}
      {...rest}
    >
      <defs>
        <path id={`${idBase}-top`} d="M 22,100 A 78,78 0 0 1 178,100" fill="none" />
        <path id={`${idBase}-bot`} d="M 25,100 A 75,75 0 0 0 175,100" fill="none" />
      </defs>
      <g transform={`rotate(${rot} 100 100)`}>
        <circle cx="100" cy="100" r="92" fill="none" stroke={c} strokeWidth="2.5" />
        <circle cx="100" cy="100" r="86" fill="none" stroke={c} strokeWidth="0.8" />
        <circle cx="100" cy="100" r="78" fill="none" stroke={c} strokeWidth="1" />
        <text
          fontFamily="IBM Plex Mono, monospace"
          fontSize="9.5"
          letterSpacing="3"
          fill={c}
          fontWeight="500"
        >
          <textPath href={`#${idBase}-top`} startOffset="50%" textAnchor="middle">
            {arcTop}
          </textPath>
        </text>
        <text
          fontFamily="IBM Plex Mono, monospace"
          fontSize="8"
          letterSpacing="2.5"
          fill={c}
          fontWeight="400"
        >
          <textPath href={`#${idBase}-bot`} startOffset="50%" textAnchor="middle">
            {arcBot}
          </textPath>
        </text>
        <g transform="translate(50 92)">
          <path
            d={pulsePath}
            fill="none"
            stroke={c}
            strokeWidth={cfg.pulse === "solid" ? 1.6 : 1.3}
            strokeLinecap="round"
            strokeLinejoin="round"
            {...(cfg.pulse === "dashed" ? { strokeDasharray: "3 2" } : {})}
          />
        </g>
        <text
          x="100"
          y="78"
          textAnchor="middle"
          fontFamily="Public Sans, Helvetica, sans-serif"
          fontSize="22"
          fontWeight="700"
          fill={c}
          letterSpacing="-0.8"
        >
          {wordmark}
        </text>
        <text
          x="100"
          y="122"
          textAnchor="middle"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="9"
          letterSpacing="1.5"
          fill={c}
        >
          {serialText}
        </text>
        {dateText ? (
          <text
            x="100"
            y="136"
            textAnchor="middle"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="8"
            letterSpacing="2"
            fill={c}
          >
            {dateText}
          </text>
        ) : null}
      </g>
    </svg>
  );
}
