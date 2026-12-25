"use client";

import { useLanguage } from "@/contexts/LanguageContext";

const W: Record<string, Record<string, string>> = {
  "Student Dashboard": { ha: "Shafin Ɗalibi", ar: "لوحة الطالب" },
  "My Journey": { ha: "Tafiyar Karatuna", ar: "رحلتي" },
  "Memorization": { ha: "Hadda", ar: "الحفظ" },
  "Recitation": { ha: "Tilawa", ar: "التلاوة" },
  "Notifications": { ha: "Sanarwoyi", ar: "الإشعارات" },
  "Courses": { ha: "Darussan Kwas", ar: "الدورات" },
  "Lessons": { ha: "Darussa", ar: "الدروس" },
  "Certificates": { ha: "Takaddun Shaida", ar: "الشهادات" },
  "Qur'an Academy": { ha: "Makarantar Alƙur'ani", ar: "أكاديمية القرآن" },
  "Continue your recitation journey": { ha: "Ci gaba da karatun Alƙur'ani", ar: "واصل رحلتك في التلاوة" },
};

export default function T({ k }: { k: string }) {
  const { lang } = useLanguage();
  return <>{W[k]?.[lang] ?? k}</>;
}
