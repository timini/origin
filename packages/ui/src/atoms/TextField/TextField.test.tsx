import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TextField } from "./TextField";

describe("TextField", () => {
  it("renders an input with the .field class and ARIA label", () => {
    render(<TextField aria-label="Search" placeholder="Try…" />);
    const input = screen.getByRole("textbox", { name: "Search" });
    expect(input).toHaveClass("field");
    expect(input).toHaveAttribute("placeholder", "Try…");
  });

  it("calls onChange when typed into", async () => {
    const onChange = vi.fn();
    render(<TextField aria-label="x" onChange={onChange} />);
    await userEvent.type(screen.getByRole("textbox"), "m");
    expect(onChange).toHaveBeenCalled();
  });

  it("accepts type=email", () => {
    render(<TextField aria-label="Email" type="email" />);
    // role differs for email inputs in jsdom; use generic query
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("type", "email");
  });
});
