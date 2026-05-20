import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "./Button";

describe("Button", () => {
  it("renders a filled button by default", () => {
    render(<Button>Verify your music</Button>);
    const btn = screen.getByRole("button", { name: /verify your music/i });
    expect(btn).toHaveClass("btn");
    expect(btn).not.toHaveClass("ghost");
  });

  it("applies the ghost variant", () => {
    render(<Button variant="ghost">Cancel</Button>);
    expect(screen.getByRole("button")).toHaveClass("btn", "ghost");
  });

  it("applies the lg size", () => {
    render(<Button size="lg">Big</Button>);
    expect(screen.getByRole("button")).toHaveClass("btn", "lg");
  });

  it("applies the sm size", () => {
    render(<Button size="sm">Small</Button>);
    expect(screen.getByRole("button")).toHaveClass("btn", "sm");
  });

  it("renders an anchor when href is provided", () => {
    render(<Button href="/verify">Verify</Button>);
    const link = screen.getByRole("link", { name: "Verify" });
    expect(link).toHaveAttribute("href", "/verify");
    expect(link).toHaveClass("btn");
  });

  it("invokes onClick", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>tap</Button>);
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("disables onClick when disabled", async () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>nope</Button>);
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).not.toHaveBeenCalled();
  });
});
