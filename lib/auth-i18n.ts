import type { Lang } from "@/lib/i18n";

const AUTH: Record<string, Partial<Record<Lang, string>>> = {
  "Loading...": { ha: "Ana lodawa...", ar: "جارٍ التحميل..." },
  "Welcome Back": { ha: "Barka da Dawowa", ar: "مرحباً بعودتك" },
  "Sign in to access your Islamic Media & Academy portal": { ha: "Shiga don samun damar shafin karatunka", ar: "سجّل الدخول للوصول إلى بوابة الأكاديمية" },
  "Email Address": { ha: "Adireshin Imel", ar: "البريد الإلكتروني" },
  "Password": { ha: "Kalmar Sirri", ar: "كلمة المرور" },
  "Forgot password?": { ha: "Ka manta kalmar sirri?", ar: "نسيت كلمة المرور؟" },
  "Hide": { ha: "Ɓoye", ar: "إخفاء" },
  "Show": { ha: "Nuna", ar: "إظهار" },
  "Remember this device": { ha: "Tuna wannan na'urar", ar: "تذكّر هذا الجهاز" },
  "Signing in...": { ha: "Ana shiga...", ar: "جارٍ تسجيل الدخول..." },
  "Sign In": { ha: "Shiga", ar: "تسجيل الدخول" },
  "Don't have an account?": { ha: "Ba ka da asusu?", ar: "ليس لديك حساب؟" },
  "Create an account": { ha: "Buɗe asusu", ar: "إنشاء حساب" },
  "Invalid email or password. Please try again.": { ha: "Imel ko kalmar sirri ba daidai ba. Sake gwadawa.", ar: "البريد أو كلمة المرور غير صحيحة. حاول مرة أخرى." },
  "An unexpected error occurred. Please check your connection.": { ha: "An samu matsala. Duba intanet ɗinka.", ar: "حدث خطأ غير متوقع. تحقق من اتصالك." },
  "Create your learning account": { ha: "Buɗe asusun karatunka", ar: "أنشئ حسابك التعليمي" },
  "Register as a Student": { ha: "Yi Rajista a Matsayin Ɗalibi", ar: "التسجيل كطالب" },
  "Full Name": { ha: "Cikakken Suna", ar: "الاسم الكامل" },
  "WhatsApp Number": { ha: "Lambar WhatsApp", ar: "رقم واتساب" },
  "(optional)": { ha: "(ba dole ba)", ar: "(اختياري)" },
  "We'll send enrollment and certificate updates here.": { ha: "Za mu aiko bayanan rajista da takardar shaida a nan.", ar: "سنرسل تحديثات التسجيل والشهادات إلى هنا." },
  "Creating account…": { ha: "Ana buɗe asusu…", ar: "جارٍ إنشاء الحساب…" },
  "Create Account": { ha: "Buɗe Asusu", ar: "إنشاء الحساب" },
  "Already have an account?": { ha: "Kana da asusu?", ar: "لديك حساب بالفعل؟" },
  "Log in": { ha: "Shiga", ar: "تسجيل الدخول" },
  "Something went wrong. Please try again.": { ha: "An samu matsala. Sake gwadawa.", ar: "حدث خطأ. حاول مرة أخرى." },
  "The academy is under maintenance. Please try again later.": { ha: "Ana gyaran dandalin. Sake gwadawa anjima.", ar: "المنصة قيد الصيانة. حاول مرة أخرى لاحقاً." },
};

export const ta = (text: string, lang: Lang): string => AUTH[text]?.[lang] ?? text;
