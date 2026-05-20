"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useI18n } from "../../i18n";

export interface SearchExample {
  label: string;
  href: string;
}

export interface SearchHeroProps {
  /** Override the localised "Search" label. */
  labelText?: string;
  /** Override the localised placeholder. */
  placeholder?: string;
  /** Override the localised submit button. */
  submitText?: string;
  /** Example chips shown beneath the input. */
  examples?: SearchExample[];
  /** Called on submit with the current input value. Defaults to navigating to /artist. */
  onSubmit?: (query: string) => void;
  /** Initial value of the input. */
  defaultValue?: string;
  className?: string;
  children?: ReactNode;
}

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function SearchHero({
  labelText,
  placeholder,
  submitText,
  examples,
  onSubmit,
  defaultValue = "",
  className,
  children,
}: SearchHeroProps) {
  const { t } = useI18n();
  const [value, setValue] = useState(defaultValue);

  const lab = labelText ?? t("search.label");
  const ph = placeholder ?? t("search.placeholder");
  const submit = submitText ?? t("search.submit");
  const tryLabel = t("search.tryLabel");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit?.(value);
  }

  return (
    <div className={className}>
      <form className="search-form" onSubmit={handleSubmit} role="search">
        <label className="field-label" htmlFor="origin-q">
          {lab}
        </label>
        <input
          id="origin-q"
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={ph}
          autoComplete="off"
          aria-label={lab}
        />
        <button type="submit">
          {submit}
          <ArrowIcon />
        </button>
      </form>

      {examples && examples.length > 0 ? (
        <div className="search-examples">
          <span className="lbl">{tryLabel}</span>
          {examples.map((ex) => (
            <a key={ex.label} href={ex.href}>
              {ex.label}
            </a>
          ))}
        </div>
      ) : null}

      {children}
    </div>
  );
}
