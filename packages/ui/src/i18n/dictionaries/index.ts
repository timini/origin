import type { Locale, Translations } from "../types";
import { flatten } from "../flatten";
import en from "./en";
import fr from "./fr";

export const dictionaries: Record<Locale, Translations> = {
  en: flatten(en),
  fr: flatten(fr),
};

export { en, fr };
