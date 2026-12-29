import {generateId} from './storage.ts';

export const DICTIONARIES_STORAGE_KEY = 'author_hub_dictionaries_v1';

export type DictionaryPartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'affix'
  | 'idiom'
  | 'title'
  | 'proper'
  | 'number'
  | 'particle'
  | 'other';

export const PART_OF_SPEECH_META: Record<
  DictionaryPartOfSpeech,
  {label: string; short: string; color: string}
> = {
  noun: {label: 'Noun', short: 'n.', color: '#0071e3'},
  verb: {label: 'Verb', short: 'v.', color: '#2e6a50'},
  adjective: {label: 'Adjective', short: 'adj.', color: '#7c4a9c'},
  adverb: {label: 'Adverb', short: 'adv.', color: '#0891b2'},
  pronoun: {label: 'Pronoun', short: 'pron.', color: '#b8761b'},
  affix: {label: 'Prefix / Suffix', short: 'aff.', color: '#c2591e'},
  idiom: {label: 'Idiom', short: 'idm.', color: '#c74b7b'},
  title: {label: 'Title / Honorific', short: 'ttl.', color: '#6d28d9'},
  proper: {label: 'Proper Noun', short: 'prop.', color: '#0f766e'},
  number: {label: 'Number', short: 'num.', color: '#475569'},
  particle: {label: 'Particle', short: 'part.', color: '#a16207'},
  other: {label: 'Other', short: 'oth.', color: '#64748b'},
};

export type DictionaryRuleCategory =
  | 'phonology'
  | 'grammar'
  | 'affixes'
  | 'plurals'
  | 'tense'
  | 'numbers'
  | 'writing'
  | 'register'
  | 'etiquette';

export const RULE_CATEGORY_META: Record<
  DictionaryRuleCategory,
  {label: string; color: string}
> = {
  phonology: {label: 'Phonology & Sound', color: '#0891b2'},
  grammar: {label: 'Grammar & Syntax', color: '#0071e3'},
  affixes: {label: 'Prefixes & Suffixes', color: '#c2591e'},
  plurals: {label: 'Pluralization', color: '#2e6a50'},
  tense: {label: 'Tense & Mood', color: '#7c4a9c'},
  numbers: {label: 'Numbers & Counting', color: '#475569'},
  writing: {label: 'Writing & Script', color: '#b8761b'},
  register: {label: 'Social & Register', color: '#c74b7b'},
  etiquette: {label: 'Idioms & Etiquette', color: '#0f766e'},
};

export const DICTIONARY_COLORS = [
  '#0071e3',
  '#2e6a50',
  '#7c4a9c',
  '#b8761b',
  '#c2591e',
  '#c74b7b',
  '#0891b2',
  '#475569',
];

export interface DictionaryWord {
  id: string;
  term: string;
  pronunciation?: string;
  pos: DictionaryPartOfSpeech;
  meaning: string;
  literal?: string;
  etymology?: string;
  example?: string;
  exampleTranslation?: string;
  notes?: string;
  tags: string[];
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DictionaryRuleExample {
  source: string;
  translation: string;
}

export interface DictionaryRule {
  id: string;
  title: string;
  category: DictionaryRuleCategory;
  pattern?: string;
  description: string;
  examples: DictionaryRuleExample[];
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DictionaryPhrase {
  id: string;
  phrase: string;
  pronunciation?: string;
  translation: string;
  literal?: string;
  context?: string;
  createdAt: string;
}

export interface WordCoinerConfig {
  onsets: string;
  vowels: string;
  codas: string;
  minSyllables: number;
  maxSyllables: number;
}

export interface WorldDictionary {
  id: string;
  /** Book project ID that owns this dictionary */
  projectId: string;
  /** If true, visible in every book project */
  sharedAcrossBooks?: boolean;
  name: string;
  nativeName?: string;
  spokenBy?: string;
  script?: string;
  description?: string;
  color: string;
  words: DictionaryWord[];
  rules: DictionaryRule[];
  phrases: DictionaryPhrase[];
  coiner?: WordCoinerConfig;
  createdAt: string;
  updatedAt: string;
}

export interface DictionaryStore {
  version: 1;
  dictionaries: WorldDictionary[];
}

export interface DictionaryExportBundle {
  format: 'author-hub-dictionary';
  version: 1;
  exportedAt: string;
  dictionaries: Omit<WorldDictionary, 'projectId'>[];
}

export const DEFAULT_COINER_CONFIG: WordCoinerConfig = {
  onsets: 'v, l, s, k, t, r, m, n, th, sh, dr, el, ar',
  vowels: 'a, e, i, o, u, ae, ia, ou, ei',
  codas: 'n, r, l, s, th, m, sh, , , ',
  minSyllables: 2,
  maxSyllables: 3,
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function sanitizePos(value: unknown): DictionaryPartOfSpeech {
  return typeof value === 'string' && value in PART_OF_SPEECH_META
    ? (value as DictionaryPartOfSpeech)
    : 'other';
}

function sanitizeRuleCategory(value: unknown): DictionaryRuleCategory {
  return typeof value === 'string' && value in RULE_CATEGORY_META
    ? (value as DictionaryRuleCategory)
    : 'grammar';
}

function sanitizeWord(raw: unknown): DictionaryWord | null {
  if (!isObject(raw)) return null;
  const term = asString(raw.term).trim();
  const meaning = asString(raw.meaning).trim();
  if (!term && !meaning) return null;
  const now = new Date().toISOString();
  return {
    id: asString(raw.id) || generateId('dw'),
    term: term || 'untitled',
    pronunciation: asString(raw.pronunciation) || undefined,
    pos: sanitizePos(raw.pos),
    meaning,
    literal: asString(raw.literal) || undefined,
    etymology: asString(raw.etymology) || undefined,
    example: asString(raw.example) || undefined,
    exampleTranslation: asString(raw.exampleTranslation) || undefined,
    notes: asString(raw.notes) || undefined,
    tags: Array.isArray(raw.tags)
      ? raw.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [],
    pinned: Boolean(raw.pinned),
    createdAt: asString(raw.createdAt) || now,
    updatedAt: asString(raw.updatedAt) || now,
  };
}

function sanitizeRule(raw: unknown): DictionaryRule | null {
  if (!isObject(raw)) return null;
  const title = asString(raw.title).trim();
  if (!title) return null;
  const now = new Date().toISOString();
  const examples: DictionaryRuleExample[] = Array.isArray(raw.examples)
    ? raw.examples
        .filter(isObject)
        .map((ex) => ({
          source: asString(ex.source).trim(),
          translation: asString(ex.translation).trim(),
        }))
        .filter((ex) => ex.source || ex.translation)
    : [];
  return {
    id: asString(raw.id) || generateId('dr'),
    title,
    category: sanitizeRuleCategory(raw.category),
    pattern: asString(raw.pattern) || undefined,
    description: asString(raw.description),
    examples,
    pinned: Boolean(raw.pinned),
    createdAt: asString(raw.createdAt) || now,
    updatedAt: asString(raw.updatedAt) || now,
  };
}

function sanitizePhrase(raw: unknown): DictionaryPhrase | null {
  if (!isObject(raw)) return null;
  const phrase = asString(raw.phrase).trim();
  const translation = asString(raw.translation).trim();
  if (!phrase && !translation) return null;
  return {
    id: asString(raw.id) || generateId('dp'),
    phrase,
    pronunciation: asString(raw.pronunciation) || undefined,
    translation,
    literal: asString(raw.literal) || undefined,
    context: asString(raw.context) || undefined,
    createdAt: asString(raw.createdAt) || new Date().toISOString(),
  };
}

function sanitizeDictionary(raw: unknown, fallbackProjectId = ''): WorldDictionary | null {
  if (!isObject(raw)) return null;
  const name = asString(raw.name).trim();
  if (!name) return null;
  const now = new Date().toISOString();
  const coinerRaw = isObject(raw.coiner) ? raw.coiner : null;
  return {
    id: asString(raw.id) || generateId('dict'),
    projectId: asString(raw.projectId) || fallbackProjectId,
    sharedAcrossBooks: Boolean(raw.sharedAcrossBooks),
    name,
    nativeName: asString(raw.nativeName) || undefined,
    spokenBy: asString(raw.spokenBy) || undefined,
    script: asString(raw.script) || undefined,
    description: asString(raw.description) || undefined,
    color: asString(raw.color) || DICTIONARY_COLORS[0],
    words: Array.isArray(raw.words)
      ? raw.words.map(sanitizeWord).filter((w): w is DictionaryWord => w !== null)
      : [],
    rules: Array.isArray(raw.rules)
      ? raw.rules.map(sanitizeRule).filter((r): r is DictionaryRule => r !== null)
      : [],
    phrases: Array.isArray(raw.phrases)
      ? raw.phrases.map(sanitizePhrase).filter((p): p is DictionaryPhrase => p !== null)
      : [],
    coiner: coinerRaw
      ? {
          onsets: asString(coinerRaw.onsets, DEFAULT_COINER_CONFIG.onsets),
          vowels: asString(coinerRaw.vowels, DEFAULT_COINER_CONFIG.vowels),
          codas: asString(coinerRaw.codas, DEFAULT_COINER_CONFIG.codas),
          minSyllables: Math.min(5, Math.max(1, Number(coinerRaw.minSyllables) || 2)),
          maxSyllables: Math.min(6, Math.max(1, Number(coinerRaw.maxSyllables) || 3)),
        }
      : undefined,
    createdAt: asString(raw.createdAt) || now,
    updatedAt: asString(raw.updatedAt) || now,
  };
}

export function loadDictionaryStore(): DictionaryStore {
  try {
    const raw = localStorage.getItem(DICTIONARIES_STORAGE_KEY);
    if (!raw) return {version: 1, dictionaries: []};
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed) || !Array.isArray(parsed.dictionaries)) {
      return {version: 1, dictionaries: []};
    }
    return {
      version: 1,
      dictionaries: parsed.dictionaries
        .map((d) => sanitizeDictionary(d))
        .filter((d): d is WorldDictionary => d !== null),
    };
  } catch {
    return {version: 1, dictionaries: []};
  }
}

export function saveDictionaryStore(store: DictionaryStore): boolean {
  try {
    localStorage.setItem(DICTIONARIES_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function downloadDictionaryJson(dictionaries: WorldDictionary[], filenameBase: string): void {
  const bundle: DictionaryExportBundle = {
    format: 'author-hub-dictionary',
    version: 1,
    exportedAt: new Date().toISOString(),
    dictionaries: dictionaries.map(({projectId: _pid, ...rest}) => rest),
  };
  const slug = filenameBase
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'world-dictionary';
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.authordict.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseDictionaryImportJson(
  rawText: string,
  targetProjectId: string
): WorldDictionary[] {
  const parsed: unknown = JSON.parse(rawText);
  if (!isObject(parsed)) {
    throw new Error('This file is not a valid dictionary export.');
  }
  const listRaw: unknown[] = Array.isArray(parsed.dictionaries)
    ? parsed.dictionaries
    : 'name' in parsed
      ? [parsed]
      : [];
  if (listRaw.length === 0) {
    throw new Error('No dictionaries found in this JSON file.');
  }
  const now = new Date().toISOString();
  const imported = listRaw
    .map((item) => sanitizeDictionary(item, targetProjectId))
    .filter((d): d is WorldDictionary => d !== null)
    .map((d) => ({
      ...d,
      id: generateId('dict'),
      projectId: targetProjectId,
      sharedAcrossBooks: false,
      words: d.words.map((w) => ({...w, id: generateId('dw')})),
      rules: d.rules.map((r) => ({...r, id: generateId('dr')})),
      phrases: d.phrases.map((p) => ({...p, id: generateId('dp')})),
      createdAt: now,
      updatedAt: now,
    }));
  if (imported.length === 0) {
    throw new Error('Could not read any valid dictionary entries.');
  }
  return imported;
}

export interface WordGlossToken {
  raw: string;
  clean: string;
  matchedTerm?: string;
  matchedMeaning?: string;
  pos?: DictionaryPartOfSpeech;
  pronunciation?: string;
  isPartial?: boolean;
}

export function translatePhraseWithDictionary(
  input: string,
  words: DictionaryWord[],
  direction: 'toLang' | 'toEnglish'
): WordGlossToken[] {
  const tokens = input
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return [];

  // Build fast lookup maps once per call (memoized by caller)
  const exactMap = new Map<string, DictionaryWord>();
  for (const w of words) {
    if (direction === 'toEnglish') {
      exactMap.set(w.term.toLowerCase(), w);
    } else {
      const meanings = w.meaning
        .toLowerCase()
        .split(/[,;/]/)
        .map((m) => m.trim())
        .filter(Boolean);
      for (const m of meanings) {
        if (!exactMap.has(m)) exactMap.set(m, w);
        // Also index leading single word after stripping "to "
        const bare = m.startsWith('to ') ? m.slice(3).trim() : m;
        if (bare && !exactMap.has(bare)) exactMap.set(bare, w);
      }
    }
  }

  return tokens.map((raw) => {
    const clean = raw.replace(/^[^\p{L}\p{N}'-]+|[^\p{L}\p{N}'-]+$/gu, '').toLowerCase();
    if (!clean) return {raw, clean: ''};
    const exact = exactMap.get(clean);
    if (exact) {
      return {
        raw,
        clean,
        matchedTerm: direction === 'toEnglish' ? exact.meaning : exact.term,
        matchedMeaning: direction === 'toEnglish' ? exact.term : exact.meaning,
        pos: exact.pos,
        pronunciation: exact.pronunciation,
        isPartial: false,
      };
    }
    // Lightweight prefix/stem fallback for longer words
    if (clean.length >= 3) {
      const partial = words.find((w) => {
        const hay = direction === 'toEnglish' ? w.term.toLowerCase() : w.meaning.toLowerCase();
        return hay.startsWith(clean) || (hay.length >= 3 && clean.startsWith(hay));
      });
      if (partial) {
        return {
          raw,
          clean,
          matchedTerm: direction === 'toEnglish' ? partial.meaning : partial.term,
          matchedMeaning: direction === 'toEnglish' ? partial.term : partial.meaning,
          pos: partial.pos,
          pronunciation: partial.pronunciation,
          isPartial: true,
        };
      }
    }
    return {raw, clean};
  });
}

export function coinWordsFromConfig(config: WordCoinerConfig, count = 12): string[] {
  const splitList = (raw: string, allowEmpty = false) => {
    const parts = raw.split(',').map((s) => s.trim());
    return allowEmpty ? parts : parts.filter(Boolean);
  };
  const onsets = splitList(config.onsets, true);
  const vowels = splitList(config.vowels, false);
  const codas = splitList(config.codas, true);
  if (vowels.length === 0) return [];

  const minS = Math.max(1, Math.min(config.minSyllables, config.maxSyllables));
  const maxS = Math.max(minS, Math.min(6, config.maxSyllables));
  const pick = (arr: string[]) => (arr.length ? arr[Math.floor(Math.random() * arr.length)] : '');

  const out = new Set<string>();
  let guard = 0;
  while (out.size < count && guard < count * 8) {
    guard++;
    const sylCount = minS + Math.floor(Math.random() * (maxS - minS + 1));
    let word = '';
    for (let i = 0; i < sylCount; i++) {
      const o = i === 0 || Math.random() > 0.2 ? pick(onsets) : '';
      const v = pick(vowels);
      const c = i === sylCount - 1 || Math.random() > 0.55 ? pick(codas) : '';
      word += o + v + c;
    }
    word = word.replace(/(.)\1{2,}/g, '$1$1').trim();
    if (word.length >= 2) {
      out.add(word);
    }
  }
  return Array.from(out);
}

export function createSampleDictionary(projectId: string): WorldDictionary {
  const now = new Date().toISOString();
  return {
    id: generateId('dict'),
    projectId,
    sharedAcrossBooks: false,
    name: 'High Valen',
    nativeName: 'Valenôr',
    spokenBy: 'Court scholars, coastal archivists, and star-navigators',
    script: 'Vertical reed script written top-to-bottom on waxed vellum',
    description:
      'A flowing, vowel-rich tongue built around soft sibilants and open syllables. Formal speech avoids hard consonant clusters and ends vows on a long vowel.',
    color: '#0071e3',
    coiner: {
      onsets: 'v, l, s, th, r, n, m, k, al, el, ar',
      vowels: 'a, e, i, o, u, ae, ia, ô, ê',
      codas: 'n, r, l, s, th, , , ',
      minSyllables: 2,
      maxSyllables: 3,
    },
    words: [
      {
        id: generateId('dw'),
        term: 'solen',
        pronunciation: 'SOH-len',
        pos: 'noun',
        meaning: 'lantern, starlight',
        literal: 'kept-spark',
        etymology: 'From Proto-Valen sol- (bright) + -en (vessel)',
        example: 'Sera solen vaer.',
        exampleTranslation: 'Carry the lantern home.',
        tags: ['light', 'sky'],
        pinned: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: generateId('dw'),
        term: 'vaer',
        pronunciation: 'VAH-ehr',
        pos: 'noun',
        meaning: 'home, hearth, safe harbor',
        literal: 'warm ground',
        example: 'Kael an vaer.',
        exampleTranslation: 'We return home.',
        tags: ['place', 'core'],
        pinned: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: generateId('dw'),
        term: 'thalen',
        pronunciation: 'THAH-len',
        pos: 'noun',
        meaning: 'memory, record, sworn chronicle',
        etymology: 'Derived from thal- (to keep) + -en',
        tags: ['lore', 'scholar'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: generateId('dw'),
        term: 'sera',
        pronunciation: 'SEH-rah',
        pos: 'verb',
        meaning: 'to carry, to hold dear, to guide',
        example: 'Na sera thalen.',
        exampleTranslation: 'She keeps the record.',
        tags: ['action'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: generateId('dw'),
        term: 'kael',
        pronunciation: 'KY-el',
        pos: 'verb',
        meaning: 'to return, to circle back',
        tags: ['motion'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: generateId('dw'),
        term: 'mirei',
        pronunciation: 'mee-RAY',
        pos: 'adjective',
        meaning: 'quiet, still, unbroken',
        literal: 'like deep water',
        tags: ['mood', 'water'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: generateId('dw'),
        term: 'an',
        pronunciation: 'ahn',
        pos: 'particle',
        meaning: 'toward, unto, in the direction of',
        notes: 'Placed directly before nouns of place.',
        tags: ['grammar'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: generateId('dw'),
        term: 'na',
        pronunciation: 'nah',
        pos: 'pronoun',
        meaning: 'she, he, they (singular, formal)',
        notes: 'Gender-neutral in courtly Valen.',
        tags: ['grammar'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: generateId('dw'),
        term: '-or',
        pronunciation: 'ohr',
        pos: 'affix',
        meaning: 'plural suffix for living or sacred nouns',
        example: 'solen → solenôr',
        exampleTranslation: 'lantern → many lanterns',
        tags: ['suffix', 'plural'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: generateId('dw'),
        term: 'Orin-Vael',
        pronunciation: 'OH-rin VAYL',
        pos: 'title',
        meaning: 'Keeper of the Tides (archivist rank)',
        tags: ['rank', 'court'],
        createdAt: now,
        updatedAt: now,
      },
    ],
    rules: [
      {
        id: generateId('dr'),
        title: 'Plurals distinguish living and inert nouns',
        category: 'plurals',
        pattern: 'Living / sacred + -ôr  |  Inert + -es',
        description:
          'Objects considered alive, luminous, or sworn (stars, lanterns, oaths, ships) take the noble suffix -ôr. Everyday tools and stones take -es.',
        examples: [
          {source: 'solen → solenôr', translation: 'lantern → lanterns'},
          {source: 'vaer → vaeres', translation: 'hearth → hearths'},
        ],
        pinned: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: generateId('dr'),
        title: 'Stress falls on the first syllable unless a long vowel appears',
        category: 'phonology',
        pattern: 'CV·CV → FIRST  |  Long vowel (ê, ô, ei) → LONG',
        description:
          'High Valen prefers steady trochaic cadence. Any syllable containing a circumflex or diphthong pulls the stress cleanly forward.',
        examples: [
          {source: 'SOH-len', translation: 'standard first-syllable stress'},
          {source: 'mee-RAY (mirei)', translation: 'diphthong pulls stress to the end'},
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: generateId('dr'),
        title: 'Basic sentence order is Verb–Subject–Object in formal vows',
        category: 'grammar',
        pattern: 'Casual: S + V + O   |   Vows & court: V + S + O',
        description:
          'Everyday speech mirrors Subject-Verb-Object. Putting the verb first immediately signals a promise, blessing, or official decree.',
        examples: [
          {source: 'Na sera thalen.', translation: 'She keeps the record. (everyday)'},
          {source: 'Sera na thalen.', translation: 'Sworn shall she keep the record. (vow)'},
        ],
        createdAt: now,
        updatedAt: now,
      },
    ],
    phrases: [
      {
        id: generateId('dp'),
        phrase: 'Solen an vaer.',
        pronunciation: 'SOH-len ahn VAH-ehr',
        translation: 'Light guide you home.',
        literal: 'lantern toward hearth',
        context: 'Traditional farewell spoken at dusk',
        createdAt: now,
      },
      {
        id: generateId('dp'),
        phrase: 'Mirei thalen, na.',
        pronunciation: 'mee-RAY THAH-len, nah',
        translation: 'May your memory stay unbroken.',
        literal: 'still chronicle, honored one',
        context: 'Formal blessing between archivists',
        createdAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}
