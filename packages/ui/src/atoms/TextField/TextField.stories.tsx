import type { Meta, StoryObj } from "@storybook/react";
import { within, userEvent, expect, fn } from "@storybook/test";
import { TextField } from "./TextField";

const meta: Meta<typeof TextField> = {
  title: "Atoms/TextField",
  component: TextField,
  parameters: { layout: "centered", backgrounds: { default: "paper" } },
  argTypes: { onChange: { action: "changed" } },
};
export default meta;
type Story = StoryObj<typeof TextField>;

export const Default: Story = {
  args: {
    "aria-label": "Email address",
    placeholder: "you@example.com",
    onChange: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByRole("textbox");
    await userEvent.type(input, "moi@example.fr");
    await expect(args.onChange).toHaveBeenCalled();
    await expect(input).toHaveValue("moi@example.fr");
  },
};
