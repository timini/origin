import type { Meta, StoryObj } from "@storybook/react";
import { within, expect } from "@storybook/test";
import { GovBar } from "./GovBar";

const meta: Meta<typeof GovBar> = {
  title: "Organisms/GovBar",
  component: GovBar,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof GovBar>;

export const Default: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(/A community-run register/i),
    ).toBeInTheDocument();
  },
};

export const French: Story = {
  args: {},
  globals: { locale: "fr" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(/Un registre communautaire/i),
    ).toBeInTheDocument();
  },
};

export const NoStatus: Story = {
  args: { status: null },
};
