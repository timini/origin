import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { KeyValue } from "./KeyValue";

describe("KeyValue", () => {
  it("renders label + value in .kv", () => {
    const { container } = render(<KeyValue label="ISNI" value="0000…" />);
    expect(container.querySelector(".kv")).toBeInTheDocument();
    expect(screen.getByText("ISNI")).toHaveClass("k");
    expect(screen.getByText("0000…")).toHaveClass("v");
  });

  it("adds mono class when mono=true", () => {
    render(<KeyValue label="ISRC" value="SE-ABC-26-00041" mono />);
    expect(screen.getByText("SE-ABC-26-00041")).toHaveClass("v", "mono");
  });

  it("forwards className", () => {
    const { container } = render(<KeyValue label="x" value="y" className="extra" />);
    expect(container.querySelector(".kv")).toHaveClass("kv", "extra");
  });
});
