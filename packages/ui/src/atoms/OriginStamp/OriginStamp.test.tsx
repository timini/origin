import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { I18nProvider } from "../../i18n";
import { OriginStamp } from "./OriginStamp";

function withLocale(node: React.ReactNode, locale: "en" | "fr" = "en") {
  return <I18nProvider locale={locale}>{node}</I18nProvider>;
}

describe("OriginStamp", () => {
  it("renders a registered stamp by default with English arc text", () => {
    render(withLocale(<OriginStamp />));
    const svg = screen.getByRole("img");
    expect(svg).toHaveAttribute("data-kind", "registered");
    expect(svg).toHaveTextContent(/REGISTERED · HUMAN ORIGIN/);
    expect(svg).toHaveTextContent(/ORIGIN · THE PUBLIC REGISTER/);
  });

  it("renders the legacy variant with a dashed pulse", () => {
    render(withLocale(<OriginStamp kind="legacy" />));
    const svg = screen.getByRole("img");
    expect(svg).toHaveAttribute("data-kind", "legacy");
    const dashedPath = svg.querySelector("path[stroke-dasharray]");
    expect(dashedPath).not.toBeNull();
  });

  it("renders the disputed variant with a flat pulse line", () => {
    render(withLocale(<OriginStamp kind="disputed" />));
    const svg = screen.getByRole("img");
    expect(svg).toHaveAttribute("data-kind", "disputed");
    expect(svg).toHaveTextContent(/DISPUTED · UNDER REVIEW/);
  });

  it("localises the arc text in French", () => {
    render(withLocale(<OriginStamp />, "fr"));
    const svg = screen.getByRole("img");
    expect(svg).toHaveTextContent(/INSCRIT · ORIGINE HUMAINE/);
    expect(svg).toHaveTextContent(/LE REGISTRE PUBLIC/);
  });

  it("uses a localised aria-label", () => {
    render(withLocale(<OriginStamp />, "fr"));
    expect(
      screen.getByRole("img", { name: /Inscrit · Origine Humaine/i }),
    ).toBeInTheDocument();
  });

  it("accepts a custom serial and date", () => {
    render(withLocale(<OriginStamp serial="№ 99·999·999" date="2030·01·01" />));
    const svg = screen.getByRole("img");
    expect(svg).toHaveTextContent("№ 99·999·999");
    expect(svg).toHaveTextContent("2030·01·01");
  });
});
