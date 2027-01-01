import {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  EyeOff,
  FileText,
  Gauge,
  Info,
  Search,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterProfile,
  MindMap,
  StoryMap,
  Timeline,
  WorldCalendar,
  WorldEntry,
} from '../types.ts';
import {runContinuityChecks} from '../utils/continuity.ts';
import {stripHtml, type FlatNoteRef} from '../utils/storage.ts';

const IGNORED_CONTINUITY_KEY = 'author_hub_ignored_continuity_v1';

function readIgnoredContinuity(projectId: string): string[] {
  try {
    const raw = localStorage.getItem(IGNORED_CONTINUITY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, string[]>;
    return Array.isArray(parsed[projectId]) ? parsed[projectId] : [];
  } catch {
    return [];
  }
}

function writeIgnoredContinuity(projectId: string, ids: string[]): void {
  try {
    const raw = localStorage.getItem(IGNORED_CONTINUITY_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    parsed[projectId] = ids;
    localStorage.setItem(IGNORED_CONTINUITY_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota errors
  }
}

interface DiagnosticsModalProps {
  open: boolean;
  projectId?: string;
  notes: FlatNoteRef[];
  activeFileId: string | null;
  characters?: CharacterProfile[];
  timelines?: Timeline[];
  maps?: StoryMap[];
  worldEntries?: WorldEntry[];
  calendars?: WorldCalendar[];
  mindMaps?: MindMap[];
  onOpenNote: (fileId: string) => void;
  onOpenCharacter?: (charId: string) => void;
  onOpenTimeline?: (timelineId: string) => void;
  onOpenMap?: (mapId: string) => void;
  onOpenWorldEntry?: (entryId: string) => void;
  onOpenMindMap?: (mindMapId: string) => void;
  onOpenCalendar?: (calendarId: string) => void;
  onFindWordInEditor: (word: string, noteId: string | null) => void;
  onClose: () => void;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'was', 'were', 'are', 'but', 'not', 'you', 'all', 'can',
  'her', 'him', 'his', 'she', 'they', 'them', 'their', 'this', 'from', 'have', 'has', 'had',
  'one', 'our', 'out', 'day', 'get', 'who', 'did', 'its', 'may', 'new', 'now', 'old', 'see',
  'two', 'way', 'would', 'could', 'should', 'into', 'than', 'then', 'there', 'when', 'where',
  'which', 'while', 'about', 'after', 'again', 'back', 'been', 'before', 'down', 'even',
  'here', 'just', 'like', 'look', 'more', 'most', 'much', 'must', 'only', 'over', 'said',
  'some', 'still', 'such', 'take', 'time', 'very', 'well', 'went', 'what', 'will', 'your',
  'also', 'around', 'away', 'because', 'between', 'both', 'come', 'came', 'does', 'each',
  'every', 'eyes', 'felt', 'first', 'good', 'hand', 'head', 'how', 'know', 'knew', 'last',
  'left', 'life', 'little', 'long', 'made', 'make', 'many', 'mind', 'never', 'next', 'night',
  'nothing', 'once', 'other', 'own', 'right', 'room', 'same', 'side', 'something', 'think',
  'thought', 'through', 'under', 'until', 'upon', 'want', 'wanted', 'without', 'word',
]);

// Words ending in "-ly" that are typically nouns, verbs, adjectives, or common function words (not manner adverbs)
const NON_ADVERB_LY = new Set([
  'only', 'early', 'family', 'friendly', 'daily', 'weekly', 'monthly', 'yearly', 'hourly',
  'likely', 'unlikely', 'lovely', 'lonely', 'lively', 'holy', 'ugly', 'silly', 'jolly',
  'belly', 'bully', 'ally', 'rally', 'reply', 'apply', 'supply', 'rely', 'imply', 'comply',
  'multiply', 'fly', 'sky', 'sly', 'ply', 'curly', 'oily', 'chilly', 'hilly', 'holy', 'lily',
  'jelly', 'folly', 'dolly', 'holly', 'molly', 'polly', 'sally', 'tally', 'valley', 'alley',
  'assembly', 'butterfly', 'dragonfly', 'firefly', 'elderly', 'ghastly', 'ghostly', 'godly',
  'heavenly', 'homely', 'kingly', 'queenly', 'lordly', 'manly', 'womanly', 'brotherly',
  'sisterly', 'fatherly', 'motherly', 'deadly', 'costly', 'beastly', 'bodily', 'burly',
  'comely', 'cowardly', 'dastardly', 'easterly', 'westerly', 'northerly', 'southerly',
  'gingerly', 'gravelly', 'grizzly', 'kindly', 'leisurely', 'lowly', 'measly', 'melancholy',
  'miserly', 'monopoly', 'neighborly', 'orderly', 'disorderly', 'pearly', 'prickly',
  'quarterly', 'saintly', 'scholarly', 'shapely', 'sickly', 'slovenly', 'smelly', 'sparkly',
  'stately', 'surly', 'timely', 'untimely', 'woolly', 'wrinkly', 'july', 'italy', 'sicily',
  'emily', 'kelly', 'billy', 'charlie', 'anomaly', 'homily', 'panoply', 'truly', 'duly',
]);

function isLikelyAdverb(lowWord: string): boolean {
  if (lowWord.length < 4 || !lowWord.endsWith('ly')) return false;
  if (NON_ADVERB_LY.has(lowWord)) return false;
  // Filter obvious plural/possessive or hyphenated artifacts
  if (/[^a-z]/.test(lowWord)) return false;
  return true;
}

// Exact syllable counts for high-frequency English words & common rule-breakers
const SYLLABLE_EXCEPTIONS: Record<string, number> = {
  // 1 syllable
  are: 1, asked: 1, breathed: 1, breached: 1, braced: 1, bruised: 1, built: 1,
  called: 1, caused: 1, changed: 1, chased: 1, choice: 1, chose: 1, closed: 1,
  clothes: 1, come: 1, course: 1, curved: 1, danced: 1, died: 1, done: 1,
  dressed: 1, dried: 1, dropped: 1, earth: 1, eye: 1, eyes: 1, faced: 1,
  filled: 1, forced: 1, fried: 1, give: 1, gone: 1, guessed: 1, guide: 1,
  have: 1, heard: 1, heart: 1, helped: 1, here: 1, house: 1, killed: 1,
  laughed: 1, leave: 1, lied: 1, liked: 1, live: 1, lived: 1, looked: 1,
  love: 1, loved: 1, missed: 1, mouse: 1, move: 1, moved: 1, nice: 1,
  noise: 1, none: 1, nurse: 1, once: 1, one: 1, passed: 1, pause: 1,
  pearl: 1, placed: 1, played: 1, pulled: 1, pushed: 1, queue: 1, raced: 1,
  raised: 1, reached: 1, rolled: 1, rushed: 1, saved: 1, scared: 1, school: 1,
  seemed: 1, smiled: 1, some: 1, source: 1, spied: 1, stayed: 1, stopped: 1,
  straight: 1, strange: 1, strength: 1, style: 1, suite: 1, talked: 1,
  taught: 1, their: 1, there: 1, they: 1, though: 1, thought: 1, through: 1,
  tied: 1, tongue: 1, touched: 1, tried: 1, used: 1, vague: 1, voice: 1,
  walked: 1, washed: 1, watched: 1, were: 1, where: 1, while: 1, whole: 1,
  wished: 1, worked: 1, world: 1, young: 1, you: 1, your: 1,

  // 2 syllables
  acne: 2, agile: 2, aisle: 2, alien: 3, answer: 2, apple: 2, apron: 2,
  average: 2, away: 2, become: 2, being: 2, biome: 2, bottle: 2, breathe: 1,
  business: 2, candle: 2, castle: 2, chaos: 2, client: 2, college: 2,
  create: 2, cruel: 2, devil: 2, diet: 2, dozen: 2, dual: 2, duet: 2,
  eager: 2, either: 2, evening: 2, every: 2, evil: 2, female: 2, fluid: 2,
  forest: 2, fuel: 2, genre: 2, giant: 2, greater: 2, harbor: 2, heaven: 2,
  hello: 2, hero: 2, honey: 2, hour: 1, fire: 1, iron: 2, island: 2,
  jagged: 2, journal: 2, knowledge: 2, language: 2, lesson: 2, level: 2,
  lion: 2, little: 2, magic: 2, maybe: 2, mayor: 2, measure: 2, metal: 2,
  middle: 2, mirror: 2, model: 2, moment: 2, money: 2, mother: 2, mountain: 2,
  naive: 2, naked: 2, narrow: 2, nature: 2, neither: 2, neutral: 2, noble: 2,
  noticed: 2, ocean: 2, often: 2, orange: 2, other: 2, palace: 2, paper: 2,
  people: 2, person: 2, planet: 2, poem: 2, poet: 2, poison: 2, power: 2,
  prism: 2, promise: 2, purple: 2, puzzle: 2, quiet: 2, rather: 2, ready: 2,
  real: 1, reason: 2, rhythm: 2, riot: 2, river: 2, ruin: 2, sacred: 2,
  sample: 2, science: 2, second: 2, secret: 2, seven: 2, shadow: 2, silence: 2,
  simple: 2, single: 2, sister: 2, spasm: 2, spirit: 2, stable: 2, subtle: 2,
  sudden: 2, supper: 2, table: 2, temple: 2, title: 2, tower: 2, travel: 2,
  treasure: 2, trial: 2, trouble: 2, truly: 2, tunnel: 2, uncle: 2, valley: 2,
  vessel: 2, village: 2, weapon: 2, weather: 2, wicked: 2, widow: 2, window: 2,
  winter: 2, wisdom: 2, woman: 2, women: 2, wonder: 2, writer: 2, yellow: 2,
  cafe: 2, niche: 1, cache: 1, chasm: 2, choir: 1, flour: 1, sour: 1,
  tired: 1, wire: 1, hired: 1, fired: 1, desired: 2, inspired: 2, tiredly: 2,
  wednesday: 2, chocolate: 2, several: 2, different: 2, camera: 2,

  // 3 syllables
  adobe: 3, adventure: 3, already: 3, animal: 3, another: 3, anyone: 3,
  area: 3, audience: 3, banana: 3, beautiful: 3, burial: 3, calendar: 3,
  character: 3, citadel: 3, comfortable: 3, company: 3, curious: 3, dangerous: 3,
  dialogue: 3, diary: 3, element: 3, emerald: 3, enemy: 3,
  energy: 3, enormous: 3, envious: 3, epitome: 4, everyone: 3, family: 3,
  favorite: 3, following: 3, furious: 3, general: 3, glorious: 3, guardian: 3,
  history: 3, horizon: 3, idea: 3, important: 3, interesting: 3, ivory: 3,
  library: 3, memory: 3, miracle: 3, mystery: 3, natural: 3, obvious: 3,
  oracle: 3, ordinary: 4, paragraph: 3, period: 3, piano: 3, possible: 3,
  previous: 3, radio: 3, recipe: 3, remember: 3, sanctuary: 4, serious: 3,
  simile: 3, society: 4, suddenly: 3, temperature: 3, terrible: 3, tomorrow: 3,
  together: 3, tragedy: 3, triangle: 3, uniform: 3, universe: 3, unusual: 4,
  various: 3, vegetable: 3, victory: 3, violent: 3, warrior: 3,

  // 4+ syllables
  apostrophe: 4, catastrophe: 4, ceremony: 4, dictionary: 4, discovery: 4,
  environment: 4, experience: 4, extraordinary: 5, geography: 4, hyperbole: 4,
  imagination: 5, immediately: 5, impossible: 4, incredible: 4, individual: 5,
  information: 4, opportunity: 5, personality: 5, philosophy: 4, photography: 4,
  possibility: 5, reality: 4, relationship: 4, university: 5,
  variety: 4,
};

function countSingleWordSyllables(raw: string): number {
  const clean = raw.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 0;
  if (clean.length <= 2) return 1;

  const exact = SYLLABLE_EXCEPTIONS[clean];
  if (exact !== undefined) return exact;

  // Strip common possessive / trailing sibilant before checking rules
  let w = clean;

  // Handle silent/voiced -ed endings accurately
  let extra = 0;
  if (w.endsWith('ed') && w.length > 3) {
    const stem = w.slice(0, -2);
    // Pronounced "-ed" after t or d (e.g. wanted, needed, faded, started)
    if (/[td]$/.test(stem)) {
      extra += 1;
    }
    // Check base exception when removing ed (e.g. "hated", "breathed")
    w = stem;
  } else if (w.endsWith('es') && w.length > 3) {
    const stem = w.slice(0, -2);
    // Pronounced "-es" after sibilants (boxes, wishes, bridges, watches, judges, pieces)
    if (/(s|x|z|ch|sh|ge|ce)$/.test(stem)) {
      extra += 1;
    } else if (/[^aeiouy]le$/.test(stem + 'e')) {
      // tables, candles, bottles -> keep syllabic -le
      extra += 1;
    }
    w = stem;
  } else if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') && w.length > 3) {
    w = w.slice(0, -1);
  }

  // Handle silent final 'e' (unless syllabic consonant+le like "table", "bottle")
  if (w.endsWith('e') && w.length > 2) {
    if (/[^aeiouy]le$/.test(w)) {
      // syllabic -le counts as a syllable
      extra += 1;
      w = w.slice(0, -2);
    } else if (!/(ee|oe|ye|ae|ue)$/.test(w)) {
      w = w.slice(0, -1);
    }
  }

  // Handle -ism (e.g., heroism, prism, baptism -> always +1 syllable)
  if (w.endsWith('ism') && w.length > 3) {
    extra += 1;
    w = w.slice(0, -3);
  }

  // Count vowel groups (a, e, i, o, u, y)
  const vowelGroups = w.match(/[aeiouy]+/g);
  let count = vowelGroups ? vowelGroups.length : 0;

  // Adjust for vowel hiatus that splits into 2 syllables (e.g. "ia", "io", "iu", "eo", "ua", "uo")
  // Exclude single-syllable suffixes like -tion, -sion, -cian, -tious, -cious, -cial, -tial
  const hiatusMatches = w.match(/(?:ia|io|iu|eo|ua|uo)/g);
  if (hiatusMatches) {
    count += hiatusMatches.length;
  }
  const singleSuffixDiphthongs = w.match(/(?:[tsc]ia|[tsc]io|cious|tious|cial|tial|gious|gu[aeiou]|qu[aeiou])/g);
  if (singleSuffixDiphthongs) {
    count -= singleSuffixDiphthongs.length;
  }

  // Re-add trailing syllabic -y when preceded by a consonant if missed, or subtract silent leading y
  if (w.startsWith('y') && w.length > 1 && /[aeiou]/.test(w[1])) {
    // Leading 'y' before a vowel is a consonant (e.g. "yellow", "yard") — already matched if grouped
    if (vowelGroups && vowelGroups[0] === 'y') count -= 1;
  }

  return Math.max(1, count + extra);
}

function countSyllables(word: string): number {
  if (!word) return 0;
  // Split hyphenated words (e.g., "well-known" = 2, "mother-in-law" = 4)
  if (word.includes('-')) {
    return word
      .split('-')
      .filter(Boolean)
      .reduce((sum, part) => sum + countSyllables(part), 0);
  }
  // Handle common contractions cleanly (e.g., "didn't" = 2, "couldn't" = 2, "don't" = 1)
  const low = word.toLowerCase().replace(/’/g, "'");
  if (low.includes("'")) {
    if (/(?:n't)$/.test(low)) {
      const base = low.slice(0, -3);
      if (base === 'do' || base === 'ca' || base === 'wo' || base === 'sha' || base === 'ai') return 1;
      return countSingleWordSyllables(base) + 1;
    }
    const stripped = low.replace(/'(?:s|d|m|t|re|ve|ll)$/g, '');
    return countSingleWordSyllables(stripped);
  }
  return countSingleWordSyllables(low);
}

interface RawCounts {
  totalWords: number;
  totalSentences: number;
  totalSyllables: number;
  shortCount: number;
  medCount: number;
  longCount: number;
  dialogueWords: number;
  adverbCount: number;
  freq: Map<string, number>;
  adverbFreq: Map<string, number>;
}

interface ReadabilityStats {
  totalWords: number;
  totalSentences: number;
  totalSyllables: number;
  wordsPerSentence: number;
  syllablesPerWord: number;
  fleschEase: number | null;
  fleschGrade: number | null;
  readingMin: number;
  shortPct: number;
  medPct: number;
  longPct: number;
  dialogueWords: number;
  narrationWords: number;
  dialoguePct: number;
  narrationPct: number;
  adverbCount: number;
  adverbPct: number;
  overused: Array<[string, number]>;
  topAdverbs: Array<[string, number]>;
}

function collectRawCounts(content: string): RawCounts {
  const plain = stripHtml(content).replace(/\s+/g, ' ').trim();
  if (!plain) {
    return {
      totalWords: 0,
      totalSentences: 0,
      totalSyllables: 0,
      shortCount: 0,
      medCount: 0,
      longCount: 0,
      dialogueWords: 0,
      adverbCount: 0,
      freq: new Map(),
      adverbFreq: new Map(),
    };
  }

  const wordTokens = plain.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? [];
  const totalWords = wordTokens.length;
  const totalSyllables = wordTokens.reduce((acc, w) => acc + countSyllables(w), 0);

  const sentences = plain
    .split(/[.!?]+(?:\s|$)/)
    .map((s) => s.trim())
    .filter((s) => /[A-Za-z0-9]/.test(s));
  const totalSentences = sentences.length;

  let shortCount = 0;
  let medCount = 0;
  let longCount = 0;
  for (const s of sentences) {
    const wc = (s.match(/\S+/g) ?? []).length;
    if (wc <= 10) shortCount += 1;
    else if (wc <= 22) medCount += 1;
    else longCount += 1;
  }

  const quotedMatches = plain.match(/["“][^"”]{1,800}["”]/g) ?? [];
  const dialogueWords = Math.min(
    totalWords,
    quotedMatches.reduce(
      (acc, q) => acc + (q.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? []).length,
      0
    )
  );

  const freq = new Map<string, number>();
  const adverbFreq = new Map<string, number>();
  let adverbCount = 0;
  for (const raw of wordTokens) {
    const low = raw.toLowerCase().replace(/^['’-]+|['’-]+$/g, '');
    if (isLikelyAdverb(low)) {
      adverbCount += 1;
      adverbFreq.set(low, (adverbFreq.get(low) ?? 0) + 1);
    }
    if (low.length < 4 || STOP_WORDS.has(low)) continue;
    freq.set(low, (freq.get(low) ?? 0) + 1);
  }

  return {
    totalWords,
    totalSentences,
    totalSyllables,
    shortCount,
    medCount,
    longCount,
    dialogueWords,
    adverbCount,
    freq,
    adverbFreq,
  };
}

function finalizeStats(counts: RawCounts, minWords = 10): ReadabilityStats {
  const {
    totalWords,
    totalSentences,
    totalSyllables,
    shortCount,
    medCount,
    longCount,
    dialogueWords,
    adverbCount,
    freq,
    adverbFreq,
  } = counts;
  const safeSentences = Math.max(1, totalSentences);
  const safeWords = Math.max(1, totalWords);

  const wordsPerSentence = totalWords > 0 ? totalWords / safeSentences : 0;
  const syllablesPerWord = totalWords > 0 ? totalSyllables / safeWords : 0;

  // Exact formulas:
  // Flesch Reading Ease (0–100+ scale; higher = easier):
  //   206.835 - 1.015 * (totalWords / totalSentences) - 84.6 * (totalSyllables / totalWords)
  // Flesch–Kincaid Grade Level (U.S. school grade):
  //   0.39 * (totalWords / totalSentences) + 11.8 * (totalSyllables / totalWords) - 15.59
  const hasEnough = totalWords >= minWords && totalSentences >= 1;
  const fleschEase = hasEnough
    ? Math.max(0, Number((206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord).toFixed(1)))
    : null;
  const fleschGrade = hasEnough
    ? Math.max(0, Number((0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59).toFixed(1)))
    : null;

  const totalBucketSentences = shortCount + medCount + longCount;
  const overused = Array.from(freq.entries())
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 18);

  const topAdverbs = Array.from(adverbFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14);

  const cappedDialogue = Math.min(totalWords, dialogueWords);
  const narrationWords = Math.max(0, totalWords - cappedDialogue);
  const dialoguePct = totalWords > 0 ? Math.min(100, Math.round((cappedDialogue / totalWords) * 100)) : 0;
  const narrationPct = totalWords > 0 ? Math.max(0, 100 - dialoguePct) : 0;
  const adverbPct = totalWords > 0 ? Number(((adverbCount / totalWords) * 100).toFixed(1)) : 0;

  return {
    totalWords,
    totalSentences,
    totalSyllables,
    wordsPerSentence: Number(wordsPerSentence.toFixed(1)),
    syllablesPerWord: Number(syllablesPerWord.toFixed(2)),
    fleschEase,
    fleschGrade,
    readingMin: totalWords > 0 ? Math.max(1, Math.ceil(totalWords / 238)) : 0,
    shortPct: totalBucketSentences ? Math.round((shortCount / totalBucketSentences) * 100) : 0,
    medPct: totalBucketSentences ? Math.round((medCount / totalBucketSentences) * 100) : 0,
    longPct: totalBucketSentences ? Math.round((longCount / totalBucketSentences) * 100) : 0,
    dialogueWords: cappedDialogue,
    narrationWords,
    dialoguePct,
    narrationPct,
    adverbCount,
    adverbPct,
    overused,
    topAdverbs,
  };
}

function easeBand(score: number | null): {label: string; tone: string} {
  if (score === null) return {label: 'Need 10+ words', tone: 'text-zinc-500'};
  if (score >= 90) return {label: 'Very Easy (5th grade)', tone: 'text-emerald-600 dark:text-emerald-400'};
  if (score >= 80) return {label: 'Easy (6th grade)', tone: 'text-emerald-600 dark:text-emerald-400'};
  if (score >= 70) return {label: 'Fairly Easy (7th grade)', tone: 'text-emerald-600 dark:text-emerald-400'};
  if (score >= 60) return {label: 'Standard (8th–9th grade)', tone: 'text-[#0058B8] dark:text-[#5AC8FA]'};
  if (score >= 50) return {label: 'Fairly Difficult', tone: 'text-amber-600 dark:text-amber-400'};
  if (score >= 30) return {label: 'Difficult / Dense', tone: 'text-orange-600 dark:text-orange-400'};
  return {label: 'Very Difficult', tone: 'text-rose-600 dark:text-rose-400'};
}

function gradeLabel(grade: number | null): string {
  if (grade === null) return 'Need 10+ words';
  if (grade < 1) return 'Below 1st grade';
  if (grade <= 12) return `U.S. grade ~${Math.round(grade)}`;
  if (grade <= 16) return 'College level';
  return 'Graduate level';
}

function adverbBand(pct: number, totalWords: number): {label: string; tone: string} {
  if (totalWords < 20) return {label: 'Need more text', tone: 'text-zinc-500'};
  if (pct <= 1.0) return {label: 'Crisp & tight prose', tone: 'text-emerald-600 dark:text-emerald-400'};
  if (pct <= 2.0) return {label: 'Balanced usage', tone: 'text-[#0058B8] dark:text-[#5AC8FA]'};
  if (pct <= 3.0) return {label: 'Slightly adverb-heavy', tone: 'text-amber-600 dark:text-amber-400'};
  return {label: 'Heavy — consider trimming', tone: 'text-rose-600 dark:text-rose-400'};
}

function dialogueBand(pct: number, totalWords: number): string {
  if (totalWords < 20) return 'Add more prose to gauge balance';
  if (pct === 0) return 'No quoted dialogue detected yet';
  if (pct < 15) return 'Narrative / action heavy';
  if (pct <= 50) return 'Balanced (typical fiction: 20–50%)';
  if (pct <= 70) return 'Dialogue-forward scene';
  return 'Very dialogue heavy';
}

export function DiagnosticsModal({
  open,
  projectId = 'default',
  notes,
  activeFileId,
  characters = [],
  timelines = [],
  maps = [],
  worldEntries = [],
  calendars = [],
  mindMaps = [],
  onOpenNote,
  onOpenCharacter,
  onOpenTimeline,
  onOpenMap,
  onOpenWorldEntry,
  onOpenMindMap,
  onOpenCalendar,
  onFindWordInEditor,
  onClose,
}: DiagnosticsModalProps) {
  const [activeTab, setActiveTab] = useState<'readability' | 'continuity'>('readability');
  const [continuityFilter, setContinuityFilter] = useState<'all' | 'links' | 'dates' | 'story'>('all');
  const [scope, setScope] = useState<'chapter' | 'book'>('chapter');
  const [selectedNoteId, setSelectedNoteId] = useState<string>(activeFileId ?? notes[0]?.id ?? '');
  const [ignoredIds, setIgnoredIds] = useState<string[]>(() => readIgnoredContinuity(projectId));
  const [showIgnored, setShowIgnored] = useState(false);

  // Sync ignored IDs when switching books
  const ignoredSet = useMemo(() => new Set(ignoredIds), [ignoredIds]);
  const [lastProjectId, setLastProjectId] = useState(projectId);
  if (lastProjectId !== projectId) {
    setLastProjectId(projectId);
    setIgnoredIds(readIgnoredContinuity(projectId));
    setShowIgnored(false);
    setContinuityFilter('all');
  }

  const toggleIgnore = (issueId: string, ignore: boolean) => {
    setIgnoredIds((prev) => {
      const next = ignore
        ? Array.from(new Set([...prev, issueId]))
        : prev.filter((id) => id !== issueId);
      writeIgnoredContinuity(projectId, next);
      return next;
    });
  };

  const restoreAllIgnored = () => {
    setIgnoredIds([]);
    writeIgnoredContinuity(projectId, []);
    setShowIgnored(false);
  };

  const allContinuityIssues = useMemo(
    () =>
      open
        ? runContinuityChecks({
            characters,
            timelines,
            maps,
            worldEntries,
            calendars,
            notes,
            mindMaps,
          })
        : [],
    [open, characters, timelines, maps, worldEntries, calendars, notes, mindMaps]
  );
  const continuityIssues = useMemo(
    () => allContinuityIssues.filter((i) => !ignoredSet.has(i.id)),
    [allContinuityIssues, ignoredSet]
  );
  const ignoredIssues = useMemo(
    () => allContinuityIssues.filter((i) => ignoredSet.has(i.id)),
    [allContinuityIssues, ignoredSet]
  );
  const errorCount = continuityIssues.filter((i) => i.severity === 'error').length;
  const warnCount = continuityIssues.filter((i) => i.severity === 'warning').length;
  const brokenLinkCount = continuityIssues.filter((i) => i.category === 'links').length;
  const missingDateCount = continuityIssues.filter((i) => i.category === 'dates').length;
  const filteredContinuityIssues = useMemo(() => {
    if (continuityFilter === 'all') return continuityIssues;
    if (continuityFilter === 'links') return continuityIssues.filter((i) => i.category === 'links');
    if (continuityFilter === 'dates') return continuityIssues.filter((i) => i.category === 'dates');
    return continuityIssues.filter(
      (i) => i.category === 'lifespan' || i.category === 'travel' || i.category === 'location'
    );
  }, [continuityIssues, continuityFilter]);

  const effectiveNoteId = notes.some((n) => n.id === selectedNoteId)
    ? selectedNoteId
    : activeFileId && notes.some((n) => n.id === activeFileId)
      ? activeFileId
      : notes[0]?.id ?? '';

  const perChapter = useMemo(() => {
    if (!open || activeTab !== 'readability') return [];
    return notes.map((ref) => {
      const counts = collectRawCounts(ref.node.content || '');
      const stats = finalizeStats(counts);
      return {ref, counts, stats};
    });
  }, [open, activeTab, notes]);

  const activeChapter = useMemo(
    () => perChapter.find((c) => c.ref.id === effectiveNoteId) ?? null,
    [perChapter, effectiveNoteId]
  );

  const bookStats = useMemo(() => {
    const merged: RawCounts = {
      totalWords: 0,
      totalSentences: 0,
      totalSyllables: 0,
      shortCount: 0,
      medCount: 0,
      longCount: 0,
      dialogueWords: 0,
      adverbCount: 0,
      freq: new Map(),
      adverbFreq: new Map(),
    };
    for (const ch of perChapter) {
      merged.totalWords += ch.counts.totalWords;
      merged.totalSentences += ch.counts.totalSentences;
      merged.totalSyllables += ch.counts.totalSyllables;
      merged.shortCount += ch.counts.shortCount;
      merged.medCount += ch.counts.medCount;
      merged.longCount += ch.counts.longCount;
      merged.dialogueWords += ch.counts.dialogueWords;
      merged.adverbCount += ch.counts.adverbCount;
      ch.counts.freq.forEach((cnt, word) => {
        merged.freq.set(word, (merged.freq.get(word) ?? 0) + cnt);
      });
      ch.counts.adverbFreq.forEach((cnt, word) => {
        merged.adverbFreq.set(word, (merged.adverbFreq.get(word) ?? 0) + cnt);
      });
    }
    return finalizeStats(merged);
  }, [perChapter]);

  if (!open) return null;

  const stats = scope === 'book' ? bookStats : activeChapter?.stats ?? null;

  const handleWordClick = (word: string, source: 'freq' | 'adverb' = 'freq') => {
    const mapKey = source === 'adverb' ? 'adverbFreq' : 'freq';
    let targetNoteId: string | null = null;
    if (scope === 'chapter') {
      targetNoteId = activeChapter?.ref.id ?? activeFileId;
    } else {
      // Prefer the active chapter if it contains the word; otherwise jump to the chapter with the most hits
      const activeHit = perChapter.find(
        (c) => c.ref.id === activeFileId && (c.counts[mapKey].get(word) ?? 0) > 0
      );
      if (activeHit) {
        targetNoteId = activeHit.ref.id;
      } else {
        const best = [...perChapter].sort(
          (a, b) => (b.counts[mapKey].get(word) ?? 0) - (a.counts[mapKey].get(word) ?? 0)
        )[0];
        targetNoteId = best && (best.counts[mapKey].get(word) ?? 0) > 0 ? best.ref.id : activeFileId;
      }
    }
    onFindWordInEditor(word, targetNoteId);
    onClose();
  };

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Readability Analyzer"
      onClick={onClose}
    >
      <div
        className="animate-glass-modal flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-white/55 bg-white/96 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-900/10 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#007AFF]/14 text-[#0058B8] dark:bg-[#5AC8FA]/15 dark:text-[#5AC8FA]">
              {activeTab === 'continuity' ? (
                <ShieldAlert className="h-4 w-4" />
              ) : (
                <Gauge className="h-4 w-4" />
              )}
            </span>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                {activeTab === 'continuity' ? 'Continuity Checker' : 'Readability Analyzer'}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {activeTab === 'continuity'
                  ? 'Lifespan paradoxes, travel speeds, bilocation & broken cross-links'
                  : 'Flesch Reading Ease, Flesch–Kincaid Grade Level, pacing & repeated words'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl bg-zinc-900/[0.06] p-0.5 text-xs dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setActiveTab('readability')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                  activeTab === 'readability'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Gauge className="h-3 w-3" />
                Readability
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('continuity')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                  activeTab === 'continuity'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <ShieldAlert className="h-3 w-3" />
                Continuity
                {(errorCount > 0 || warnCount > 0) && (
                  <span
                    className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${
                      errorCount > 0
                        ? 'bg-rose-500/20 text-rose-700 dark:text-rose-200'
                        : 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    {errorCount + warnCount}
                  </span>
                )}
              </button>
            </div>

            {activeTab === 'readability' && (
              <div className="flex rounded-xl bg-zinc-900/[0.06] p-0.5 text-xs dark:bg-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setScope('chapter')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                    scope === 'chapter'
                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  <FileText className="h-3 w-3" />
                  Chapter
                </button>
                <button
                  type="button"
                  onClick={() => setScope('book')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                    scope === 'book'
                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  <BookOpen className="h-3 w-3" />
                  Book
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="glass-icon-btn h-8 w-8"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {activeTab === 'continuity' ? (
            <div className="space-y-3">
              {continuityIssues.length === 0 ? (
                <div className="animate-fade-slide-up py-10 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
                  <p className="mt-2.5 text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                    {ignoredIssues.length > 0
                      ? 'All active checks cleared'
                      : 'All clear — no continuity issues detected'}
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
                    Checked {characters.length} characters, {timelines.length} timelines, and {maps.length} maps.
                    {ignoredIssues.length > 0
                      ? ` ${ignoredIssues.length} archived below.`
                      : ' Add birth/death years and map scale widths for even deeper checks.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-rose-500/12 px-2.5 py-0.5 font-semibold text-rose-700 dark:text-rose-300">
                        {errorCount} paradox{errorCount === 1 ? '' : 'es'}
                      </span>
                      <span className="rounded-full bg-amber-500/14 px-2.5 py-0.5 font-semibold text-amber-800 dark:text-amber-300">
                        {warnCount} warning{warnCount === 1 ? '' : 's'}
                      </span>
                      <span className="rounded-full bg-zinc-900/[0.06] px-2.5 py-0.5 font-medium text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300">
                        {continuityIssues.length - errorCount - warnCount} tip
                        {continuityIssues.length - errorCount - warnCount === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 rounded-xl bg-zinc-900/[0.05] p-0.5 text-[11px] dark:bg-white/[0.06]">
                      {(
                        [
                          {id: 'all', label: `All (${continuityIssues.length})`},
                          {id: 'links', label: `Broken Links (${brokenLinkCount})`},
                          {id: 'dates', label: `Dates (${missingDateCount})`},
                          {id: 'story', label: 'Lifespan & Travel'},
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setContinuityFilter(opt.id)}
                          className={`cursor-pointer rounded-lg px-2 py-0.5 font-medium transition ${
                            continuityFilter === opt.id
                              ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    {filteredContinuityIssues.length === 0 ? (
                      <p className="rounded-2xl border border-zinc-900/10 bg-white/70 py-6 text-center text-xs text-zinc-500 dark:border-white/10 dark:bg-zinc-800/45">
                        Nothing flagged in this filter.
                      </p>
                    ) : (
                      filteredContinuityIssues.map((issue, idx) => (
                        <div
                          key={issue.id}
                          style={{animationDelay: `${Math.min(idx, 12) * 24}ms`}}
                          className="animate-card-in perf-card flex flex-wrap items-start justify-between gap-2.5 rounded-2xl border border-zinc-900/10 bg-white/80 p-3.5 dark:border-white/10 dark:bg-zinc-800/55"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-2.5">
                            <span
                              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                                issue.severity === 'error'
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                                  : issue.severity === 'warning'
                                    ? 'bg-amber-500/16 text-amber-700 dark:text-amber-300'
                                    : 'bg-sky-500/14 text-sky-700 dark:text-sky-300'
                              }`}
                            >
                              {issue.severity === 'error' ? (
                                <ShieldAlert className="h-3.5 w-3.5" />
                              ) : issue.severity === 'warning' ? (
                                <AlertTriangle className="h-3.5 w-3.5" />
                              ) : (
                                <Info className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                                {issue.title}
                              </div>
                              <p className="mt-0.5 text-[11.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                                {issue.detail}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleIgnore(issue.id, true)}
                              title="Ignore and archive this check"
                              className="glass-btn px-2 py-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                            >
                              <EyeOff className="h-3 w-3" />
                              Ignore
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (issue.targetType === 'character') onOpenCharacter?.(issue.targetId);
                                else if (issue.targetType === 'timeline') onOpenTimeline?.(issue.targetId);
                                else if (issue.targetType === 'map') onOpenMap?.(issue.targetId);
                                else if (issue.targetType === 'note') onOpenNote(issue.targetId);
                                else if (issue.targetType === 'world') onOpenWorldEntry?.(issue.targetId);
                                else if (issue.targetType === 'mindmap') onOpenMindMap?.(issue.targetId);
                                else if (issue.targetType === 'calendar') onOpenCalendar?.(issue.targetId);
                                onClose();
                              }}
                              className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                            >
                              {issue.targetType === 'character' ? (
                                <Users className="h-3 w-3" />
                              ) : issue.targetType === 'timeline' ? (
                                <Clock className="h-3 w-3" />
                              ) : issue.targetType === 'note' ? (
                                <FileText className="h-3 w-3" />
                              ) : (
                                <Compass className="h-3 w-3" />
                              )}
                              Open {issue.targetType}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              {/* Archived / Ignored Continuity Checks */}
              {ignoredIssues.length > 0 && (
                <div className="rounded-2xl border border-zinc-900/10 bg-zinc-900/[0.03] p-3 dark:border-white/10 dark:bg-white/[0.04]">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowIgnored((v) => !v)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>Archived / Ignored ({ignoredIssues.length})</span>
                      <ChevronDown
                        className="chevron-rotate h-3.5 w-3.5"
                        data-open={showIgnored ? 'true' : 'false'}
                      />
                    </button>
                    {showIgnored && (
                      <button
                        type="button"
                        onClick={restoreAllIgnored}
                        className="text-[11px] font-medium text-[#0058B8] hover:underline dark:text-[#5AC8FA]"
                      >
                        Restore all
                      </button>
                    )}
                  </div>
                  <div className="panel-collapse" data-open={showIgnored ? 'true' : 'false'}>
                    <div className="space-y-1.5 pt-2.5">
                      {ignoredIssues.map((issue) => (
                        <div
                          key={`ign-${issue.id}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-900/8 bg-white/60 px-3 py-2 text-xs opacity-80 dark:border-white/8 dark:bg-zinc-900/45"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium text-zinc-700 dark:text-zinc-200">
                              {issue.title}
                            </div>
                            <div className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                              {issue.detail}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleIgnore(issue.id, false)}
                            className="glass-btn shrink-0 px-2 py-1 text-[10.5px] font-medium"
                          >
                            <ArchiveRestore className="h-3 w-3" />
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {scope === 'chapter' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                    Chapter:
                <select
                  value={effectiveNoteId}
                  onChange={(e) => setSelectedNoteId(e.target.value)}
                  className="glass-input max-w-xs px-2.5 py-1.5 text-xs font-medium outline-none"
                >
                  {notes.map((n) => (
                    <option
                      key={n.id}
                      value={n.id}
                      className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {n.name}
                    </option>
                  ))}
                </select>
              </label>
              {activeChapter && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenNote(activeChapter.ref.id);
                    onClose();
                  }}
                  className="glass-btn px-3 py-1 text-xs"
                >
                  Open Chapter
                </button>
              )}
            </div>
          )}

          {stats && notes.length > 0 ? (
            <>
              {/* Primary Flesch Scores */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-zinc-900/10 bg-white/75 p-4 dark:border-white/10 dark:bg-zinc-800/55">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                      Flesch Reading Ease
                    </span>
                    <span className="text-[10px] text-zinc-400">0–100+ · higher = easier</span>
                  </div>
                  <div className={`mt-1.5 text-3xl font-bold tabular-nums ${easeBand(stats.fleschEase).tone}`}>
                    {stats.fleschEase !== null ? stats.fleschEase : '—'}
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    {easeBand(stats.fleschEase).label}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 font-mono text-[10px] text-zinc-400">
                    <span>206.835 − 1.015×({stats.wordsPerSentence}) − 84.6×({stats.syllablesPerWord})</span>
                    <span className="font-sans">Dict + rules</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-zinc-900/10 bg-white/75 p-4 dark:border-white/10 dark:bg-zinc-800/55">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                      Flesch–Kincaid Grade Level
                    </span>
                    <span className="text-[10px] text-zinc-400">U.S. school grade</span>
                  </div>
                  <div className="mt-1.5 text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {stats.fleschGrade !== null ? stats.fleschGrade : '—'}
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    {gradeLabel(stats.fleschGrade)}
                  </div>
                  <div className="mt-2 font-mono text-[10px] text-zinc-400">
                    0.39×({stats.wordsPerSentence}) + 11.8×({stats.syllablesPerWord}) − 15.59
                  </div>
                </div>
              </div>

              {/* Raw Totals & Stats */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                    Total Words
                  </div>
                  <div className="mt-1 text-lg font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {stats.totalWords.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                    Sentences
                  </div>
                  <div className="mt-1 text-lg font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {stats.totalSentences.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                    Syllables
                  </div>
                  <div className="mt-1 text-lg font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {stats.totalSyllables.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                    Dialogue
                  </div>
                  <div className="mt-1 text-lg font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {stats.dialoguePct}%
                  </div>
                </div>
                <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                    Adverbs
                  </div>
                  <div className={`mt-1 text-lg font-bold tabular-nums ${adverbBand(stats.adverbPct, stats.totalWords).tone}`}>
                    {stats.adverbPct}%
                  </div>
                </div>
                <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                    Read Time
                  </div>
                  <div className="mt-1 text-lg font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {stats.readingMin}m
                  </div>
                </div>
              </div>

              {/* Dialogue vs. Narration Ratio */}
              <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-4 dark:border-white/10 dark:bg-zinc-800/50">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  <span>Dialogue vs. Narration Ratio</span>
                  <span className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
                    {dialogueBand(stats.dialoguePct, stats.totalWords)}
                  </span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-900/10 dark:bg-white/10">
                  <div
                    className="h-full bg-violet-500"
                    style={{width: `${stats.dialoguePct}%`}}
                    title={`Dialogue: ${stats.dialoguePct}% (${stats.dialogueWords.toLocaleString()} words)`}
                  />
                  <div
                    className="h-full bg-sky-500/80"
                    style={{width: `${stats.narrationPct}%`}}
                    title={`Narration: ${stats.narrationPct}% (${stats.narrationWords.toLocaleString()} words)`}
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-zinc-600 dark:text-zinc-300">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
                    Dialogue: {stats.dialoguePct}% ({stats.dialogueWords.toLocaleString()}w)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-sky-500/80" />
                    Narration: {stats.narrationPct}% ({stats.narrationWords.toLocaleString()}w)
                  </span>
                </div>
              </div>

              {/* Sentence Pacing Bar */}
              <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-4 dark:border-white/10 dark:bg-zinc-800/50">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  <span>Sentence Pacing Rhythm</span>
                  <span className="text-[11px] font-normal text-zinc-500">
                    avg {stats.wordsPerSentence} words / sentence
                  </span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-900/10 dark:bg-white/10">
                  <div
                    className="h-full bg-emerald-500"
                    style={{width: `${stats.shortPct}%`}}
                    title={`Short (≤10 words): ${stats.shortPct}%`}
                  />
                  <div
                    className="h-full bg-[#007AFF]"
                    style={{width: `${stats.medPct}%`}}
                    title={`Medium (11–22 words): ${stats.medPct}%`}
                  />
                  <div
                    className="h-full bg-amber-500"
                    style={{width: `${stats.longPct}%`}}
                    title={`Long (23+ words): ${stats.longPct}%`}
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-zinc-600 dark:text-zinc-300">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    Punchy (≤10w): {stats.shortPct}%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#007AFF]" />
                    Balanced (11–22w): {stats.medPct}%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                    Flowing (23+w): {stats.longPct}%
                  </span>
                </div>
              </div>

              {/* Clickable Most Repeated Words -> TinyMCE Find & Replace */}
              <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-4 dark:border-white/10 dark:bg-zinc-800/50">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Most Repeated Words (3+ times)
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-zinc-500 dark:text-zinc-400">
                    <Search className="h-3 w-3" />
                    Click any word to open in Find &amp; Replace
                  </span>
                </div>
                {stats.overused.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No noticeably repeated content words yet in{' '}
                    {scope === 'book' ? 'this book' : 'this chapter'}.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {stats.overused.map(([word, count]) => (
                      <button
                        key={word}
                        type="button"
                        onClick={() => handleWordClick(word)}
                        title={`Find & replace "${word}" in editor`}
                        className="group inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-900/10 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:border-[#007AFF]/60 hover:bg-[#007AFF]/[0.07] hover:text-[#0058B8] dark:border-white/10 dark:bg-zinc-900/70 dark:text-zinc-200 dark:hover:border-[#5AC8FA]/60 dark:hover:bg-[#5AC8FA]/12 dark:hover:text-[#7DD3FC]"
                      >
                        <Search className="h-3 w-3 opacity-45 transition group-hover:opacity-100" />
                        <span>{word}</span>
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 tabular-nums dark:text-amber-300">
                          {count}×
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Clickable Adverbs Check -> TinyMCE Find & Replace */}
              <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-4 dark:border-white/10 dark:bg-zinc-800/50">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Adverb Check (-ly words) · {stats.adverbCount.toLocaleString()} total ({stats.adverbPct}%)
                  </h3>
                  <span className={`text-[11px] font-medium ${adverbBand(stats.adverbPct, stats.totalWords).tone}`}>
                    {adverbBand(stats.adverbPct, stats.totalWords).label}
                  </span>
                </div>
                {stats.topAdverbs.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No -ly adverbs detected in {scope === 'book' ? 'this book' : 'this chapter'}.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {stats.topAdverbs.map(([word, count]) => (
                      <button
                        key={word}
                        type="button"
                        onClick={() => handleWordClick(word, 'adverb')}
                        title={`Find & replace "${word}" in editor`}
                        className="group inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-900/10 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:border-violet-500/60 hover:bg-violet-500/[0.07] hover:text-violet-700 dark:border-white/10 dark:bg-zinc-900/70 dark:text-zinc-200 dark:hover:border-violet-400/60 dark:hover:bg-violet-400/12 dark:hover:text-violet-200"
                      >
                        <Search className="h-3 w-3 opacity-45 transition group-hover:opacity-100" />
                        <span>{word}</span>
                        <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-700 tabular-nums dark:text-violet-300">
                          {count}×
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Per-Chapter Breakdown table when viewing Whole Book */}
              {scope === 'book' && perChapter.length > 0 && (
                <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-4 dark:border-white/10 dark:bg-zinc-800/50">
                  <h3 className="mb-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    Chapter Breakdown
                  </h3>
                  <div className="max-h-56 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-white/90 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 backdrop-blur dark:bg-zinc-800/90">
                        <tr>
                          <th className="py-1.5 pr-3">Chapter</th>
                          <th className="px-2 py-1.5 text-right">Words</th>
                          <th className="px-2 py-1.5 text-right">Ease</th>
                          <th className="px-2 py-1.5 text-right">Grade</th>
                          <th className="px-2 py-1.5 text-right">Dialogue</th>
                          <th className="px-2 py-1.5 text-right">Adverbs</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-900/8 dark:divide-white/8">
                        {perChapter.map(({ref, stats: cs}) => (
                          <tr
                            key={ref.id}
                            onClick={() => {
                              setSelectedNoteId(ref.id);
                              setScope('chapter');
                            }}
                            className="cursor-pointer transition hover:bg-[#007AFF]/[0.06] dark:hover:bg-white/[0.06]"
                          >
                            <td className="max-w-[200px] truncate py-1.5 pr-3 font-medium text-zinc-800 dark:text-zinc-100">
                              {ref.name}
                            </td>
                            <td className="px-2 py-1.5 text-right tabular-nums text-zinc-500">
                              {cs.totalWords.toLocaleString()}
                            </td>
                            <td
                              className={`px-2 py-1.5 text-right font-semibold tabular-nums ${easeBand(cs.fleschEase).tone}`}
                            >
                              {cs.fleschEase ?? '—'}
                            </td>
                            <td className="px-2 py-1.5 text-right tabular-nums text-zinc-600 dark:text-zinc-300">
                              {cs.fleschGrade ?? '—'}
                            </td>
                            <td className="px-2 py-1.5 text-right tabular-nums text-zinc-600 dark:text-zinc-300">
                              {cs.dialoguePct}%
                            </td>
                            <td
                              className={`px-2 py-1.5 text-right font-medium tabular-nums ${adverbBand(cs.adverbPct, cs.totalWords).tone}`}
                            >
                              {cs.adverbPct}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="py-10 text-center text-sm text-zinc-500">
              Add a chapter note to analyze readability and pacing.
            </p>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
