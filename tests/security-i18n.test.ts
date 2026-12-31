import { pointsAfterScopedReset, sumPointEventsByUser } from "../lib/point-ledger";
import { strict as assert } from "node:assert";
import { checkRateLimit, clientIp, isRateLimited, resetRateLimit } from "../lib/rate-limit";
import { generateCertificateNo } from "../lib/certificate-number";
import { getDictionary } from "../lib/i18n";
import { calculateDisciplineDeduction, isEligibleForDiscipline } from "../lib/lesson-discipline-rules";
import { calculateJuzProgress, isValidQuranAyahRange, isValidQuranPassage, resolveSurahNumber } from "../lib/quran-reference";

const rateLimitKey = "security-test-" + Date.now();
const first = checkRateLimit(rateLimitKey, { limit: 2, windowMs: 60_000 });
const second = checkRateLimit(rateLimitKey, { limit: 2, windowMs: 60_000 });
const third = checkRateLimit(rateLimitKey, { limit: 2, windowMs: 60_000 });

assert.equal(first.allowed, true);
assert.equal(first.remaining, 1);
assert.equal(second.allowed, true);
assert.equal(second.remaining, 0);
assert.equal(third.allowed, false);
assert.equal(isRateLimited(rateLimitKey, 2), true);
resetRateLimit(rateLimitKey);
assert.equal(isRateLimited(rateLimitKey, 2), false);

const requestWithRealIp = new Request("https://example.test", {
  headers: { "x-real-ip": "203.0.113.10", "x-forwarded-for": "198.51.100.2, 203.0.113.11" },
});
assert.equal(clientIp(requestWithRealIp), "203.0.113.10");

const requestWithForwardedIp = new Request("https://example.test", {
  headers: { "x-forwarded-for": "198.51.100.2, 203.0.113.11" },
});
assert.equal(clientIp(requestWithForwardedIp), "203.0.113.11");

const certificateNumbers = new Set(
  Array.from({ length: 100 }, () => generateCertificateNo("AIM-CERT"))
);
assert.equal(certificateNumbers.size, 100);
for (const number of certificateNumbers) {
  assert.match(number, /^AIM-CERT-\d{4}-[A-F0-9]{32}$/);
}

assert.equal(getDictionary("ha")["Active Students"], "Ɗalibai Masu Aiki");
assert.equal(getDictionary("ar")["Our Mission"], "رسالتنا");
assert.equal(getDictionary("en")["Active Students"] ?? "Active Students", "Active Students");

console.log("Security and i18n smoke tests passed.");


assert.equal(resolveSurahNumber("Al-Baqarah"), 2);
assert.equal(resolveSurahNumber("Surah An-Nas"), 114);
assert.equal(resolveSurahNumber("115"), null);
assert.equal(isValidQuranPassage("Al-Baqarah", 1, 286), true);
assert.equal(isValidQuranPassage("Al-Baqarah", 287, 287), false);
assert.equal(isValidQuranPassage("Al-Fatihah", 1, 7), true);
assert.equal(isValidQuranAyahRange("Al-Fatihah", "1–7"), true);
assert.equal(isValidQuranAyahRange("Al-Fatihah", "7-8"), false);
assert.equal(isValidQuranAyahRange("Al-Baqarah", "1-10"), true);
assert.equal(isValidQuranAyahRange("Al-Baqarah", "10-1"), false);


// Juz progress is derived from approved passages by the dashboard query.
// These tests cover empty progress, overlapping submissions, and a Juz boundary.
const emptyJuzProgress = calculateJuzProgress([]);
assert.equal(emptyJuzProgress.length, 30);
assert.equal(emptyJuzProgress.every((juz) => juz.completedVerses === 0 && juz.percent === 0), true);
assert.equal(emptyJuzProgress[0].totalVerses, 148);
assert.equal(emptyJuzProgress[1].totalVerses, 111);

const boundaryProgress = calculateJuzProgress([
  { surah: "Al-Baqarah", ayahRange: "140-142" },
]);
assert.equal(boundaryProgress[0].completedVerses, 2); // 2:140-141 are in Juz 1.
assert.equal(boundaryProgress[1].completedVerses, 1); // 2:142 begins Juz 2.

const overlappingProgress = calculateJuzProgress([
  { surah: "Al-Baqarah", ayahRange: "140-142" },
  { surah: "2", ayahRange: "141-142" },
]);
assert.equal(overlappingProgress[0].completedVerses, 2);
assert.equal(overlappingProgress[1].completedVerses, 1);

import { calculateTajweedResult, TAJWEED_CATEGORIES } from "../lib/tajweed-assessment";
assert.equal(TAJWEED_CATEGORIES.length, 6);
assert.deepEqual(calculateTajweedResult(TAJWEED_CATEGORIES.map(() => ({ score: 9, maxScore: 10 }))), {
  totalScore: 54, maxScore: 60, percentage: 90, grade: "A",
});
assert.equal(calculateTajweedResult(TAJWEED_CATEGORIES.map(() => ({ score: 8, maxScore: 10 }))).grade, "B");
assert.throws(() => calculateTajweedResult([{ score: 11, maxScore: 10 }, ...TAJWEED_CATEGORIES.slice(1).map(() => ({ score: 5, maxScore: 10 }))]));
assert.throws(() => calculateTajweedResult([{ score: 1, maxScore: 0 }, ...TAJWEED_CATEGORIES.slice(1).map(() => ({ score: 5, maxScore: 10 }))]));
assert.throws(() => calculateTajweedResult([{ score: 1, maxScore: 10 }]));

const publication = new Date("2026-01-01T00:00:00.000Z");
const deadline = new Date("2026-01-08T00:00:00.000Z");
assert.equal(isEligibleForDiscipline(publication, new Date("2026-01-07T23:59:59.000Z"), deadline), false);
assert.equal(isEligibleForDiscipline(publication, deadline, deadline), false); // opening exactly at the deadline is on time
assert.equal(isEligibleForDiscipline(publication, null, deadline), true);
assert.equal(isEligibleForDiscipline(publication, new Date("2026-01-08T00:00:01.000Z"), deadline), true);

const signedResetTotals = sumPointEventsByUser([
  { userId: "student-a", amount: 40 },
  { userId: "student-a", amount: -15 },
  { userId: "student-b", amount: -8 },
]);
if (signedResetTotals.get("student-a") !== 25) throw new Error("Signed point events must net discipline deductions against awards.");
if (pointsAfterScopedReset(70, signedResetTotals.get("student-a")!) !== 45) throw new Error("Scoped reset must remove net earned points and restore deducted points.");
if (pointsAfterScopedReset(3, 10) !== 0) throw new Error("Scoped reset must not make point balances negative.");
if (pointsAfterScopedReset(25, -15) !== 40) throw new Error("Resetting a penalty-only scope must restore the deducted points.");

assert.equal(calculateDisciplineDeduction(100, 25), 25);
assert.equal(calculateDisciplineDeduction(7, 25), 7);
assert.equal(calculateDisciplineDeduction(0, 25), 0);
assert.equal(calculateDisciplineDeduction(-8, 25), 0);
assert.equal(calculateDisciplineDeduction(10, -2), 0);
