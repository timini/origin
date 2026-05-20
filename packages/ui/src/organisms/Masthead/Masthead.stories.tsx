import type { Meta, StoryObj } from "@storybook/react";
import { within, expect } from "@storybook/test";
import { Masthead } from "./Masthead";

const meta: Meta<typeof Masthead> = {
  title: "Organisms/Masthead",
  component: Masthead,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof Masthead>;

export const Default: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Origin")).toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: "Search" })).toHaveClass("active");
  },
};

export const French: Story = {
  args: {},
  globals: { locale: "fr" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("link", { name: "Rechercher" }),
    ).toBeInTheDocument();
  },
};

export const Compact: Story = {
  args: { cta: null, secondary: null },
};
