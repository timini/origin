import type { Metadata } from "next";
import { I18nProvider, type Locale } from "@pulse/ui";
import "@pulse/ui/styles/origin.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Origin — The public register of human-made music.",
  description:
    "Origin is the public register of human-made music. Look up any artist, ISRC, or streaming URL.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Locale wiring: in production, derive from cookie / header / route segment.
  // For now we hardwire English; switch to "fr" to preview the French build.
  const locale: Locale = "en";
  return (
    <html lang={locale}>
      <body>
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
