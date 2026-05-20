import type { Meta, StoryObj } from "@storybook/react";
import { within, expect } from "@storybook/test";
import { Pill } from "./Pill";

const meta: Meta<typeof Pill> = {
  title: "Atoms/Pill",
  component: Pill,
  parameters: { layout: "centered", backgrounds: { default: "paper" } },
  argTypes: {
    tone: { control: "inline-radio", options: ["blue", "red", "grey", "ink"] },
    dot: { control: "boolean" },
  },
};
export default meta;
type Story = StoryObj<typeof Pill>;

export const Registered: Story = {
  args: { tone: "blue", dot: true, children: "Registered" },
  play: async ({ canvasElement }) => {
    const dot = within(canvasElement).getByTestId("pill-dot");
    await expect(dot).toBeInTheDocument();
  },
};

export const Legacy: Story = {
  args: { tone: "grey", dot: true, children: "Legacy" },
};

export const Disputed: Story = {
  args: { tone: "red", dot: true, children: "Disputed" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Disputed").parentElement).toHaveClass("red");
  },
};

export const Ink: Story = {
  args: { tone: "ink", children: "4 LPs · 2 EPs" },
};

export const AllTones: Story = {
  render: () => (
    <div style={{ display: "flex", gap: 10, padding: 24 }}>
      <Pill tone="blue" dot>Registered</Pill>
      <Pill tone="grey" dot>Legacy</Pill>
      <Pill tone="red" dot>Disputed</Pill>
      <Pill tone="ink">Witnessed by Norm Editions</Pill>
    </div>
  ),
};
