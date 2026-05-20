"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { dictionaries } from "./dictionaries";
import { interpolate } from "./flatten";
import {
  DEFAULT_LOCALE,
  type Locale,
  type Translations,
} from "./types";

export interface I18nContextValue {
  locale: Locale;
  t: (key: string, valuesOrFallback?: Record<string, string | number> | string, fallback?: string) => string;
}

const FALLBACK_CONTEXT: I18nContextValue = {
  locale: DEFAULT_LOCALE,
  t: (key, valuesOrFallback, fallback) => {
    if (typeof valuesOrFallback === "string") return valuesOrFallback;
    const dict = dictionaries[DEFAULT_LOCALE];
    return dict[key] ?? fallback ?? key;
  },
};

export const I18nContext = createContext<I18nContextValue>(FALLBACK_CONTEXT);

export interface I18nProviderProps {
  locale?: Locale;
  /** Optional override / extension dictionary. Merged on top of built-in translations. */
  overrides?: Partial<Record<Locale, Translations>>;
  children: ReactNode;
}

export function I18nProvider({
  locale = DEFAULT_LOCALE,
  overrides,
  children,
}: I18nProviderProps) {
  const value = useMemo<I18nContextValue>(() => {
    const base = dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
    const overrideDict = overrides?.[locale] ?? {};
    const merged: Translations = { ...base, ...overrideDict };

    return {
      locale,
      t: (key, valuesOrFallback, fallback) => {
        const isValues =
          typeof valuesOrFallback === "object" && valuesOrFallback !== null;
        const values = isValues
          ? (valuesOrFallback as Record<string, string | number>)
          : undefined;
        const literalFallback = !isValues
          ? (valuesOrFallback as string | undefined)
          : fallback;
        const raw = merged[key] ?? literalFallback ?? key;
        return interpolate(raw, values);
      },
    };
  }, [locale, overrides]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
