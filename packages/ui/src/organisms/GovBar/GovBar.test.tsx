import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { I18nProvider } from "../../i18n";
import { GovBar } from "./GovBar";

function withLocale(node: React.ReactNode, locale: "en" | "fr" = "en") {
  return <I18nProvider locale={locale}>{node}</I18nProvider>;
}

describe("GovBar", () => {
  it("renders the localised brand strip and operational status", () => {
    render(withLocale(<GovBar />));
    expect(
      screen.getByText(/A community-run register of human-made music/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/All systems operational/i)).toBeInTheDocument();
  });

  it("uses French strings under locale='fr'", () => {
    render(withLocale(<GovBar />, "fr"));
    expect(
      screen.getByText(/Un registre communautaire de la musique faite par des humains/i),
    ).toBeInTheDocument();
  });

  it("supports a status=null to hide the status pill", () => {
    render(withLocale(<GovBar status={null} />));
    expect(screen.queryByText(/All systems operational/i)).toBeNull();
  });

  it("renders custom links", () => {
    render(
      withLocale(
        <GovBar links={[{ href: "/a", label: "About" }, { href: "/b", label: "Contact" }]} />,
      ),
    );
    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute("href", "/a");
    expect(screen.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/b");
  });
});
