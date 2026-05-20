import type { Meta, StoryObj } from "@storybook/react";
import { within, expect } from "@storybook/test";
import { OriginStamp } from "./OriginStamp";

const meta: Meta<typeof OriginStamp> = {
  title: "Atoms/OriginStamp",
  component: OriginStamp,
  parameters: { layout: "centered", backgrounds: { default: "paper" } },
  argTypes: {
    kind: { control: "inline-radio", options: ["registered", "legacy", "disputed"] },
    rotation: { control: { type: "range", min: -20, max: 20, step: 1 } },
    size: { control: { type: "number" } },
    serial: { control: "text" },
    date: { control: "text" },
  },
};
export default meta;
type Story = StoryObj<typeof OriginStamp>;

export const Registered: Story = {
  args: { kind: "registered", size: 220 },
  play: async ({ canvasElement }) => {
    const svg = within(canvasElement).getByRole("img");
    await expect(svg).toHaveAttribute("data-kind", "registered");
    await expect(svg).toHaveTextContent(/REGISTERED · HUMAN ORIGIN/);
  },
};

export const Legacy: Story = {
  args: { kind: "legacy", size: 220 },
  play: async ({ canvasElement }) => {
    const svg = within(canvasElement).getByRole("img");
    await expect(svg).toHaveAttribute("data-kind", "legacy");
    const dashed = svg.querySelector("path[stroke-dasharray]");
    await expect(dashed).not.toBeNull();
  },
};

export const Disputed: Story = {
  args: { kind: "disputed", size: 220 },
  play: async ({ canvasElement }) => {
    const svg = within(canvasElement).getByRole("img");
    await expect(svg).toHaveAttribute("data-kind", "disputed");
    await expect(svg).toHaveTextContent(/DISPUTED · UNDER REVIEW/);
  },
};

export const ThreeStates: Story = {
  render: () => (
    <div style={{ display: "flex", gap: 36, alignItems: "center", padding: 24 }}>
      <OriginStamp kind="registered" size={180} />
      <OriginStamp kind="legacy" size={180} />
      <OriginStamp kind="disputed" size={180} />
    </div>
  ),
};

export const French: Story = {
  args: { kind: "registered", size: 240 },
  globals: { locale: "fr" },
  parameters: { docs: { description: { story: "Use the locale picker in the toolbar to switch the arc text. This story defaults to French." } } },
  play: async ({ canvasElement }) => {
    const svg = within(canvasElement).getByRole("img");
    await expect(svg).toHaveTextContent(/INSCRIT · ORIGINE HUMAINE/);
  },
};
