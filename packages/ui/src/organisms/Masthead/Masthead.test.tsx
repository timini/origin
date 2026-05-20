import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { I18nProvider } from "../../i18n";
import { Masthead } from "./Masthead";

function withLocale(node: React.ReactNode, locale: "en" | "fr" = "en") {
  return <I18nProvider locale={locale}>{node}</I18nProvider>;
}

describe("Masthead", () => {
  it("renders the brand, localised menu, and CTA", () => {
    render(withLocale(<Masthead />));
    expect(screen.getByText("Origin")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Search" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "The Register" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Verify your music/i })).toBeInTheDocument();
  });

  it("marks the active menu link", () => {
    render(withLocale(<Masthead />));
    expect(screen.getByRole("link", { name: "Search" })).toHaveClass("active");
  });

  it("translates menu in French", () => {
    render(withLocale(<Masthead />, "fr"));
    expect(screen.getByRole("link", { name: "Rechercher" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Le Registre" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Vérifier votre musique/i })).toBeInTheDocument();
  });

  it("can hide the CTA", () => {
    render(withLocale(<Masthead cta={null} />));
    expect(screen.queryByRole("link", { name: /Verify your music/i })).toBeNull();
  });

  it("accepts custom links", () => {
    render(
      withLocale(
        <Masthead
          links={[
            { href: "/a", label: "Alpha", active: true },
            { href: "/b", label: "Beta" },
          ]}
        />,
      ),
    );
    expect(screen.getByRole("link", { name: "Alpha" })).toHaveClass("active");
    expect(screen.queryByRole("link", { name: "Search" })).toBeNull();
  });
});
