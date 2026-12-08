import type { Metadata } from "next";
import { cookies } from "next/headers";
import { I18nProvider, type Locale } from "@pulse/ui";
import "@pulse/ui/styles/origin.css";
import "./globals.css";
import { SiteShell } from "@/components/SiteShell";

export const metadata: Metadata = {
  title: "Origin — The public register of human-made music.",
  description:
    "Origin is the public register of human-made music. Search any artist, ISRC, MBID, or streaming URL — backed by MusicBrainz CC0 metadata and signed human-origin attestations.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let locale: Locale = "en";
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get("origin_locale")?.value;
    if (raw === "fr" || raw === "en") {
      locale = raw;
    }
  } catch {
    locale = "en";
  }

  return (
    <html lang={locale}>
      <body>
        <I18nProvider locale={locale}>
          <SiteShell>{children}</SiteShell>
        </I18nProvider>
      </body>
    </html>
  );
}
