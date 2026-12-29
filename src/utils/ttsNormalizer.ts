// Pure client-side text normalizer for Piper TTS (numbers, ordinals, currency,
// dates, times, abbreviations, Roman numerals, and em-dash pause handling).

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

const ORDINAL_EXCEPTIONS: Record<string, string> = {
  one: 'first',
  two: 'second',
  three: 'third',
  five: 'fifth',
  eight: 'eighth',
  nine: 'ninth',
  twelve: 'twelfth',
};

const ABBREVIATIONS: ReadonlyArray<[RegExp, string]> = [
  [/\bMr\./g, 'Mister'],
  [/\bMrs\./g, 'Missus'],
  [/\bMs\./g, 'Miz'],
  [/\bMx\./g, 'Mix'],
  [/\bDr\./g, 'Doctor'],
  [/\bProf\./g, 'Professor'],
  [/\bSt\.(?=\s+[A-Z])/g, 'Saint'],
  [/\bCapt\./g, 'Captain'],
  [/\bCol\./g, 'Colonel'],
  [/\bLt\./g, 'Lieutenant'],
  [/\bSgt\./g, 'Sergeant'],
  [/\bGen\./g, 'General'],
  [/\bCmdr\./g, 'Commander'],
  [/\bRev\./g, 'Reverend'],
  [/\bHon\./g, 'Honorable'],
  [/\bJr\./g, 'Junior'],
  [/\bSr\./g, 'Senior'],
  [/\bvs\./gi, 'versus'],
  [/\betc\./gi, 'et cetera'],
  [/\be\.g\./gi, 'for example'],
  [/\bi\.e\./gi, 'that is'],
  [/\bCh\.\s*(\d+)/gi, 'Chapter $1'],
  [/\bVol\.\s*(\d+)/gi, 'Volume $1'],
  [/\bNo\.\s*(\d+)/gi, 'Number $1'],
  [/\bpp\.\s*(\d+)/gi, 'pages $1'],
  [/\bp\.\s*(\d+)/gi, 'page $1'],
  [/\bft\./gi, 'feet'],
  [/\bin\.(?=\s|$|[,.!?])/gi, 'inches'],
  [/\blbs?\./gi, 'pounds'],
  [/\bapprox\./gi, 'approximately'],
  [/\bdept\./gi, 'department'],
  [/\bapprox\b/gi, 'approximately'],
  [/\bJan\./g, 'January'],
  [/\bFeb\./g, 'February'],
  [/\bMar\./g, 'March'],
  [/\bApr\./g, 'April'],
  [/\bAug\./g, 'August'],
  [/\bSept?\./g, 'September'],
  [/\bOct\./g, 'October'],
  [/\bNov\./g, 'November'],
  [/\bDec\./g, 'December'],
];

function intToWords(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  if (n < 0) return `minus ${intToWords(-n)}`;
  if (n < 20) return ONES[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const r = n % 10;
    return r === 0 ? TENS[t] : `${TENS[t]} ${ONES[r]}`;
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return r === 0 ? `${ONES[h]} hundred` : `${ONES[h]} hundred ${intToWords(r)}`;
  }
  if (n < 1_000_000) {
    const th = Math.floor(n / 1000);
    const r = n % 1000;
    return r === 0 ? `${intToWords(th)} thousand` : `${intToWords(th)} thousand ${intToWords(r)}`;
  }
  if (n < 1_000_000_000) {
    const m = Math.floor(n / 1_000_000);
    const r = n % 1_000_000;
    return r === 0 ? `${intToWords(m)} million` : `${intToWords(m)} million ${intToWords(r)}`;
  }
  if (n < 1_000_000_000_000) {
    const b = Math.floor(n / 1_000_000_000);
    const r = n % 1_000_000_000;
    return r === 0 ? `${intToWords(b)} billion` : `${intToWords(b)} billion ${intToWords(r)}`;
  }
  return String(n);
}

function toOrdinalWords(n: number): string {
  const words = intToWords(n);
  const parts = words.split(' ');
  const last = parts[parts.length - 1];
  if (ORDINAL_EXCEPTIONS[last]) {
    parts[parts.length - 1] = ORDINAL_EXCEPTIONS[last];
  } else if (last.endsWith('y')) {
    parts[parts.length - 1] = `${last.slice(0, -1)}ieth`;
  } else {
    parts[parts.length - 1] = `${last}th`;
  }
  return parts.join(' ');
}

function yearToWords(year: number): string {
  if (year >= 2000 && year <= 2009) {
    return year === 2000 ? 'two thousand' : `two thousand ${intToWords(year - 2000)}`;
  }
  if (year >= 1100 && year <= 2099) {
    const hi = Math.floor(year / 100);
    const lo = year % 100;
    if (lo === 0) return `${intToWords(hi)} hundred`;
    if (lo < 10) return `${intToWords(hi)} oh ${intToWords(lo)}`;
    return `${intToWords(hi)} ${intToWords(lo)}`;
  }
  return intToWords(year);
}

function romanToInt(roman: string): number | null {
  const map: Record<string, number> = {I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000};
  const s = roman.toUpperCase();
  if (!/^[IVXLCDM]+$/.test(s)) return null;
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const cur = map[s[i]];
    const next = map[s[i + 1]] ?? 0;
    total += cur < next ? -cur : cur;
  }
  return total > 0 && total <= 3999 ? total : null;
}

export function normalizeTextForTts(raw: string): string {
  let s = raw
    // Normalize curly quotes & weird whitespace
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    // Symbols
    .replace(/&/g, ' and ')
    .replace(/(\d+(?:\.\d+)?)%/g, '$1 percent');

  // Expand abbreviations
  for (const [re, replacement] of ABBREVIATIONS) {
    s = s.replace(re, replacement);
  }

  // Roman numerals after Chapter / Part / Act / Book / Volume
  s = s.replace(/\b(Chapter|Part|Act|Book|Volume|Scene)\s+([IVXLC]+)\b/g, (full, word, num) => {
    const n = romanToInt(num);
    return n !== null ? `${word} ${intToWords(n)}` : full;
  });

  // Times like 3:30 pm / 12:05 AM
  s = s.replace(/\b(\d{1,2}):(\d{2})\s*([ap]\.?m\.?)?\b/gi, (full, hhStr, mmStr, ampm) => {
    const hh = Number(hhStr);
    const mm = Number(mmStr);
    if (hh > 23 || mm > 59) return full;
    const hWord = intToWords(hh);
    const mWord = mm === 0 ? (ampm ? '' : "o'clock") : mm < 10 ? `oh ${intToWords(mm)}` : intToWords(mm);
    const suffix = ampm ? (ampm.toLowerCase().startsWith('a') ? ' A M' : ' P M') : '';
    return `${hWord}${mWord ? ` ${mWord}` : ''}${suffix}`;
  });

  // Currency like $45.50 or $1,200
  s = s.replace(/\$(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d{1,2}))?\b/g, (_, dollarsStr, centsStr) => {
    const dollars = Number(String(dollarsStr).replace(/,/g, ''));
    const dWord = `${intToWords(dollars)} ${dollars === 1 ? 'dollar' : 'dollars'}`;
    if (!centsStr) return dWord;
    const cents = Number(centsStr.padEnd(2, '0'));
    if (cents === 0) return dWord;
    return `${dWord} and ${intToWords(cents)} ${cents === 1 ? 'cent' : 'cents'}`;
  });

  // Ordinals like 1st, 2nd, 3rd, 21st
  s = s.replace(/\b(\d+)(?:st|nd|rd|th)\b/gi, (_, numStr) => {
    const n = Number(numStr);
    return Number.isSafeInteger(n) && n >= 0 && n < 10000 ? toOrdinalWords(n) : numStr;
  });

  // Years (e.g., 1984, 2026) when standing alone
  s = s.replace(/\b(1[1-9]\d{2}|20\d{2})\b/g, (_, yStr) => yearToWords(Number(yStr)));

  // Decimals like 3.14
  s = s.replace(/\b(\d+)\.(\d+)\b/g, (_, aStr, bStr) => {
    const aWord = intToWords(Number(aStr));
    const bWord = String(bStr)
      .split('')
      .map((d) => ONES[Number(d)] ?? d)
      .join(' ');
    return `${aWord} point ${bWord}`;
  });

  // Integers with commas or plain integers
  s = s.replace(/\b(\d{1,3}(?:,\d{3})+|\d+)\b/g, (rawNum) => {
    const n = Number(rawNum.replace(/,/g, ''));
    return Number.isSafeInteger(n) && n < 1_000_000_000_000 ? intToWords(n) : rawNum;
  });

  // Clean up duplicate spaces
  s = s.replace(/\s{2,}/g, ' ').trim();
  return s;
}

export interface PronunciationRule {
  term: string;
  spoken: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Replaces world dictionary terms with their phonetic respellings before Piper speaks them.
 * Matches longest terms first on Unicode word boundaries so multi-word titles win cleanly
 * and short words never corrupt unrelated English text.
 */
export function applyPronunciationGuide(
  text: string,
  rules?: PronunciationRule[]
): string {
  if (!rules || rules.length === 0) return text;
  const sorted = [...rules]
    .filter((r) => r.term.trim().length > 0 && r.spoken.trim().length > 0)
    .sort((a, b) => b.term.length - a.term.length);
  if (sorted.length === 0) return text;

  const lookup = new Map<string, string>();
  const patternParts: string[] = [];
  for (const r of sorted) {
    const key = r.term.toLowerCase();
    if (lookup.has(key)) continue;
    lookup.set(key, r.spoken.trim());
    patternParts.push(escapeRegExp(r.term.trim()));
  }
  if (patternParts.length === 0) return text;

  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${patternParts.join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  return text.replace(re, (match) => lookup.get(match.toLowerCase()) ?? match);
}

/**
 * Splits text at em dashes (—), en dashes used as breaks ( – ), and double hyphens (--)
 * so the Piper worker can insert a genuine silent PCM pause between clauses.
 * Piper's espeak-ng phonemizer otherwise rushes straight past em dashes.
 */
export function splitAtEmDashPauses(text: string): string[] {
  const parts = text
    .split(/\s*(?:[—]{1,}|--+|(?<=\s)[–](?=\s))\s*/g)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && /[a-zA-Z0-9]/.test(p));
  return parts.length > 0 ? parts : [text.trim()];
}
