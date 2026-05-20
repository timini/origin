export type Locale = "en" | "fr";

export const SUPPORTED_LOCALES: readonly Locale[] = ["en", "fr"] as const;

export const DEFAULT_LOCALE: Locale = "en";

/** A flat dictionary keyed on dot-paths, e.g. "search.placeholder". */
export type Translations = Record<string, string>;

/** A nestable source-of-truth dictionary shape, flattened at build/read time. */
export type DictionaryTree = {
  [key: string]: string | DictionaryTree;
};
