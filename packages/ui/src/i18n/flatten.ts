import type { DictionaryTree, Translations } from "./types";

/**
 * Flatten a nested dictionary tree into a flat key → string map using dot paths.
 *
 *   flatten({ search: { label: "Search", placeholder: "Try..." } })
 *   // => { "search.label": "Search", "search.placeholder": "Try..." }
 */
export function flatten(tree: DictionaryTree, prefix = ""): Translations {
  const out: Translations = {};
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      out[path] = value;
    } else {
      Object.assign(out, flatten(value, path));
    }
  }
  return out;
}

/**
 * Interpolate {placeholder} segments in a translation string.
 *
 *   interpolate("Showing {n} of {total}", { n: 12, total: 1000 })
 *   // => "Showing 12 of 1000"
 */
export function interpolate(
  template: string,
  values?: Record<string, string | number>,
): string {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in values ? String(values[key]) : `{${key}}`,
  );
}
