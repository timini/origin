import type { DictionaryTree } from "../types";

const en: DictionaryTree = {
  brand: {
    name: "Origin",
    sub: "The Public Register",
    govStrip: "Origin · A community-run register of human-made music",
  },
  nav: {
    search: "Search",
    register: "The Register",
    audits: "Audits",
    how: "How verification works",
    api: "For developers",
    claim: "Claim a profile →",
    verify: "Verify your music",
    signIn: "Sign in",
    status: "Status",
    statusOk: "● All systems operational",
  },
  search: {
    label: "Search",
    placeholder: "Try an artist name, an ISRC, or a Spotify / Bandcamp URL…",
    submit: "Look up",
    tryLabel: "Try:",
  },
  stamp: {
    registered: "Registered",
    legacy: "Legacy",
    disputed: "Disputed",
    humanOrigin: "Human Origin",
    underReview: "Under Review",
    pre2023: "Pre-2023 Origin",
    wordmark: "ORIGIN",
    publicRegister: "The Public Register",
    arcRegistered: "★ REGISTERED · HUMAN ORIGIN ★",
    arcLegacy: "★ LEGACY · PRE-2023 ORIGIN ★",
    arcDisputed: "★ DISPUTED · UNDER REVIEW ★",
    arcBottom: "ORIGIN · THE PUBLIC REGISTER · 2026",
  },
  pill: {
    registered: "Registered",
    legacy: "Legacy",
    disputed: "Disputed",
    noSignatory: "No human signatory",
  },
  stats: {
    recordsOnFile: "Records on file",
    verifiedArtists: "Verified artists",
    legacyCatalog: "Legacy catalog",
    disputedEntries: "Disputed entries",
    lastAudit: "Last audit",
  },
  footer: {
    register: "The Register",
    audits: "Audits",
    useData: "Use the data",
    office: "Office",
    tagline:
      "The public register of human-made music. Independent, not-for-profit, audited annually.",
    setIn: "Set in Public Sans & IBM Plex Mono",
  },
};

export default en;
