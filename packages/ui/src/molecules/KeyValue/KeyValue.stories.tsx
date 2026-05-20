import type { Meta, StoryObj } from "@storybook/react";
import { within, expect } from "@storybook/test";
import { KeyValue } from "./KeyValue";

const meta: Meta<typeof KeyValue> = {
  title: "Molecules/KeyValue",
  component: KeyValue,
  parameters: { layout: "padded", backgrounds: { default: "paper" } },
};
export default meta;
type Story = StoryObj<typeof KeyValue>;

export const Default: Story = {
  args: { label: "Legal name", value: "Móra Anna-Lisa Lindqvist" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Legal name")).toBeInTheDocument();
  },
};

export const Mono: Story = {
  args: { label: "ISRC", value: "SE-ABC-26-00041", mono: true },
};

export const Stacked: Story = {
  render: () => (
    <div style={{ maxWidth: 560 }}>
      <KeyValue label="Legal name" value="Móra Anna-Lisa Lindqvist" />
      <KeyValue label="ISNI" value="0000 0004 8221 7193" mono />
      <KeyValue label="Country" value="SE · Sweden" />
      <KeyValue label="First attested" value="2024·06·08" mono />
      <KeyValue label="Distributor" value="Norm Editions" />
    </div>
  ),
};
