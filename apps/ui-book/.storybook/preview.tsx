import type { Preview, Decorator } from "@storybook/react";
import React from "react";
import { I18nProvider, SUPPORTED_LOCALES, type Locale } from "@pulse/ui";
import "@pulse/ui/styles/origin.css";

const withI18n: Decorator = (Story, context) => {
  const locale = (context.globals.locale as Locale) ?? "en";
  return (
    <I18nProvider locale={locale}>
      <Story />
    </I18nProvider>
  );
};

const preview: Preview = {
  decorators: [withI18n],
  globalTypes: {
    locale: {
      description: "UI language",
      defaultValue: "en",
      toolbar: {
        title: "Locale",
        icon: "globe",
        items: SUPPORTED_LOCALES.map((l) => ({
          value: l,
          title: l === "en" ? "English" : "Français",
        })),
        dynamicTitle: true,
      },
    },
  },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: {
      default: "paper",
      values: [
        { name: "paper", value: "#FAFAF6" },
        { name: "card", value: "#FFFFFF" },
        { name: "ink", value: "#0E0E0C" },
      ],
    },
  },
};

export default preview;
