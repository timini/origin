import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { I18nProvider } from "../../i18n";
import { BrandMark } from "./BrandMark";

function withLocale(node: React.ReactNode, locale: "en" | "fr" = "en") {
  return <I18nProvider locale={locale}>{node}</I18nProvider>;
}

describe("BrandMark", () => {
  it("renders an anchor with the localised wordmark and subtitle", () => {
    render(withLocale(<BrandMark />));
    expect(screen.getByText("Origin")).toBeInTheDocument();
    expect(screen.getByText("The Public Register")).toBeInTheDocument();
  });

  it("localises the subtitle in French", () => {
    render(withLocale(<BrandMark />, "fr"));
    expect(screen.getByText("Le Registre Public")).toBeInTheDocument();
  });

  it("defaults href to /", () => {
    render(withLocale(<BrandMark />));
    expect(screen.getByRole("link")).toHaveAttribute("href", "/");
  });

  it("can hide the subtitle", () => {
    render(withLocale(<BrandMark hideSub />));
    expect(screen.queryByText("The Public Register")).toBeNull();
    expect(screen.getByText("Origin")).toBeInTheDocument();
  });

  it("accepts custom wordmark/sub overrides", () => {
    render(withLocale(<BrandMark wordmark="Carbon" sub="Vol. I" />));
    expect(screen.getByText("Carbon")).toBeInTheDocument();
    expect(screen.getByText("Vol. I")).toBeInTheDocument();
  });
});
