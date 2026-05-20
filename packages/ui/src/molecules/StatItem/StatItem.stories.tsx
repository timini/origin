import type { Meta, StoryObj } from "@storybook/react";
import { within, expect } from "@storybook/test";
import { StatItem } from "./StatItem";

const meta: Meta<typeof StatItem> = {
  title: "Molecules/StatItem",
  component: StatItem,
  parameters: { layout: "padded", backgrounds: { default: "paper" } },
  argTypes: {
    variant: { control: "inline-radio", options: ["default", "live", "disputed"] },
  },
};
export default meta;
type Story = StoryObj<typeof StatItem>;

export const Default: Story = {
  args: { label: "Verified artists", value: "38,402", sub: "across 47 countries" },
};

export const Live: Story = {
  args: {
    label: "Records on file",
    value: "1,284,109",
    sub: "+ 427 in the past 24 hrs",
    variant: "live",
  },
  play: async ({ canvasElement }) => {
    const root = canvasElement.querySelector(".stat-item")!;
    await expect(root).toHaveClass("live");
  },
};

export const Disputed: Story = {
  args: { label: "Disputed entries", value: "24", sub: "under review", variant: "disputed" },
};
