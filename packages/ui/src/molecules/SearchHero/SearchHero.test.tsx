import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "../../i18n";
import { SearchHero } from "./SearchHero";

function withLocale(node: React.ReactNode, locale: "en" | "fr" = "en") {
  return <I18nProvider locale={locale}>{node}</I18nProvider>;
}

describe("SearchHero", () => {
  it("renders a search form with the localised label, input, and submit", () => {
    render(withLocale(<SearchHero />));
    const region = screen.getByRole("search");
    expect(region).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Search" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Look up/ })).toBeInTheDocument();
  });

  it("uses French strings when locale='fr'", () => {
    render(withLocale(<SearchHero />, "fr"));
    expect(screen.getByRole("textbox", { name: "Rechercher" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Consulter/ })).toBeInTheDocument();
  });

  it("renders example chips when provided", () => {
    render(
      withLocale(
        <SearchHero
          examples={[
            { label: "Móra Lindqvist", href: "/artist" },
            { label: "SE-ABC-26-00041", href: "/artist" },
          ]}
        />,
      ),
    );
    expect(screen.getByRole("link", { name: "Móra Lindqvist" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "SE-ABC-26-00041" })).toBeInTheDocument();
  });

  it("calls onSubmit with the input value", async () => {
    const onSubmit = vi.fn();
    render(withLocale(<SearchHero onSubmit={onSubmit} />));
    await userEvent.type(screen.getByRole("textbox"), "móra");
    await userEvent.click(screen.getByRole("button"));
    expect(onSubmit).toHaveBeenCalledWith("móra");
  });

  it("respects overrides over i18n defaults", () => {
    render(
      withLocale(
        <SearchHero labelText="Find" submitText="Go" placeholder="anything" />,
      ),
    );
    expect(screen.getByRole("textbox", { name: "Find" })).toHaveAttribute(
      "placeholder",
      "anything",
    );
    expect(screen.getByRole("button", { name: /Go/ })).toBeInTheDocument();
  });
});
