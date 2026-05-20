import type { Meta, StoryObj } from "@storybook/react";
import { within, userEvent, expect, fn } from "@storybook/test";
import { Button } from "./Button";

const meta: Meta<typeof Button> = {
  title: "Atoms/Button",
  component: Button,
  parameters: { layout: "centered", backgrounds: { default: "paper" } },
  argTypes: {
    variant: { control: "inline-radio", options: ["filled", "ghost"] },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
    onClick: { action: "clicked" },
  },
};
export default meta;
type Story = StoryObj<typeof Button>;

export const Filled: Story = {
  args: { children: "Verify your music", onClick: fn() },
  play: async ({ canvasElement, args }) => {
    const btn = within(canvasElement).getByRole("button", { name: /verify your music/i });
    await expect(btn).toHaveClass("btn");
    await userEvent.click(btn);
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const Ghost: Story = {
  args: { variant: "ghost", children: "See a sample record" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button")).toHaveClass("ghost");
  },
};

export const Large: Story = {
  args: { size: "lg", children: "Open full record →" },
};

export const Small: Story = {
  args: { size: "sm", children: "Verify your music" },
};

export const AsLink: Story = {
  args: { href: "/verify", children: "Verify your music" },
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole("link");
    await expect(link).toHaveAttribute("href", "/verify");
  },
};
