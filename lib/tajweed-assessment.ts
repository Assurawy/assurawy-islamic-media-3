export const TAJWEED_CATEGORIES = [
  "MAKHARIJ",
  "SIFAAT",
  "AHKAM",
  "MADD_GHUNNAH",
  "WAQF_IBTIDA",
  "FLUENCY_ACCURACY",
] as const;

export type TajweedCategory = (typeof TAJWEED_CATEGORIES)[number];

export const TAJWEED_CATEGORY_LABELS: Record<TajweedCategory, string> = {
  MAKHARIJ: "Makharij al-Huruf",
  SIFAAT: "Sifaat al-Huruf",
  AHKAM: "Ahkam al-Tajweed",
  MADD_GHUNNAH: "Madd and Ghunnah",
  WAQF_IBTIDA: "Waqf and Ibtida",
  FLUENCY_ACCURACY: "Fluency and accuracy",
};

export function calculateTajweedResult(scores: Array<{ score: number; maxScore: number }>) {
  if (scores.length !== TAJWEED_CATEGORIES.length) throw new Error("Exactly six Tajweed categories are required.");
  const totalScore = scores.reduce((sum, item) => sum + item.score, 0);
  const maxScore = scores.reduce((sum, item) => sum + item.maxScore, 0);
  if (!Number.isInteger(totalScore) || !Number.isInteger(maxScore) || maxScore <= 0 ||
      scores.some((item) => !Number.isInteger(item.score) || !Number.isInteger(item.maxScore) || item.maxScore <= 0 || item.score < 0 || item.score > item.maxScore)) {
    throw new Error("Each score must be a whole number between zero and its positive maximum.");
  }
  const percentage = Math.round((totalScore / maxScore) * 100);
  const grade = percentage >= 90 ? "A" : percentage >= 80 ? "B" : percentage >= 70 ? "C" : percentage >= 60 ? "D" : "F";
  return { totalScore, maxScore, percentage, grade };
}
