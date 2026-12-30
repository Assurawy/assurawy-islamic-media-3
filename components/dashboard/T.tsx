"use client";

import { useLanguage } from "@/contexts/LanguageContext";
import { getDictionary, type Lang } from "@/lib/i18n";

export function translateT(key: string, lang: Lang): string {
  return getDictionary(lang)[key] ?? key;
}

export default function T({ k }: { k: string }) {
  const { lang } = useLanguage();
  return <>{translateT(k, lang)}</>;
}
