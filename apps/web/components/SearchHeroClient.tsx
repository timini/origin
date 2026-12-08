"use client";

import { useRouter } from "next/navigation";
import { SearchHero, type SearchExample } from "@pulse/ui";

export function SearchHeroClient({
  examples,
  defaultValue = "",
  className,
}: {
  examples?: SearchExample[];
  defaultValue?: string;
  className?: string;
}) {
  const router = useRouter();

  function handleSubmit(query: string) {
    const trimmed = query.trim();
    if (!trimmed) {
      router.push("/search");
      return;
    }
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <SearchHero
      examples={examples}
      defaultValue={defaultValue}
      onSubmit={handleSubmit}
      className={className}
    />
  );
}
