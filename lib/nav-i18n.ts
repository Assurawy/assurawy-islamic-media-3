import type { Lang } from "@/lib/i18n";

// English label -> translations. Add a key here for each new language.
const NAV: Record<string, Partial<Record<Lang, string>>> = {
  "Academic Programs": { ha: "Shirye-shiryen Karatu", ar: "البرامج الأكاديمية" },
  "Achievements": { ha: "Nasarori", ar: "الإنجازات" },
  "Alerts": { ha: "Faɗakarwa", ar: "التنبيهات" },
  "All": { ha: "Duka", ar: "الكل" },
  "Announcements": { ha: "Sanarwa", ar: "الإعلانات" },
  "Articles": { ha: "Maƙaloli", ar: "المقالات" },
  "Certificates": { ha: "Takaddun Shaida", ar: "الشهادات" },
  "Courses": { ha: "Darussan Kwas", ar: "الدورات" },
  "Home": { ha: "Gida", ar: "الرئيسية" },
  "Lessons": { ha: "Darussa", ar: "الدروس" },
  "Lesson Discipline": { ha: "Ladabtar da Darussa", ar: "انضباط الدروس" },
  "Leaderboards": { ha: "Jerin Matsayi", ar: "لوحات المتصدرين" },
  "Score & Progress Reset": { ha: "Sake Saita Maki da Ci Gaba", ar: "إعادة ضبط الدرجات والتقدم" },
  "Live Classes": { ha: "Ajin Kai Tsaye", ar: "الفصول المباشرة" },
  "Live classes": { ha: "Ajin Kai Tsaye", ar: "الفصول المباشرة" },
  "My Courses": { ha: "Kwasakwasaina", ar: "دوراتي" },
  "My Programs": { ha: "Shirye-shiryena", ar: "برامجي" },
  "New Course": { ha: "Sabon Kwas", ar: "دورة جديدة" },
  "Notifications": { ha: "Sanarwoyi", ar: "الإشعارات" },
  "Overview": { ha: "Taƙaitawa", ar: "نظرة عامة" },
  "Profile": { ha: "Bayanan Kai", ar: "الملف الشخصي" },
  "Programs": { ha: "Shirye-shirye", ar: "البرامج" },
  "Quizzes": { ha: "Jarrabawar Gwaji", ar: "الاختبارات" },
  "Ranking": { ha: "Matsayi", ar: "الترتيب" },
  "Recitation Review": { ha: "Duba Karatun Alƙur'ani", ar: "مراجعة التلاوة" },
  "Scheduling": { ha: "Jadawali", ar: "الجدولة" },
  "Students": { ha: "Ɗalibai", ar: "الطلاب" },
  "Teachers": { ha: "Malamai", ar: "المعلمون" },
  "Dashboard": { ha: "Shafin Gudanarwa", ar: "لوحة التحكم" },
  "Calendar": { ha: "Kalanda", ar: "التقويم" },
  "Menu": { ha: "Menu", ar: "القائمة" },
  "Close": { ha: "Rufe", ar: "إغلاق" },
  "Admin": { ha: "Mai Gudanarwa", ar: "المسؤول" },
  "Teacher": { ha: "Malami", ar: "المعلم" },
  "Student": { ha: "Ɗalibi", ar: "الطالب" },
  "portal": { ha: "dandali", ar: "بوابة" },
  "Open admin navigation": { ha: "Buɗe menu na gudanarwa", ar: "فتح قائمة الإدارة" },
  "Close menu": { ha: "Rufe menu", ar: "إغلاق القائمة" },
};

export function tn(label: string, lang: Lang): string {
  return NAV[label]?.[lang] ?? label;
}
