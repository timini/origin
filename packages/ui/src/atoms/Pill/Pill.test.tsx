import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Pill } from "./Pill";

describe("Pill", () => {
  it("renders with the ink tone by default", () => {
    render(<Pill>Filed</Pill>);
    expect(screen.getByText("Filed").parentElement).toHaveClass("pill", "ink");
  });

  it("applies the blue tone", () => {
    render(<Pill tone="blue">Registered</Pill>);
    expect(screen.getByText("Registered").parentElement).toHaveClass("pill", "blue");
  });

  it("applies the red tone", () => {
    render(<Pill tone="red">Disputed</Pill>);
    expect(screen.getByText("Disputed").parentElement).toHaveClass("pill", "red");
  });

  it("applies the grey tone", () => {
    render(<Pill tone="grey">Legacy</Pill>);
    expect(screen.getByText("Legacy").parentElement).toHaveClass("pill", "grey");
  });

  it("renders a leading dot when dot is true", () => {
    render(<Pill dot>x</Pill>);
    expect(screen.getByTestId("pill-dot")).toBeInTheDocument();
  });

  it("omits the dot by default", () => {
    render(<Pill>x</Pill>);
    expect(screen.queryByTestId("pill-dot")).toBeNull();
  });
});
