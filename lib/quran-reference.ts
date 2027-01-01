const SURAH_AYAH_COUNTS = [
  7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,
  112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,
  54,53,89,59,37,35,38,29,18,45,60,49,78,96,29,22,24,13,14,11,
  11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,
  36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6,
];

const SURAH_NAMES = [
  "al fatihah","al baqarah","ali imran","an nisa","al maidah","al anam","al araf","al anfal","at tawbah","yunus",
  "hud","yusuf","ar rad","ibrahim","al hijr","an nahl","al isra","al kahf","maryam","ta ha",
  "al anbiya","al hajj","al muminun","an nur","al furqan","ash shuara","an naml","al qasas","al ankabut","ar rum",
  "luqman","as sajdah","al ahzab","saba","fatir","ya sin","as saffat","sad","az zumar","ghafir",
  "fussilat","ash shura","az zukhruf","ad dukhan","al jathiyah","al ahqaf","muhammad","al fath","al hujurat","qaf",
  "adh dhariyat","at tur","an najm","al qamar","ar rahman","al waqiah","al hadid","al mujadilah","al hashr","al mumtahanah",
  "as saff","al jumuah","al munafiqun","at taghabun","at talaq","at tahrim","al mulk","al qalam","al haqqah","al maarij",
  "nuh","al jinn","al muzzammil","al muddaththir","al qiyamah","al insan","al mursalat","an naba","an naziat","abasa",
  "at takwir","al infitar","al mutaffifin","al inshiqaq","al buruj","at tariq","al ala","al ghashiyah","al fajr","al balad",
  "ash shams","al layl","ad duha","ash sharh","at tin","al alaq","al qadr","al bayyinah","az zalzalah","al adiyat",
  "al qariah","at takathur","al asr","al humazah","al fil","quraysh","al maun","al kawthar","al kafirun","an nasr",
  "al masad","al ikhlas","al falaq","an nas"
];

function normaliseSurah(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/^(surah|sura)\s+/, "").replace(/[^a-z0-9]+/g, " ").trim();
}

export function resolveSurahNumber(value: string): number | null {
  const raw = value.trim();
  if (/^\d{1,3}$/.test(raw)) {
    const number = Number(raw);
    return number >= 1 && number <= 114 ? number : null;
  }
  const normalised = normaliseSurah(raw);
  const index = SURAH_NAMES.indexOf(normalised);
  return index >= 0 ? index + 1 : null;
}

export function parseAyahRange(value: string): { start: number; end: number } | null {
  const match = value.trim().match(/^(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$/);
  if (!match) return null;
  const start = Number(match[1]);
  const end = Number(match[2] || match[1]);
  if (start < 1 || end < start) return null;
  return { start, end };
}

export function isValidQuranPassage(surah: string, start: number, end: number): boolean {
  const number = resolveSurahNumber(surah);
  if (!number || !Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) return false;
  return end <= SURAH_AYAH_COUNTS[number - 1];
}

export function isValidQuranAyahRange(surah: string, range: string): boolean {
  const parsed = parseAyahRange(range);
  return !!parsed && isValidQuranPassage(surah, parsed.start, parsed.end);
}


// Standard Madinah Mushaf Juz boundaries, expressed as the first ayah of each Juz.
const JUZ_STARTS: Array<[number, number]> = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

export type ApprovedPassage = { surah: string; ayahRange: string };
export type JuzProgress = { juzNumber: number; completedVerses: number; totalVerses: number; percent: number };

function globalAyahIndex(surahNumber: number, ayah: number): number {
  let index = 0;
  for (let i = 0; i < surahNumber - 1; i++) index += SURAH_AYAH_COUNTS[i];
  return index + ayah - 1;
}

/** Calculates unique approved-ayah coverage for all 30 Juz; overlapping submissions count once. */
export function calculateJuzProgress(passages: ApprovedPassage[]): JuzProgress[] {
  const starts = JUZ_STARTS.map(([surah, ayah]) => globalAyahIndex(surah, ayah));
  const totalQuranVerses = SURAH_AYAH_COUNTS.reduce((sum, count) => sum + count, 0);
  const ranges: Array<[number, number]> = [];

  for (const passage of passages) {
    const surahNumber = resolveSurahNumber(passage.surah);
    const parsed = parseAyahRange(passage.ayahRange);
    if (!surahNumber || !parsed || !isValidQuranPassage(passage.surah, parsed.start, parsed.end)) continue;
    ranges.push([
      globalAyahIndex(surahNumber, parsed.start),
      globalAyahIndex(surahNumber, parsed.end),
    ]);
  }

  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1] + 1) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }

  return starts.map((start, index) => {
    const end = index === 29 ? totalQuranVerses - 1 : starts[index + 1] - 1;
    const totalVerses = end - start + 1;
    const completedVerses = merged.reduce((sum, [rangeStart, rangeEnd]) => {
      return sum + Math.max(0, Math.min(end, rangeEnd) - Math.max(start, rangeStart) + 1);
    }, 0);
    return { juzNumber: index + 1, completedVerses, totalVerses, percent: Math.round((completedVerses / totalVerses) * 100) };
  });
}
