// ============ i18n ============
export {
  I18nProvider,
  useI18n,
  I18nContext,
  flatten,
  interpolate,
  dictionaries,
  en,
  fr,
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
} from "./i18n";
export type {
  Locale,
  Translations,
  DictionaryTree,
  I18nContextValue,
  I18nProviderProps,
} from "./i18n";

// ============ Atoms ============
export { OriginStamp } from "./atoms/OriginStamp";
export type { OriginStampProps, StampKind } from "./atoms/OriginStamp";

export { Pill } from "./atoms/Pill";
export type { PillProps, PillTone } from "./atoms/Pill";

export { Button } from "./atoms/Button";
export type { ButtonProps, ButtonVariant, ButtonSize } from "./atoms/Button";

export { TextField } from "./atoms/TextField";
export type { TextFieldProps } from "./atoms/TextField";

// ============ Molecules ============
export { BrandMark } from "./molecules/BrandMark";
export type { BrandMarkProps } from "./molecules/BrandMark";

export { SearchHero } from "./molecules/SearchHero";
export type { SearchHeroProps, SearchExample } from "./molecules/SearchHero";

export { KeyValue } from "./molecules/KeyValue";
export type { KeyValueProps } from "./molecules/KeyValue";

export { StatItem } from "./molecules/StatItem";
export type { StatItemProps, StatVariant } from "./molecules/StatItem";

// ============ Organisms ============
export { GovBar } from "./organisms/GovBar";
export type { GovBarProps, GovBarLink } from "./organisms/GovBar";

export { Masthead } from "./organisms/Masthead";
export type { MastheadProps, MastheadLink } from "./organisms/Masthead";
