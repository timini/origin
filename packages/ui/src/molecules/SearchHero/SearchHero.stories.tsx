import type { Meta, StoryObj } from "@storybook/react";
import { within, userEvent, expect, fn } from "@storybook/test";
import { SearchHero } from "./SearchHero";

const meta: Meta<typeof SearchHero> = {
  title: "Molecules/SearchHero",
  component: SearchHero,
  parameters: { layout: "padded", backgrounds: { default: "paper" } },
  argTypes: { onSubmit: { action: "submit" } },
};
export default meta;
type Story = StoryObj<typeof SearchHero>;

const examples = [
  { label: "Móra Lindqvist", href: "#" },
  { label: "SE-ABC-26-00041", href: "#" },
  { label: "open.spotify.com/album/2K7xL…", href: "#" },
  { label: "bandcamp.com/album/field-notes…", href: "#" },
];

export const Default: Story = {
  args: { examples, onSubmit: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole("textbox");
    await userEvent.type(input, "Móra");
    await userEvent.click(canvas.getByRole("button"));
    await expect(args.onSubmit).toHaveBeenCalledWith("Móra");
  },
};

export const French: Story = {
  args: { examples },
  globals: { locale: "fr" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("button", { name: /Consulter/ })).toBeInTheDocument();
  },
};

export const NoExamples: Story = {
  args: {},
};
