import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { flatten, interpolate } from "./flatten";
import { I18nProvider, useI18n } from "./I18nProvider";

describe("flatten", () => {
  it("turns a nested tree into dot-pathed keys", () => {
    expect(flatten({ a: { b: { c: "x" } }, d: "y" })).toEqual({
      "a.b.c": "x",
      d: "y",
    });
  });

  it("returns an empty object for an empty tree", () => {
    expect(flatten({})).toEqual({});
  });
});

describe("interpolate", () => {
  it("replaces {placeholders}", () => {
    expect(interpolate("Hello {name}", { name: "Móra" })).toBe("Hello Móra");
  });

  it("leaves unmatched placeholders alone", () => {
    expect(interpolate("Hello {name}")).toBe("Hello {name}");
    expect(interpolate("Hello {name}", { other: "x" })).toBe("Hello {name}");
  });

  it("coerces numbers", () => {
    expect(interpolate("{n} of {total}", { n: 12, total: 1000 })).toBe(
      "12 of 1000",
    );
  });
});

function Probe({ k }: { k: string }) {
  const { t, locale } = useI18n();
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="value">{t(k)}</span>
    </div>
  );
}

describe("I18nProvider", () => {
  it("provides English by default", () => {
    render(
      <I18nProvider>
        <Probe k="search.submit" />
      </I18nProvider>,
    );
    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(screen.getByTestId("value")).toHaveTextContent("Look up");
  });

  it("renders French when locale='fr'", () => {
    render(
      <I18nProvider locale="fr">
        <Probe k="search.submit" />
      </I18nProvider>,
    );
    expect(screen.getByTestId("locale")).toHaveTextContent("fr");
    expect(screen.getByTestId("value")).toHaveTextContent("Consulter");
  });

  it("supports a string fallback when the key is missing", () => {
    function Local() {
      const { t } = useI18n();
      return <span>{t("nope.does.not.exist", "fallback")}</span>;
    }
    render(
      <I18nProvider>
        <Local />
      </I18nProvider>,
    );
    expect(screen.getByText("fallback")).toBeInTheDocument();
  });

  it("supports an overrides dictionary", () => {
    function Local() {
      const { t } = useI18n();
      return <span>{t("search.submit")}</span>;
    }
    render(
      <I18nProvider locale="en" overrides={{ en: { "search.submit": "Find" } }}>
        <Local />
      </I18nProvider>,
    );
    expect(screen.getByText("Find")).toBeInTheDocument();
  });

  it("interpolates values when provided", () => {
    function Local() {
      const { t } = useI18n();
      return <span>{t("greeting", { name: "Móra" }, "Hello {name}")}</span>;
    }
    render(
      <I18nProvider>
        <Local />
      </I18nProvider>,
    );
    expect(screen.getByText("Hello Móra")).toBeInTheDocument();
  });
});
