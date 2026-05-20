import type { Meta, StoryObj } from "@storybook/react";
import { within, expect } from "@storybook/test";
import { BrandMark } from "./BrandMark";

const meta: Meta<typeof BrandMark> = {
  title: "Molecules/BrandMark",
  component: BrandMark,
  parameters: { layout: "centered", backgrounds: { default: "paper" } },
};
export default meta;
type Story = StoryObj<typeof BrandMark>;

export const Default: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("link")).toHaveAttribute("href", "/");
    await expect(canvas.getByText("Origin")).toBeInTheDocument();
  },
};

export const French: Story = {
  args: {},
  globals: { locale: "fr" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Le Registre Public")).toBeInTheDocument();
  },
};

export const NoSubtitle: Story = {
  args: { hideSub: true },
};
