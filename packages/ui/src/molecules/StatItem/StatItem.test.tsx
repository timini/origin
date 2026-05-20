import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatItem } from "./StatItem";

describe("StatItem", () => {
  it("renders label, value, and sub", () => {
    render(<StatItem label="Records on file" value="1,284,109" sub="+ 427 today" />);
    expect(screen.getByText("Records on file")).toHaveClass("label");
    expect(screen.getByText("1,284,109")).toHaveClass("v", "tnum");
    expect(screen.getByText("+ 427 today")).toHaveClass("sub");
  });

  it("applies the live variant", () => {
    const { container } = render(<StatItem label="x" value="1" variant="live" />);
    expect(container.querySelector(".stat-item")).toHaveClass("live");
  });

  it("applies the disputed variant", () => {
    const { container } = render(<StatItem label="x" value="24" variant="disputed" />);
    expect(container.querySelector(".stat-item")).toHaveClass("disputed");
  });

  it("omits sub when not provided", () => {
    const { container } = render(<StatItem label="x" value="1" />);
    expect(container.querySelector(".sub")).toBeNull();
  });
});
