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
