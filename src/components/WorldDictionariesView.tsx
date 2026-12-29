import React, {memo, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  BookA,
  Check,
  Copy,
  Download,
  Globe,
  Languages,
  Pin,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  Settings2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {generateId} from '../utils/storage.ts';
import {
  coinWordsFromConfig,
  createSampleDictionary,
  DEFAULT_COINER_CONFIG,
  DICTIONARIES_UPDATED_EVENT,
  DICTIONARY_COLORS,
  downloadDictionaryJson,
  loadDictionaryStore,
  parseDictionaryImportJson,
  PART_OF_SPEECH_META,
  RULE_CATEGORY_META,
  saveDictionaryStore,
  translatePhraseWithDictionary,
  type DictionaryPartOfSpeech,
  type DictionaryPhrase,
  type DictionaryRule,
  type DictionaryRuleCategory,
  type DictionaryRuleExample,
  type DictionaryStore,
  type DictionaryWord,
  type WordCoinerConfig,
  type WorldDictionary,
} from '../utils/dictionaries.ts';

interface WorldDictionariesViewProps {
  projectId: string;
  onNotice: (text: string, tone?: 'info' | 'error') => void;
}

type DictSubTab = 'words' | 'rules' | 'phrases';
type WordSortMode = 'term-asc' | 'term-desc' | 'meaning-asc' | 'recent';

const WORD_PAGE_SIZE = 80;

const POS_KEYS = Object.keys(PART_OF_SPEECH_META) as DictionaryPartOfSpeech[];
const RULE_CAT_KEYS = Object.keys(RULE_CATEGORY_META) as DictionaryRuleCategory[];

interface WordRowProps {
  word: DictionaryWord;
  accentColor: string;
  copiedId: string | null;
  onCopy: (word: DictionaryWord) => void;
  onTogglePin: (wordId: string) => void;
  onEdit: (word: DictionaryWord) => void;
  onDelete: (wordId: string) => void;
}

const WordRow = memo(function WordRow({
  word,
  accentColor,
  copiedId,
  onCopy,
  onTogglePin,
  onEdit,
  onDelete,
}: WordRowProps) {
  const posMeta = PART_OF_SPEECH_META[word.pos] ?? PART_OF_SPEECH_META.other;
  const isCopied = copiedId === word.id;

  return (
    <div
      className="dict-row group relative flex flex-col gap-1.5 rounded-2xl border border-zinc-900/[0.08] bg-white/55 px-4 py-3 transition-[background-color,border-color,transform] duration-150 hover:border-zinc-900/[0.14] hover:bg-white/80 dark:border-white/[0.09] dark:bg-white/[0.045] dark:hover:border-white/[0.16] dark:hover:bg-white/[0.075]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <button
              type="button"
              onClick={() => onEdit(word)}
              className="text-left text-[15px] font-semibold tracking-tight text-zinc-900 transition-colors hover:text-[#0058B8] dark:text-zinc-50 dark:hover:text-[#5AC8FA]"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {word.term}
            </button>
            {word.pronunciation && (
              <span className="font-mono text-[12px] text-zinc-500 dark:text-zinc-400">
                /{word.pronunciation}/
              </span>
            )}
            <span
              className="text-[11.5px] font-medium italic"
              style={{color: posMeta.color || accentColor}}
            >
              {posMeta.short}
            </span>
            {word.pinned && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                <Pin className="h-2.5 w-2.5" />
                Pinned
              </span>
            )}
          </div>

          <p className="mt-0.5 text-[13.5px] leading-snug text-zinc-800 dark:text-zinc-200">
            {word.meaning}
          </p>

          {(word.literal || word.etymology || word.example || word.tags.length > 0) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-zinc-500 dark:text-zinc-400">
              {word.literal && <span>lit. “{word.literal}”</span>}
              {word.literal && word.etymology && <span aria-hidden="true">·</span>}
              {word.etymology && <span className="truncate max-w-xs">{word.etymology}</span>}
              {(word.literal || word.etymology) && word.tags.length > 0 && (
                <span aria-hidden="true">·</span>
              )}
              {word.tags.length > 0 && <span>{word.tags.slice(0, 4).join(', ')}</span>}
            </div>
          )}

          {word.example && (
            <p className="mt-1.5 text-[12px] leading-relaxed text-zinc-600 dark:text-zinc-300/85">
              <span className="italic text-zinc-800 dark:text-zinc-100">“{word.example}”</span>
              {word.exampleTranslation && (
                <span className="text-zinc-500 dark:text-zinc-400">
                  {' '}
                  — {word.exampleTranslation}
                </span>
              )}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5 opacity-80 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          <button
            type="button"
            onClick={() => onCopy(word)}
            title="Copy word"
            aria-label={`Copy ${word.term}`}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-900/[0.06] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.1] dark:hover:text-white"
          >
            {isCopied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onTogglePin(word.id)}
            title={word.pinned ? 'Unpin word' : 'Pin word'}
            aria-label={word.pinned ? `Unpin ${word.term}` : `Pin ${word.term}`}
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.1] ${
              word.pinned
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(word.id)}
            title="Delete word"
            aria-label={`Delete ${word.term}`}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-rose-500/12 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
});

export function WorldDictionariesView({projectId, onNotice}: WorldDictionariesViewProps) {
  const [store, setStore] = useState<DictionaryStore>(() => loadDictionaryStore());
  const [selectedDictId, setSelectedDictId] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<DictSubTab>('words');

  // Word filters
  const [wordQuery, setWordQuery] = useState('');
  const [wordPosFilter, setWordPosFilter] = useState<'all' | DictionaryPartOfSpeech>('all');
  const [wordLetterFilter, setWordLetterFilter] = useState<string | null>(null);
  const [wordSort, setWordSort] = useState<WordSortMode>('term-asc');
  const [wordLimit, setWordLimit] = useState(WORD_PAGE_SIZE);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Rule filters
  const [ruleQuery, setRuleQuery] = useState('');
  const [ruleCatFilter, setRuleCatFilter] = useState<'all' | DictionaryRuleCategory>('all');

  // Phrases & Translator
  const [translatorInput, setTranslatorInput] = useState('');
  const [translatorDir, setTranslatorDir] = useState<'toLang' | 'toEnglish'>('toLang');
  const [translatorChoices, setTranslatorChoices] = useState<Record<number, string>>({});
  const [coinedWords, setCoinedWords] = useState<string[]>([]);
  const [coinerConfigOpen, setCoinerConfigOpen] = useState(false);

  // Modals
  const [dictModalOpen, setDictModalOpen] = useState(false);
  const [editingDictId, setEditingDictId] = useState<string | null>(null);
  const [confirmDeleteDictId, setConfirmDeleteDictId] = useState<string | null>(null);
  const [dictDraft, setDictDraft] = useState<{
    name: string;
    nativeName: string;
    spokenBy: string;
    script: string;
    description: string;
    color: string;
    sharedAcrossBooks: boolean;
  }>({
    name: '',
    nativeName: '',
    spokenBy: '',
    script: '',
    description: '',
    color: DICTIONARY_COLORS[0],
    sharedAcrossBooks: false,
  });

  const [wordModalOpen, setWordModalOpen] = useState(false);
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [wordDraft, setWordDraft] = useState<{
    term: string;
    pronunciation: string;
    pos: DictionaryPartOfSpeech;
    meaning: string;
    literal: string;
    etymology: string;
    example: string;
    exampleTranslation: string;
    notes: string;
    tagsInput: string;
    pinned: boolean;
  }>({
    term: '',
    pronunciation: '',
    pos: 'noun',
    meaning: '',
    literal: '',
    etymology: '',
    example: '',
    exampleTranslation: '',
    notes: '',
    tagsInput: '',
    pinned: false,
  });

  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleDraft, setRuleDraft] = useState<{
    title: string;
    category: DictionaryRuleCategory;
    pattern: string;
    description: string;
    examples: DictionaryRuleExample[];
    pinned: boolean;
  }>({
    title: '',
    category: 'grammar',
    pattern: '',
    description: '',
    examples: [{source: '', translation: ''}],
    pinned: false,
  });

  const [phraseModalOpen, setPhraseModalOpen] = useState(false);
  const [editingPhraseId, setEditingPhraseId] = useState<string | null>(null);
  const [phraseDraft, setPhraseDraft] = useState<{
    phrase: string;
    pronunciation: string;
    translation: string;
    literal: string;
    context: string;
  }>({
    phrase: '',
    pronunciation: '',
    translation: '',
    literal: '',
    context: '',
  });

  const importInputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const isFirstMountRef = useRef(true);
  const skipNextSaveRef = useRef(false);

  // Reload live when an external import or Drive restore updates dictionaries
  useEffect(() => {
    const onExternalUpdate = () => {
      skipNextSaveRef.current = true;
      setStore(loadDictionaryStore());
    };
    window.addEventListener(DICTIONARIES_UPDATED_EVENT, onExternalUpdate);
    return () => window.removeEventListener(DICTIONARIES_UPDATED_EVENT, onExternalUpdate);
  }, []);

  // Debounced persistence to its own localStorage key — never touches lorecodex_state_v1
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      const ok = saveDictionaryStore(store);
      if (!ok) {
        onNotice('Could not save dictionary changes (browser storage may be full).', 'error');
      }
      saveTimerRef.current = null;
    }, 240);
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, [store, onNotice]);

  // Flush unsaved changes on unmount
  const latestStoreRef = useRef(store);
  latestStoreRef.current = store;
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveDictionaryStore(latestStoreRef.current);
      }
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Dictionaries visible for this book (owned by project OR shared across books)
  const visibleDicts = useMemo(
    () =>
      store.dictionaries.filter(
        (d) => d.projectId === projectId || Boolean(d.sharedAcrossBooks)
      ),
    [store.dictionaries, projectId]
  );

  // Keep selectedDictId valid
  useEffect(() => {
    if (visibleDicts.length === 0) {
      if (selectedDictId !== null) setSelectedDictId(null);
      return;
    }
    if (!selectedDictId || !visibleDicts.some((d) => d.id === selectedDictId)) {
      setSelectedDictId(visibleDicts[0].id);
    }
  }, [visibleDicts, selectedDictId]);

  const activeDict = useMemo(
    () => visibleDicts.find((d) => d.id === selectedDictId) ?? null,
    [visibleDicts, selectedDictId]
  );

  // Reset word page limit when switching dictionaries or filters
  useEffect(() => {
    setWordLimit(WORD_PAGE_SIZE);
  }, [selectedDictId, wordQuery, wordPosFilter, wordLetterFilter, wordSort]);

  // Helper to update the active dictionary immutably
  const updateDict = useCallback(
    (dictId: string, updater: (d: WorldDictionary) => WorldDictionary) => {
      const now = new Date().toISOString();
      setStore((prev) => ({
        ...prev,
        dictionaries: prev.dictionaries.map((d) =>
          d.id === dictId ? {...updater(d), updatedAt: now} : d
        ),
      }));
    },
    []
  );

  // Available starting letters for quick-jump bar
  const availableLetters = useMemo(() => {
    if (!activeDict) return [];
    const set = new Set<string>();
    for (const w of activeDict.words) {
      const ch = w.term.replace(/^[^a-zA-Z\u00C0-\u024F]+/, '').charAt(0).toUpperCase();
      if (ch) set.add(ch);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeDict]);

  // Filtered + sorted words (memoized)
  const filteredWords = useMemo(() => {
    if (!activeDict) return [];
    const q = wordQuery.trim().toLowerCase();
    const list = activeDict.words.filter((w) => {
      if (wordPosFilter !== 'all' && w.pos !== wordPosFilter) return false;
      if (wordLetterFilter) {
        const ch = w.term.replace(/^[^a-zA-Z\u00C0-\u024F]+/, '').charAt(0).toUpperCase();
        if (ch !== wordLetterFilter) return false;
      }
      if (!q) return true;
      return (
        w.term.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        (w.pronunciation ?? '').toLowerCase().includes(q) ||
        (w.literal ?? '').toLowerCase().includes(q) ||
        (w.etymology ?? '').toLowerCase().includes(q) ||
        (w.notes ?? '').toLowerCase().includes(q) ||
        w.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      if (wordSort === 'term-asc') return a.term.localeCompare(b.term);
      if (wordSort === 'term-desc') return b.term.localeCompare(a.term);
      if (wordSort === 'meaning-asc') return a.meaning.localeCompare(b.meaning);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [activeDict, wordQuery, wordPosFilter, wordLetterFilter, wordSort]);

  const displayedWords = useMemo(
    () => filteredWords.slice(0, wordLimit),
    [filteredWords, wordLimit]
  );

  // Filtered rules
  const filteredRules = useMemo(() => {
    if (!activeDict) return [];
    const q = ruleQuery.trim().toLowerCase();
    const list = activeDict.rules.filter((r) => {
      if (ruleCatFilter !== 'all' && r.category !== ruleCatFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        (r.pattern ?? '').toLowerCase().includes(q) ||
        r.examples.some(
          (ex) =>
            ex.source.toLowerCase().includes(q) ||
            ex.translation.toLowerCase().includes(q)
        )
      );
    });
    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return 0;
    });
  }, [activeDict, ruleQuery, ruleCatFilter]);

  // Translator gloss tokens
  const glossTokens = useMemo(() => {
    if (!activeDict || !translatorInput.trim()) return [];
    return translatePhraseWithDictionary(translatorInput, activeDict.words, translatorDir);
  }, [activeDict, translatorInput, translatorDir]);

  // Reset user candidate picks when query or direction changes
  useEffect(() => {
    setTranslatorChoices({});
  }, [translatorInput, translatorDir, selectedDictId]);

  // Part of speech stats
  const posStats = useMemo(() => {
    if (!activeDict || activeDict.words.length === 0) return [];
    const counts = new Map<DictionaryPartOfSpeech, number>();
    for (const w of activeDict.words) {
      counts.set(w.pos, (counts.get(w.pos) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [activeDict]);

  // Callbacks for WordRow (stable refs so memo works effectively)
  const handleCopyText = useCallback(
    (id: string, text: string, label: string) => {
      navigator.clipboard?.writeText(text).catch(() => {});
      setCopiedId(id);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1300);
      onNotice(`Copied “${label}”.`);
    },
    [onNotice]
  );

  const handleCopyWord = useCallback(
    (word: DictionaryWord) => {
      handleCopyText(word.id, word.term, word.term);
    },
    [handleCopyText]
  );

  const handleTogglePinWord = useCallback(
    (wordId: string) => {
      if (!activeDict) return;
      updateDict(activeDict.id, (d) => ({
        ...d,
        words: d.words.map((w) => (w.id === wordId ? {...w, pinned: !w.pinned} : w)),
      }));
    },
    [activeDict, updateDict]
  );

  const handleDeleteWord = useCallback(
    (wordId: string) => {
      if (!activeDict) return;
      updateDict(activeDict.id, (d) => ({
        ...d,
        words: d.words.filter((w) => w.id !== wordId),
      }));
      onNotice('Removed word from dictionary.');
    },
    [activeDict, updateDict, onNotice]
  );

  const openEditWord = useCallback((word: DictionaryWord) => {
    setEditingWordId(word.id);
    setWordDraft({
      term: word.term,
      pronunciation: word.pronunciation ?? '',
      pos: word.pos,
      meaning: word.meaning,
      literal: word.literal ?? '',
      etymology: word.etymology ?? '',
      example: word.example ?? '',
      exampleTranslation: word.exampleTranslation ?? '',
      notes: word.notes ?? '',
      tagsInput: word.tags.join(', '),
      pinned: Boolean(word.pinned),
    });
    setWordModalOpen(true);
  }, []);

  const openCreateWord = useCallback((prefillTerm = '') => {
    setEditingWordId(null);
    setWordDraft({
      term: prefillTerm,
      pronunciation: '',
      pos: 'noun',
      meaning: '',
      literal: '',
      etymology: '',
      example: '',
      exampleTranslation: '',
      notes: '',
      tagsInput: '',
      pinned: false,
    });
    setWordModalOpen(true);
  }, []);

  const handleSaveWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDict) return;
    const term = wordDraft.term.trim();
    const meaning = wordDraft.meaning.trim();
    if (!term || !meaning) {
      onNotice('Add both a word and its meaning.', 'error');
      return;
    }
    const tags = Array.from(
      new Set(
        wordDraft.tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      )
    );
    const now = new Date().toISOString();

    if (editingWordId) {
      updateDict(activeDict.id, (d) => ({
        ...d,
        words: d.words.map((w) =>
          w.id === editingWordId
            ? {
                ...w,
                term,
                pronunciation: wordDraft.pronunciation.trim() || undefined,
                pos: wordDraft.pos,
                meaning,
                literal: wordDraft.literal.trim() || undefined,
                etymology: wordDraft.etymology.trim() || undefined,
                example: wordDraft.example.trim() || undefined,
                exampleTranslation: wordDraft.exampleTranslation.trim() || undefined,
                notes: wordDraft.notes.trim() || undefined,
                tags,
                pinned: wordDraft.pinned,
                updatedAt: now,
              }
            : w
        ),
      }));
      onNotice(`Updated “${term}”.`);
    } else {
      const created: DictionaryWord = {
        id: generateId('dw'),
        term,
        pronunciation: wordDraft.pronunciation.trim() || undefined,
        pos: wordDraft.pos,
        meaning,
        literal: wordDraft.literal.trim() || undefined,
        etymology: wordDraft.etymology.trim() || undefined,
        example: wordDraft.example.trim() || undefined,
        exampleTranslation: wordDraft.exampleTranslation.trim() || undefined,
        notes: wordDraft.notes.trim() || undefined,
        tags,
        pinned: wordDraft.pinned,
        createdAt: now,
        updatedAt: now,
      };
      updateDict(activeDict.id, (d) => ({...d, words: [created, ...d.words]}));
      onNotice(`Added “${term}”.`);
    }
    setWordModalOpen(false);
  };

  // Dictionary CRUD
  const openCreateDict = () => {
    setEditingDictId(null);
    setDictDraft({
      name: '',
      nativeName: '',
      spokenBy: '',
      script: '',
      description: '',
      color: DICTIONARY_COLORS[visibleDicts.length % DICTIONARY_COLORS.length],
      sharedAcrossBooks: false,
    });
    setDictModalOpen(true);
  };

  const openEditDict = (dict: WorldDictionary) => {
    setEditingDictId(dict.id);
    setDictDraft({
      name: dict.name,
      nativeName: dict.nativeName ?? '',
      spokenBy: dict.spokenBy ?? '',
      script: dict.script ?? '',
      description: dict.description ?? '',
      color: dict.color,
      sharedAcrossBooks: Boolean(dict.sharedAcrossBooks),
    });
    setDictModalOpen(true);
  };

  const handleSaveDict = (e: React.FormEvent) => {
    e.preventDefault();
    const name = dictDraft.name.trim();
    if (!name) {
      onNotice('Give this language dictionary a name.', 'error');
      return;
    }
    const now = new Date().toISOString();
    if (editingDictId) {
      updateDict(editingDictId, (d) => ({
        ...d,
        name,
        nativeName: dictDraft.nativeName.trim() || undefined,
        spokenBy: dictDraft.spokenBy.trim() || undefined,
        script: dictDraft.script.trim() || undefined,
        description: dictDraft.description.trim() || undefined,
        color: dictDraft.color,
        sharedAcrossBooks: dictDraft.sharedAcrossBooks,
      }));
      onNotice(`Updated “${name}”.`);
    } else {
      const created: WorldDictionary = {
        id: generateId('dict'),
        projectId,
        sharedAcrossBooks: dictDraft.sharedAcrossBooks,
        name,
        nativeName: dictDraft.nativeName.trim() || undefined,
        spokenBy: dictDraft.spokenBy.trim() || undefined,
        script: dictDraft.script.trim() || undefined,
        description: dictDraft.description.trim() || undefined,
        color: dictDraft.color,
        words: [],
        rules: [],
        phrases: [],
        coiner: {...DEFAULT_COINER_CONFIG},
        createdAt: now,
        updatedAt: now,
      };
      setStore((prev) => ({...prev, dictionaries: [...prev.dictionaries, created]}));
      setSelectedDictId(created.id);
      setSubTab('words');
      onNotice(`Created “${name}”.`);
    }
    setDictModalOpen(false);
  };

  const handleDeleteDict = (dictId: string) => {
    const target = store.dictionaries.find((d) => d.id === dictId);
    setStore((prev) => ({
      ...prev,
      dictionaries: prev.dictionaries.filter((d) => d.id !== dictId),
    }));
    setConfirmDeleteDictId(null);
    setDictModalOpen(false);
    if (target) onNotice(`Deleted “${target.name}”.`);
  };

  const handleDuplicateDict = (dict: WorldDictionary) => {
    const now = new Date().toISOString();
    const copy: WorldDictionary = {
      ...dict,
      id: generateId('dict'),
      projectId,
      name: `${dict.name} (Copy)`,
      words: dict.words.map((w) => ({...w, id: generateId('dw')})),
      rules: dict.rules.map((r) => ({...r, id: generateId('dr')})),
      phrases: dict.phrases.map((p) => ({...p, id: generateId('dp')})),
      createdAt: now,
      updatedAt: now,
    };
    setStore((prev) => ({...prev, dictionaries: [...prev.dictionaries, copy]}));
    setSelectedDictId(copy.id);
    onNotice(`Duplicated “${dict.name}”.`);
  };

  // Rule CRUD
  const openCreateRule = () => {
    setEditingRuleId(null);
    setRuleDraft({
      title: '',
      category: ruleCatFilter === 'all' ? 'grammar' : ruleCatFilter,
      pattern: '',
      description: '',
      examples: [{source: '', translation: ''}],
      pinned: false,
    });
    setRuleModalOpen(true);
  };

  const openEditRule = (rule: DictionaryRule) => {
    setEditingRuleId(rule.id);
    setRuleDraft({
      title: rule.title,
      category: rule.category,
      pattern: rule.pattern ?? '',
      description: rule.description,
      examples:
        rule.examples.length > 0
          ? rule.examples.map((ex) => ({...ex}))
          : [{source: '', translation: ''}],
      pinned: Boolean(rule.pinned),
    });
    setRuleModalOpen(true);
  };

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDict) return;
    const title = ruleDraft.title.trim();
    if (!title) {
      onNotice('Give this rule a short title.', 'error');
      return;
    }
    const cleanExamples = ruleDraft.examples
      .map((ex) => ({source: ex.source.trim(), translation: ex.translation.trim()}))
      .filter((ex) => ex.source || ex.translation);
    const now = new Date().toISOString();

    if (editingRuleId) {
      updateDict(activeDict.id, (d) => ({
        ...d,
        rules: d.rules.map((r) =>
          r.id === editingRuleId
            ? {
                ...r,
                title,
                category: ruleDraft.category,
                pattern: ruleDraft.pattern.trim() || undefined,
                description: ruleDraft.description.trim(),
                examples: cleanExamples,
                pinned: ruleDraft.pinned,
                updatedAt: now,
              }
            : r
        ),
      }));
      onNotice(`Updated rule “${title}”.`);
    } else {
      const created: DictionaryRule = {
        id: generateId('dr'),
        title,
        category: ruleDraft.category,
        pattern: ruleDraft.pattern.trim() || undefined,
        description: ruleDraft.description.trim(),
        examples: cleanExamples,
        pinned: ruleDraft.pinned,
        createdAt: now,
        updatedAt: now,
      };
      updateDict(activeDict.id, (d) => ({...d, rules: [...d.rules, created]}));
      onNotice(`Added rule “${title}”.`);
    }
    setRuleModalOpen(false);
  };

  const handleMoveRule = (ruleId: string, dir: -1 | 1) => {
    if (!activeDict) return;
    updateDict(activeDict.id, (d) => {
      const idx = d.rules.findIndex((r) => r.id === ruleId);
      const nextIdx = idx + dir;
      if (idx === -1 || nextIdx < 0 || nextIdx >= d.rules.length) return d;
      const next = [...d.rules];
      const [item] = next.splice(idx, 1);
      next.splice(nextIdx, 0, item);
      return {...d, rules: next};
    });
  };

  // Phrase CRUD
  const openCreatePhrase = () => {
    setEditingPhraseId(null);
    setPhraseDraft({
      phrase: '',
      pronunciation: '',
      translation: '',
      literal: '',
      context: '',
    });
    setPhraseModalOpen(true);
  };

  const openEditPhrase = (p: DictionaryPhrase) => {
    setEditingPhraseId(p.id);
    setPhraseDraft({
      phrase: p.phrase,
      pronunciation: p.pronunciation ?? '',
      translation: p.translation,
      literal: p.literal ?? '',
      context: p.context ?? '',
    });
    setPhraseModalOpen(true);
  };

  const handleSavePhrase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDict) return;
    const phrase = phraseDraft.phrase.trim();
    const translation = phraseDraft.translation.trim();
    if (!phrase || !translation) {
      onNotice('Enter both the phrase and its translation.', 'error');
      return;
    }
    if (editingPhraseId) {
      updateDict(activeDict.id, (d) => ({
        ...d,
        phrases: d.phrases.map((p) =>
          p.id === editingPhraseId
            ? {
                ...p,
                phrase,
                pronunciation: phraseDraft.pronunciation.trim() || undefined,
                translation,
                literal: phraseDraft.literal.trim() || undefined,
                context: phraseDraft.context.trim() || undefined,
              }
            : p
        ),
      }));
      onNotice('Updated phrase.');
    } else {
      const created: DictionaryPhrase = {
        id: generateId('dp'),
        phrase,
        pronunciation: phraseDraft.pronunciation.trim() || undefined,
        translation,
        literal: phraseDraft.literal.trim() || undefined,
        context: phraseDraft.context.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      updateDict(activeDict.id, (d) => ({...d, phrases: [created, ...d.phrases]}));
      onNotice('Saved phrase.');
    }
    setPhraseModalOpen(false);
  };

  // Word Coiner
  const coinerConfig: WordCoinerConfig = activeDict?.coiner ?? DEFAULT_COINER_CONFIG;
  const handleCoinWords = () => {
    const generated = coinWordsFromConfig(coinerConfig, 12);
    if (generated.length === 0) {
      onNotice('Add at least one vowel to coin words.', 'error');
      return;
    }
    setCoinedWords(generated);
  };

  // Import .authordict.json
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseDictionaryImportJson(text, projectId);
      setStore((prev) => ({...prev, dictionaries: [...prev.dictionaries, ...imported]}));
      setSelectedDictId(imported[0].id);
      onNotice(
        imported.length === 1
          ? `Imported “${imported[0].name}” (${imported[0].words.length} words).`
          : `Imported ${imported.length} dictionaries.`
      );
    } catch (err) {
      onNotice(
        err instanceof Error ? err.message : 'Could not import dictionary file.',
        'error'
      );
    }
  };

  const handleLoadSample = () => {
    const sample = createSampleDictionary(projectId);
    setStore((prev) => ({...prev, dictionaries: [...prev.dictionaries, sample]}));
    setSelectedDictId(sample.id);
    setSubTab('words');
    onNotice('Loaded High Valen sample dictionary.');
  };

  const subTabIndex = subTab === 'words' ? 0 : subTab === 'rules' ? 1 : 2;

  return (
    <div className="dict-panel-enter flex h-full min-h-0 flex-col overflow-hidden">
      <input
        ref={importInputRef}
        type="file"
        accept=".json,.authordict.json"
        className="hidden"
        onChange={handleImportFile}
      />

      {/* Empty state when no dictionaries exist yet */}
      {visibleDicts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
          <span className="glass-btn flex h-14 w-14 items-center justify-center rounded-3xl text-[#0058B8] dark:text-[#5AC8FA]">
            <Languages className="h-6 w-6" />
          </span>
          <h3
            className="mt-4 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
            style={{fontFamily: 'var(--font-display)'}}
          >
            Build your world dictionaries
          </h3>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-600 dark:text-zinc-300/80">
            Create separate dictionaries for each language in your world—complete with vocabulary,
            pronunciation, grammar rules, phrasebooks, and a quick word-by-word lookup. Stored
            separately so your book save file stays untouched.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={handleLoadSample}
              className="glass-btn px-4 py-2 text-xs font-medium"
            >
              Load Sample (High Valen)
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="glass-btn px-4 py-2 text-xs font-medium"
            >
              <Upload className="h-3.5 w-3.5" />
              Import Dictionary
            </button>
            <button
              type="button"
              onClick={openCreateDict}
              className="glass-btn-primary px-5 py-2 text-xs font-medium"
            >
              <Plus className="h-4 w-4" />
              New Language
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Language Switcher Strip */}
          <div className="shrink-0 border-b border-zinc-900/[0.06] px-5 pt-3 pb-2.5 dark:border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pb-0.5">
                {visibleDicts.map((dict) => {
                  const active = dict.id === activeDict?.id;
                  return (
                    <button
                      key={dict.id}
                      type="button"
                      onClick={() => {
                        setSelectedDictId(dict.id);
                        setWordLetterFilter(null);
                      }}
                      className={`relative flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium transition-[background-color,color] duration-150 ${
                        active
                          ? 'bg-white/90 text-zinc-900 shadow-sm dark:bg-white/[0.16] dark:text-white'
                          : 'text-zinc-600 hover:bg-zinc-900/[0.05] hover:text-zinc-900 dark:text-zinc-300/85 dark:hover:bg-white/[0.08] dark:hover:text-white'
                      }`}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{backgroundColor: dict.color}}
                        aria-hidden="true"
                      />
                      <span>{dict.name}</span>
                      <span className="tabular-nums text-[11px] text-zinc-400 dark:text-zinc-400/90">
                        {dict.words.length}
                      </span>
                      {dict.sharedAcrossBooks && (
                        <Globe
                          className="h-3 w-3 shrink-0 text-zinc-400"
                          aria-label="Shared across all books"
                        />
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={openCreateDict}
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#0058B8] transition-colors hover:bg-[#007AFF]/[0.09] dark:text-[#5AC8FA] dark:hover:bg-[#5AC8FA]/[0.12]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Language
                </button>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  title="Import dictionary JSON"
                  className="glass-btn px-2.5 py-1.5 text-xs font-medium whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Import</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadDictionaryJson(visibleDicts, 'world-dictionaries');
                    onNotice('Exported dictionaries as JSON.');
                  }}
                  title="Export dictionaries JSON"
                  className="glass-btn px-2.5 py-1.5 text-xs font-medium whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Export</span>
                </button>
              </div>
            </div>
          </div>

          {activeDict && (
            <div
              key={activeDict.id}
              className="dict-panel-enter flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              {/* Active Dictionary Header + Sliding Sub-Tabs */}
              <div className="shrink-0 px-5 pt-4 pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <h2
                        className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                        style={{fontFamily: 'var(--font-display)'}}
                      >
                        {activeDict.name}
                      </h2>
                      {activeDict.nativeName && (
                        <span className="text-sm italic text-zinc-500 dark:text-zinc-400">
                          {activeDict.nativeName}
                        </span>
                      )}
                      <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                        {activeDict.words.length}{' '}
                        {activeDict.words.length === 1 ? 'word' : 'words'} ·{' '}
                        {activeDict.rules.length}{' '}
                        {activeDict.rules.length === 1 ? 'rule' : 'rules'} ·{' '}
                        {activeDict.phrases.length}{' '}
                        {activeDict.phrases.length === 1 ? 'phrase' : 'phrases'}
                      </span>
                    </div>
                    {(activeDict.spokenBy || activeDict.script || activeDict.description) && (
                      <p className="mt-1 line-clamp-2 max-w-3xl text-xs leading-relaxed text-zinc-600 dark:text-zinc-300/80">
                        {activeDict.description ||
                          [activeDict.spokenBy, activeDict.script].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditDict(activeDict)}
                      className="glass-btn px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Details
                    </button>

                    {/* Animated sliding sub-tab bar */}
                    <div
                      role="tablist"
                      aria-label="Dictionary sections"
                      className="relative grid grid-cols-3 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-white/20"
                        style={{transform: `translateX(${subTabIndex * 100}%)`}}
                      />
                      {(
                        [
                          {id: 'words', label: 'Words'},
                          {id: 'rules', label: 'Rules'},
                          {id: 'phrases', label: 'Phrases'},
                        ] as const
                      ).map((t) => {
                        const active = subTab === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setSubTab(t.id)}
                            className={`relative z-10 whitespace-nowrap rounded-lg px-3.5 py-1 text-xs font-medium transition-colors duration-150 ${
                              active
                                ? 'text-zinc-900 dark:text-white'
                                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                            }`}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Tab Content Area */}
              <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
                {subTab === 'words' && (
                  <div key="tab-words" className="dict-panel-enter space-y-3.5">
                    {/* Words toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-52 sm:w-60">
                          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                          <input
                            type="text"
                            value={wordQuery}
                            onChange={(e) => setWordQuery(e.target.value)}
                            placeholder="Search word, meaning, root..."
                            className="glass-input w-full py-1.5 pl-8 pr-7 text-xs outline-none"
                          />
                          {wordQuery && (
                            <button
                              type="button"
                              onClick={() => setWordQuery('')}
                              aria-label="Clear search"
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <select
                          value={wordPosFilter}
                          onChange={(e) =>
                            setWordPosFilter(e.target.value as 'all' | DictionaryPartOfSpeech)
                          }
                          aria-label="Filter by part of speech"
                          className="glass-input py-1.5 pl-2.5 pr-7 text-xs outline-none"
                        >
                          <option value="all">All types</option>
                          {POS_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {PART_OF_SPEECH_META[k].label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={wordSort}
                          onChange={(e) => setWordSort(e.target.value as WordSortMode)}
                          aria-label="Sort words"
                          className="glass-input py-1.5 pl-2.5 pr-7 text-xs outline-none"
                        >
                          <option value="term-asc">A → Z</option>
                          <option value="term-desc">Z → A</option>
                          <option value="meaning-asc">Meaning A → Z</option>
                          <option value="recent">Recently added</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => openCreateWord()}
                        className="glass-btn-primary px-3.5 py-1.5 text-xs font-medium whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Word
                      </button>
                    </div>

                    {/* Alphabet quick-jump bar (only shows letters that have words) */}
                    {availableLetters.length > 2 && (
                      <div className="flex flex-wrap items-center gap-0.5 border-b border-zinc-900/[0.06] pb-2 dark:border-white/[0.07]">
                        <button
                          type="button"
                          onClick={() => setWordLetterFilter(null)}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                            wordLetterFilter === null
                              ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                              : 'text-zinc-500 hover:bg-zinc-900/[0.06] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white'
                          }`}
                        >
                          All
                        </button>
                        {availableLetters.map((ltr) => (
                          <button
                            key={ltr}
                            type="button"
                            onClick={() =>
                              setWordLetterFilter((prev) => (prev === ltr ? null : ltr))
                            }
                            className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums transition-colors ${
                              wordLetterFilter === ltr
                                ? 'bg-[#0071e3] text-white'
                                : 'text-zinc-500 hover:bg-zinc-900/[0.06] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white'
                            }`}
                          >
                            {ltr}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Lexicon list */}
                    {filteredWords.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-900/[0.12] py-14 text-center dark:border-white/[0.12]">
                        <BookA className="h-7 w-7 text-zinc-400" />
                        <p className="mt-2.5 text-sm font-medium text-zinc-800 dark:text-zinc-100">
                          {activeDict.words.length === 0
                            ? 'No words in this dictionary yet'
                            : 'No words match your filter'}
                        </p>
                        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                          {activeDict.words.length === 0
                            ? 'Start adding vocabulary, pronunciations, roots, and example sentences.'
                            : 'Try clearing your search or selecting another part of speech.'}
                        </p>
                        {activeDict.words.length === 0 && (
                          <button
                            type="button"
                            onClick={() => openCreateWord()}
                            className="glass-btn-primary mt-4 px-4 py-1.5 text-xs font-medium"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add First Word
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                          {displayedWords.map((word) => (
                            <WordRow
                              key={word.id}
                              word={word}
                              accentColor={activeDict.color}
                              copiedId={copiedId}
                              onCopy={handleCopyWord}
                              onTogglePin={handleTogglePinWord}
                              onEdit={openEditWord}
                              onDelete={handleDeleteWord}
                            />
                          ))}
                        </div>
                        {filteredWords.length > displayedWords.length && (
                          <div className="flex justify-center pt-2">
                            <button
                              type="button"
                              onClick={() => setWordLimit((prev) => prev + WORD_PAGE_SIZE)}
                              className="glass-btn px-5 py-2 text-xs font-medium tabular-nums"
                            >
                              Show more ({filteredWords.length - displayedWords.length} remaining)
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {subTab === 'rules' && (
                  <div key="tab-rules" className="dict-panel-enter space-y-3.5">
                    {/* Rules toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-52">
                          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                          <input
                            type="text"
                            value={ruleQuery}
                            onChange={(e) => setRuleQuery(e.target.value)}
                            placeholder="Search rules & patterns..."
                            className="glass-input w-full py-1.5 pl-8 pr-3 text-xs outline-none"
                          />
                        </div>
                        <select
                          value={ruleCatFilter}
                          onChange={(e) =>
                            setRuleCatFilter(e.target.value as 'all' | DictionaryRuleCategory)
                          }
                          aria-label="Filter rules by category"
                          className="glass-input py-1.5 pl-2.5 pr-7 text-xs outline-none"
                        >
                          <option value="all">All categories</option>
                          {RULE_CAT_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {RULE_CATEGORY_META[k].label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={openCreateRule}
                        className="glass-btn-primary px-3.5 py-1.5 text-xs font-medium whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Rule
                      </button>
                    </div>

                    {filteredRules.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-900/[0.12] py-14 text-center dark:border-white/[0.12]">
                        <ScrollText className="h-7 w-7 text-zinc-400" />
                        <p className="mt-2.5 text-sm font-medium text-zinc-800 dark:text-zinc-100">
                          {activeDict.rules.length === 0
                            ? 'No language rules yet'
                            : 'No rules match your filter'}
                        </p>
                        <p className="mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
                          Document pronunciation rules, plural endings, sentence order, script
                          conventions, and polite forms so your writing stays consistent.
                        </p>
                        {activeDict.rules.length === 0 && (
                          <button
                            type="button"
                            onClick={openCreateRule}
                            className="glass-btn-primary mt-4 px-4 py-1.5 text-xs font-medium"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add First Rule
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredRules.map((rule, idx) => {
                          const cat = RULE_CATEGORY_META[rule.category] ?? RULE_CATEGORY_META.grammar;
                          return (
                            <article
                              key={rule.id}
                              className="rounded-2xl border border-zinc-900/[0.08] bg-white/55 p-4 transition-[background-color,border-color] duration-150 hover:border-zinc-900/[0.14] hover:bg-white/75 dark:border-white/[0.09] dark:bg-white/[0.045] dark:hover:border-white/[0.16] dark:hover:bg-white/[0.07]"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px]">
                                    <span className="font-medium" style={{color: cat.color}}>
                                      {cat.label}
                                    </span>
                                    {rule.pinned && (
                                      <>
                                        <span className="text-zinc-400" aria-hidden="true">
                                          ·
                                        </span>
                                        <span className="inline-flex items-center gap-0.5 font-medium text-amber-600 dark:text-amber-400">
                                          <Pin className="h-2.5 w-2.5" />
                                          Pinned
                                        </span>
                                      </>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => openEditRule(rule)}
                                    className="mt-1 text-left text-[15px] font-semibold tracking-tight text-zinc-900 transition-colors hover:text-[#0058B8] dark:text-zinc-50 dark:hover:text-[#5AC8FA]"
                                    style={{fontFamily: 'var(--font-display)'}}
                                  >
                                    {rule.title}
                                  </button>
                                </div>

                                <div className="flex shrink-0 items-center gap-0.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0 || Boolean(ruleQuery) || ruleCatFilter !== 'all'}
                                    onClick={() => handleMoveRule(rule.id, -1)}
                                    title="Move up"
                                    aria-label="Move rule up"
                                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-900/[0.06] disabled:opacity-30 dark:text-zinc-400 dark:hover:bg-white/[0.1]"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      idx === filteredRules.length - 1 ||
                                      Boolean(ruleQuery) ||
                                      ruleCatFilter !== 'all'
                                    }
                                    onClick={() => handleMoveRule(rule.id, 1)}
                                    title="Move down"
                                    aria-label="Move rule down"
                                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-900/[0.06] disabled:opacity-30 dark:text-zinc-400 dark:hover:bg-white/[0.1]"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateDict(activeDict.id, (d) => ({
                                        ...d,
                                        rules: d.rules.map((r) =>
                                          r.id === rule.id ? {...r, pinned: !r.pinned} : r
                                        ),
                                      }));
                                    }}
                                    title={rule.pinned ? 'Unpin rule' : 'Pin rule'}
                                    className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.1] ${
                                      rule.pinned
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-zinc-500 dark:text-zinc-400'
                                    }`}
                                  >
                                    <Pin className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateDict(activeDict.id, (d) => ({
                                        ...d,
                                        rules: d.rules.filter((r) => r.id !== rule.id),
                                      }));
                                      onNotice('Removed rule.');
                                    }}
                                    title="Delete rule"
                                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-rose-500/12 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              {rule.pattern && (
                                <div className="mt-2.5 rounded-xl bg-zinc-900/[0.045] px-3 py-2 font-mono text-[12px] text-zinc-800 dark:bg-white/[0.06] dark:text-zinc-100">
                                  {rule.pattern}
                                </div>
                              )}

                              {rule.description && (
                                <p className="mt-2.5 text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                                  {rule.description}
                                </p>
                              )}

                              {rule.examples.length > 0 && (
                                <div className="mt-3 grid grid-cols-1 gap-1.5 border-t border-zinc-900/[0.06] pt-2.5 sm:grid-cols-2 dark:border-white/[0.08]">
                                  {rule.examples.map((ex, exIdx) => (
                                    <div key={exIdx} className="text-[12px] leading-snug">
                                      <span className="font-medium text-zinc-900 dark:text-zinc-100">
                                        {ex.source}
                                      </span>
                                      {ex.translation && (
                                        <span className="text-zinc-500 dark:text-zinc-400">
                                          {' '}
                                          → {ex.translation}
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {subTab === 'phrases' && (
                  <div key="tab-phrases" className="dict-panel-enter space-y-6">
                    {/* Quick Lookup & Smart Translator */}
                    <section className="rounded-2xl border border-zinc-900/[0.08] bg-white/55 p-4 dark:border-white/[0.09] dark:bg-white/[0.045]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                            Quick Lookup & Translator
                          </h3>
                          <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                            Matches whole phrases, keywords inside long definitions, stems, and slight typos.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setTranslatorDir((d) => (d === 'toLang' ? 'toEnglish' : 'toLang'))
                          }
                          className="glass-btn px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                        >
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                          {translatorDir === 'toLang'
                            ? `English → ${activeDict.name}`
                            : `${activeDict.name} → English`}
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2 sm:flex-nowrap">
                        <div className="relative min-w-0 flex-1">
                          <input
                            type="text"
                            value={translatorInput}
                            onChange={(e) => setTranslatorInput(e.target.value)}
                            placeholder={
                              translatorDir === 'toLang'
                                ? 'Type English words or ideas (e.g. safe harbor, lantern)...'
                                : `Type ${activeDict.name} words (e.g. solen vaer)...`
                            }
                            className="glass-input w-full px-3.5 py-2 pr-8 text-base outline-none sm:text-sm"
                          />
                          {translatorInput && (
                            <button
                              type="button"
                              onClick={() => setTranslatorInput('')}
                              aria-label="Clear translator"
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        {glossTokens.some((t) => t.candidates.length > 0) && (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const line = glossTokens
                                  .map((t, i) => {
                                    const chosen =
                                      t.candidates.find((c) => c.wordId === translatorChoices[i]) ??
                                      t.candidates[0];
                                    return chosen?.display ?? t.raw;
                                  })
                                  .join(' ');
                                handleCopyText('gloss-out', line, line);
                              }}
                              className="glass-btn px-3 py-2 text-xs font-medium whitespace-nowrap"
                            >
                              {copiedId === 'gloss-out' ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              Copy
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const assembled = glossTokens
                                  .map((t, i) => {
                                    const chosen =
                                      t.candidates.find((c) => c.wordId === translatorChoices[i]) ??
                                      t.candidates[0];
                                    return chosen?.display ?? t.raw;
                                  })
                                  .join(' ');
                                const pron = glossTokens
                                  .map((t, i) => {
                                    const chosen =
                                      t.candidates.find((c) => c.wordId === translatorChoices[i]) ??
                                      t.candidates[0];
                                    return chosen?.pronunciation ?? '';
                                  })
                                  .filter(Boolean)
                                  .join(' ');
                                setEditingPhraseId(null);
                                setPhraseDraft({
                                  phrase: translatorDir === 'toLang' ? assembled : translatorInput.trim(),
                                  translation: translatorDir === 'toLang' ? translatorInput.trim() : assembled,
                                  pronunciation: pron,
                                  literal: '',
                                  context: 'Saved from Quick Lookup',
                                });
                                setPhraseModalOpen(true);
                              }}
                              className="glass-btn-primary px-3 py-2 text-xs font-medium whitespace-nowrap"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Save
                            </button>
                          </div>
                        )}
                      </div>

                      {glossTokens.length > 0 && (
                        <>
                          {/* Assembled clean result preview */}
                          <div className="mt-3 rounded-xl bg-zinc-900/[0.04] px-3.5 py-2.5 dark:bg-white/[0.06]">
                            <div className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
                              {translatorDir === 'toLang'
                                ? `${activeDict.name} draft`
                                : 'Rough English gloss'}
                            </div>
                            <div
                              className="mt-0.5 text-base font-semibold leading-snug text-zinc-900 dark:text-zinc-50"
                              style={{fontFamily: 'var(--font-display)'}}
                            >
                              {glossTokens
                                .map((t, i) => {
                                  const chosen =
                                    t.candidates.find((c) => c.wordId === translatorChoices[i]) ??
                                    t.candidates[0];
                                  return chosen ? chosen.display : `[${t.raw}]`;
                                })
                                .join(' ')}
                            </div>
                          </div>

                          {/* Token-by-token breakdown with clickable alternatives & full definition tooltip */}
                          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {glossTokens.map((tok, i) => {
                              const chosen =
                                tok.candidates.find((c) => c.wordId === translatorChoices[i]) ??
                                tok.candidates[0];
                              const matchLabel =
                                chosen?.matchKind === 'exact'
                                  ? 'Exact'
                                  : chosen?.matchKind === 'phrase'
                                    ? 'Phrase'
                                    : chosen?.matchKind === 'synonym'
                                      ? 'Synonym'
                                      : chosen?.matchKind === 'keyword'
                                        ? 'Keyword'
                                        : chosen?.matchKind === 'stem'
                                          ? 'Related'
                                          : chosen?.matchKind === 'fuzzy'
                                            ? 'Close match'
                                            : null;

                              return (
                                <div
                                  key={`${tok.raw}-${i}`}
                                  className="rounded-xl border border-zinc-900/[0.07] bg-white/60 p-2.5 dark:border-white/[0.08] dark:bg-white/[0.04]"
                                >
                                  <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                                    <span className="truncate font-medium">{tok.raw}</span>
                                    {matchLabel && (
                                      <span className="shrink-0 text-[10px] opacity-80">
                                        {matchLabel}
                                      </span>
                                    )}
                                  </div>

                                  {chosen ? (
                                    <>
                                      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                                        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                                          {chosen.display}
                                        </span>
                                        {chosen.pronunciation && (
                                          <span className="font-mono text-[10.5px] text-zinc-400">
                                            /{chosen.pronunciation}/
                                          </span>
                                        )}
                                      </div>
                                      <p
                                        className="mt-1 line-clamp-2 text-[11px] leading-snug text-zinc-600 dark:text-zinc-300/80"
                                        title={chosen.fullMeaning}
                                      >
                                        {translatorDir === 'toLang'
                                          ? chosen.fullMeaning
                                          : chosen.fullMeaning !== chosen.display
                                            ? chosen.fullMeaning
                                            : chosen.literal
                                              ? `lit. “${chosen.literal}”`
                                              : PART_OF_SPEECH_META[chosen.pos].label}
                                      </p>
                                      {tok.candidates.length > 1 && (
                                        <div className="mt-2 flex flex-wrap gap-1 border-t border-zinc-900/[0.06] pt-1.5 dark:border-white/[0.08]">
                                          {tok.candidates.map((cand) => {
                                            const selected = cand.wordId === chosen.wordId;
                                            return (
                                              <button
                                                key={cand.wordId}
                                                type="button"
                                                title={cand.fullMeaning}
                                                onClick={() =>
                                                  setTranslatorChoices((prev) => ({
                                                    ...prev,
                                                    [i]: cand.wordId,
                                                  }))
                                                }
                                                className={`rounded-md px-1.5 py-0.5 text-[10.5px] transition-colors ${
                                                  selected
                                                    ? 'bg-[#0071e3] font-medium text-white'
                                                    : 'bg-zinc-900/[0.06] text-zinc-700 hover:bg-zinc-900/[0.12] dark:bg-white/[0.08] dark:text-zinc-200 dark:hover:bg-white/[0.15]'
                                                }`}
                                              >
                                                {cand.display}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </>
                                  ) : (
                                    <div className="mt-1 flex items-center justify-between gap-2">
                                      <span className="text-xs italic text-zinc-400 dark:text-zinc-500">
                                        No match yet
                                      </span>
                                      {translatorDir === 'toEnglish' && tok.clean && (
                                        <button
                                          type="button"
                                          onClick={() => openCreateWord(tok.clean)}
                                          className="text-[10.5px] font-medium text-[#0058B8] hover:underline dark:text-[#5AC8FA]"
                                        >
                                          + Add
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </section>

                    {/* Phrasebook */}
                    <section>
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                          Phrasebook
                          <span className="ml-1.5 text-xs font-normal tabular-nums text-zinc-500 dark:text-zinc-400">
                            · {activeDict.phrases.length}
                          </span>
                        </h3>
                        <button
                          type="button"
                          onClick={openCreatePhrase}
                          className="glass-btn-primary px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Phrase
                        </button>
                      </div>

                      {activeDict.phrases.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-zinc-900/[0.12] px-4 py-10 text-center text-xs text-zinc-500 dark:border-white/[0.12] dark:text-zinc-400">
                          Save greetings, oaths, curses, idioms, and common dialogue lines here.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                          {activeDict.phrases.map((p) => (
                            <div
                              key={p.id}
                              className="group rounded-2xl border border-zinc-900/[0.08] bg-white/55 p-3.5 transition-[background-color,border-color] duration-150 hover:border-zinc-900/[0.14] hover:bg-white/80 dark:border-white/[0.09] dark:bg-white/[0.045] dark:hover:border-white/[0.16] dark:hover:bg-white/[0.075]"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditPhrase(p)}
                                  className="text-left text-[15px] font-semibold text-zinc-900 transition-colors hover:text-[#0058B8] dark:text-zinc-50 dark:hover:text-[#5AC8FA]"
                                  style={{fontFamily: 'var(--font-display)'}}
                                >
                                  “{p.phrase}”
                                </button>
                                <div className="flex shrink-0 items-center gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyText(p.id, p.phrase, p.phrase)}
                                    title="Copy phrase"
                                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-900/[0.06] dark:text-zinc-400 dark:hover:bg-white/[0.1]"
                                  >
                                    {copiedId === p.id ? (
                                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateDict(activeDict.id, (d) => ({
                                        ...d,
                                        phrases: d.phrases.filter((x) => x.id !== p.id),
                                      }));
                                      onNotice('Removed phrase.');
                                    }}
                                    title="Delete phrase"
                                    className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/12 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-500/20"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                              {p.pronunciation && (
                                <p className="mt-0.5 font-mono text-[11.5px] text-zinc-500 dark:text-zinc-400">
                                  /{p.pronunciation}/
                                </p>
                              )}
                              <p className="mt-1 text-[13px] text-zinc-800 dark:text-zinc-200">
                                {p.translation}
                              </p>
                              {(p.literal || p.context) && (
                                <p className="mt-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
                                  {[p.literal ? `lit. “${p.literal}”` : '', p.context ?? '']
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Quick Word Coiner (uses this dictionary's sound rules) */}
                    <section className="rounded-2xl border border-zinc-900/[0.08] bg-white/55 p-4 dark:border-white/[0.09] dark:bg-white/[0.045]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                            Word Coiner
                          </h3>
                          <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                            Generate fresh candidate words using this language’s sounds. Click any
                            word to add it.
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCoinerConfigOpen((v) => !v)}
                            className="glass-btn px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                          >
                            {coinerConfigOpen ? 'Hide Sounds' : 'Edit Sounds'}
                          </button>
                          <button
                            type="button"
                            onClick={handleCoinWords}
                            className="glass-btn-primary px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Generate
                          </button>
                        </div>
                      </div>

                      <div className="folder-collapse" data-open={coinerConfigOpen ? 'true' : 'false'}>
                        <div>
                          <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-zinc-900/[0.06] pt-3 sm:grid-cols-3 dark:border-white/[0.08]">
                            <label className="block">
                              <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                                Starting sounds (onsets)
                              </span>
                              <input
                                type="text"
                                value={coinerConfig.onsets}
                                onChange={(e) =>
                                  updateDict(activeDict.id, (d) => ({
                                    ...d,
                                    coiner: {...coinerConfig, onsets: e.target.value},
                                  }))
                                }
                                className="glass-input mt-1 w-full px-2.5 py-1.5 font-mono text-xs outline-none"
                              />
                            </label>
                            <label className="block">
                              <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                                Vowels
                              </span>
                              <input
                                type="text"
                                value={coinerConfig.vowels}
                                onChange={(e) =>
                                  updateDict(activeDict.id, (d) => ({
                                    ...d,
                                    coiner: {...coinerConfig, vowels: e.target.value},
                                  }))
                                }
                                className="glass-input mt-1 w-full px-2.5 py-1.5 font-mono text-xs outline-none"
                              />
                            </label>
                            <label className="block">
                              <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                                Ending sounds (codas)
                              </span>
                              <input
                                type="text"
                                value={coinerConfig.codas}
                                onChange={(e) =>
                                  updateDict(activeDict.id, (d) => ({
                                    ...d,
                                    coiner: {...coinerConfig, codas: e.target.value},
                                  }))
                                }
                                className="glass-input mt-1 w-full px-2.5 py-1.5 font-mono text-xs outline-none"
                              />
                            </label>
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-zinc-600 dark:text-zinc-300">
                            <label className="flex items-center gap-2">
                              <span>Min syllables</span>
                              <input
                                type="number"
                                min={1}
                                max={5}
                                value={coinerConfig.minSyllables}
                                onChange={(e) =>
                                  updateDict(activeDict.id, (d) => ({
                                    ...d,
                                    coiner: {
                                      ...coinerConfig,
                                      minSyllables: Math.max(1, Math.min(5, Number(e.target.value) || 1)),
                                    },
                                  }))
                                }
                                className="glass-input w-14 px-2 py-1 text-center tabular-nums text-xs outline-none"
                              />
                            </label>
                            <label className="flex items-center gap-2">
                              <span>Max syllables</span>
                              <input
                                type="number"
                                min={1}
                                max={6}
                                value={coinerConfig.maxSyllables}
                                onChange={(e) =>
                                  updateDict(activeDict.id, (d) => ({
                                    ...d,
                                    coiner: {
                                      ...coinerConfig,
                                      maxSyllables: Math.max(1, Math.min(6, Number(e.target.value) || 2)),
                                    },
                                  }))
                                }
                                className="glass-input w-14 px-2 py-1 text-center tabular-nums text-xs outline-none"
                              />
                            </label>
                          </div>
                        </div>
                      </div>

                      {coinedWords.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2 border-t border-zinc-900/[0.06] pt-3 dark:border-white/[0.08]">
                          {coinedWords.map((w) => (
                            <button
                              key={w}
                              type="button"
                              onClick={() => openCreateWord(w)}
                              className="rounded-xl border border-zinc-900/[0.08] bg-white/75 px-3 py-1.5 text-sm font-medium text-zinc-900 transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-white dark:border-white/[0.1] dark:bg-white/[0.07] dark:text-zinc-100 dark:hover:bg-white/[0.14]"
                              style={{fontFamily: 'var(--font-display)'}}
                              title="Click to add this word to your dictionary"
                            >
                              {w}
                            </button>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Lightweight language breakdown */}
                    {posStats.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="font-medium text-zinc-700 dark:text-zinc-300">
                          Top categories:
                        </span>
                        {posStats.map(([pos, count], i) => (
                          <span key={pos} className="tabular-nums">
                            {i > 0 && (
                              <span className="mr-3" aria-hidden="true">
                                ·
                              </span>
                            )}
                            {PART_OF_SPEECH_META[pos].label} {count}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Language / Dictionary Modal */}
      {dictModalOpen &&
        createPortal(
          <div
            className="animate-glass-backdrop fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
            onClick={() => {
              setDictModalOpen(false);
              setConfirmDeleteDictId(null);
            }}
          >
            <form
              onSubmit={handleSaveDict}
              onClick={(e) => e.stopPropagation()}
              className="animate-glass-modal max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/60 bg-white/95 p-6 shadow-2xl backdrop-blur-md dark:border-white/16 dark:bg-zinc-900/95"
            >
            <div className="flex items-center justify-between gap-3">
              <h3
                className="text-lg font-semibold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {editingDictId ? 'Language Details' : 'New Language Dictionary'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setDictModalOpen(false);
                  setConfirmDeleteDictId(null);
                }}
                aria-label="Close"
                className="glass-icon-btn flex h-8 w-8 items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Language name *
                  </span>
                  <input
                    type="text"
                    required
                    value={dictDraft.name}
                    onChange={(e) => setDictDraft((d) => ({...d, name: e.target.value}))}
                    placeholder="e.g. High Valen"
                    className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Native name (optional)
                  </span>
                  <input
                    type="text"
                    value={dictDraft.nativeName}
                    onChange={(e) => setDictDraft((d) => ({...d, nativeName: e.target.value}))}
                    placeholder="e.g. Valenôr"
                    className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Spoken by / Region
                </span>
                <input
                  type="text"
                  value={dictDraft.spokenBy}
                  onChange={(e) => setDictDraft((d) => ({...d, spokenBy: e.target.value}))}
                  placeholder="e.g. Coastal guilds and court scholars"
                  className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Writing script
                </span>
                <input
                  type="text"
                  value={dictDraft.script}
                  onChange={(e) => setDictDraft((d) => ({...d, script: e.target.value}))}
                  placeholder="e.g. Top-to-bottom reed script"
                  className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Overview & sound feel
                </span>
                <textarea
                  rows={3}
                  value={dictDraft.description}
                  onChange={(e) => setDictDraft((d) => ({...d, description: e.target.value}))}
                  placeholder="Describe the tone, rhythm, dialects, or history of this language..."
                  className="glass-input mt-1 w-full resize-none px-3 py-2 text-sm outline-none"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div>
                  <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Accent color
                  </span>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {DICTIONARY_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setDictDraft((d) => ({...d, color: hex}))}
                        aria-label={`Color ${hex}`}
                        className={`h-6 w-6 rounded-full transition-transform ${
                          dictDraft.color === hex
                            ? 'scale-110 ring-2 ring-zinc-900 ring-offset-2 dark:ring-white dark:ring-offset-zinc-900'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                        style={{backgroundColor: hex}}
                      />
                    ))}
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={dictDraft.sharedAcrossBooks}
                    onChange={(e) =>
                      setDictDraft((d) => ({...d, sharedAcrossBooks: e.target.checked}))
                    }
                    className="h-4 w-4 rounded accent-[#0071e3]"
                  />
                  Share across all books
                </label>
              </div>
            </div>

            {editingDictId && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-900/[0.08] pt-4 dark:border-white/[0.1]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const d = store.dictionaries.find((x) => x.id === editingDictId);
                      if (d) {
                        downloadDictionaryJson([d], d.name);
                        onNotice(`Exported “${d.name}”.`);
                      }
                    }}
                    className="glass-btn px-3 py-1.5 text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = store.dictionaries.find((x) => x.id === editingDictId);
                      if (d) {
                        handleDuplicateDict(d);
                        setDictModalOpen(false);
                      }
                    }}
                    className="glass-btn px-3 py-1.5 text-xs font-medium"
                  >
                    Duplicate
                  </button>
                </div>

                {confirmDeleteDictId === editingDictId ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-rose-600 dark:text-rose-400">Delete?</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteDict(editingDictId)}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteDictId(null)}
                      className="glass-btn px-2.5 py-1.5 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteDictId(editingDictId)}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                  >
                    Delete
                  </button>
                )}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDictModalOpen(false);
                  setConfirmDeleteDictId(null);
                }}
                className="glass-btn px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary px-5 py-2 text-xs font-medium">
                {editingDictId ? 'Save Changes' : 'Create Language'}
              </button>
            </div>
          </form>
        </div>,
          document.body
        )}

      {/* Word Editor Modal */}
      {wordModalOpen && activeDict &&
        createPortal(
          <div
            className="animate-glass-backdrop fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
            onClick={() => setWordModalOpen(false)}
          >
            <form
              onSubmit={handleSaveWord}
              onClick={(e) => e.stopPropagation()}
              className="animate-glass-modal max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/60 bg-white/95 p-6 shadow-2xl backdrop-blur-md dark:border-white/16 dark:bg-zinc-900/95"
            >
            <div className="flex items-center justify-between gap-3">
              <h3
                className="text-lg font-semibold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {editingWordId ? 'Edit Word' : `New ${activeDict.name} Word`}
              </h3>
              <button
                type="button"
                onClick={() => setWordModalOpen(false)}
                aria-label="Close"
                className="glass-icon-btn flex h-8 w-8 items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Word *
                  </span>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={wordDraft.term}
                    onChange={(e) => setWordDraft((d) => ({...d, term: e.target.value}))}
                    placeholder="e.g. solen"
                    className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Pronunciation / IPA
                  </span>
                  <input
                    type="text"
                    value={wordDraft.pronunciation}
                    onChange={(e) =>
                      setWordDraft((d) => ({...d, pronunciation: e.target.value}))
                    }
                    placeholder="e.g. SOH-len"
                    className="glass-input mt-1 w-full px-3 py-2 font-mono text-sm outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block sm:col-span-1">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Part of speech
                  </span>
                  <select
                    value={wordDraft.pos}
                    onChange={(e) =>
                      setWordDraft((d) => ({
                        ...d,
                        pos: e.target.value as DictionaryPartOfSpeech,
                      }))
                    }
                    className="glass-input mt-1 w-full px-2.5 py-2 text-sm outline-none"
                  >
                    {POS_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {PART_OF_SPEECH_META[k].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    English meaning *
                  </span>
                  <input
                    type="text"
                    required
                    value={wordDraft.meaning}
                    onChange={(e) => setWordDraft((d) => ({...d, meaning: e.target.value}))}
                    placeholder="e.g. lantern, starlight"
                    className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Literal meaning
                  </span>
                  <input
                    type="text"
                    value={wordDraft.literal}
                    onChange={(e) => setWordDraft((d) => ({...d, literal: e.target.value}))}
                    placeholder="e.g. kept-spark"
                    className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Tags (comma separated)
                  </span>
                  <input
                    type="text"
                    value={wordDraft.tagsInput}
                    onChange={(e) => setWordDraft((d) => ({...d, tagsInput: e.target.value}))}
                    placeholder="light, sky, formal"
                    className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Root / Etymology
                </span>
                <input
                  type="text"
                  value={wordDraft.etymology}
                  onChange={(e) => setWordDraft((d) => ({...d, etymology: e.target.value}))}
                  placeholder="e.g. From sol- (bright) + -en (vessel)"
                  className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Example sentence
                  </span>
                  <input
                    type="text"
                    value={wordDraft.example}
                    onChange={(e) => setWordDraft((d) => ({...d, example: e.target.value}))}
                    placeholder="Sera solen vaer."
                    className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Example translation
                  </span>
                  <input
                    type="text"
                    value={wordDraft.exampleTranslation}
                    onChange={(e) =>
                      setWordDraft((d) => ({...d, exampleTranslation: e.target.value}))
                    }
                    placeholder="Carry the lantern home."
                    className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Usage notes
                </span>
                <textarea
                  rows={2}
                  value={wordDraft.notes}
                  onChange={(e) => setWordDraft((d) => ({...d, notes: e.target.value}))}
                  placeholder="Context, dialect differences, slang, or taboos..."
                  className="glass-input mt-1 w-full resize-none px-3 py-2 text-sm outline-none"
                />
              </label>

              <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={wordDraft.pinned}
                  onChange={(e) => setWordDraft((d) => ({...d, pinned: e.target.checked}))}
                  className="h-4 w-4 rounded accent-[#0071e3]"
                />
                Pin to top of dictionary
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setWordModalOpen(false)}
                className="glass-btn px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary px-5 py-2 text-xs font-medium">
                {editingWordId ? 'Save Word' : 'Add Word'}
              </button>
            </div>
          </form>
        </div>,
          document.body
        )}

      {/* Rule Editor Modal */}
      {ruleModalOpen && activeDict &&
        createPortal(
          <div
            className="animate-glass-backdrop fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
            onClick={() => setRuleModalOpen(false)}
          >
            <form
              onSubmit={handleSaveRule}
              onClick={(e) => e.stopPropagation()}
              className="animate-glass-modal max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/60 bg-white/95 p-6 shadow-2xl backdrop-blur-md dark:border-white/16 dark:bg-zinc-900/95"
            >
            <div className="flex items-center justify-between gap-3">
              <h3
                className="text-lg font-semibold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {editingRuleId ? 'Edit Language Rule' : 'New Language Rule'}
              </h3>
              <button
                type="button"
                onClick={() => setRuleModalOpen(false)}
                aria-label="Close"
                className="glass-icon-btn flex h-8 w-8 items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Rule title *
                </span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={ruleDraft.title}
                  onChange={(e) => setRuleDraft((d) => ({...d, title: e.target.value}))}
                  placeholder="e.g. Plurals take -ôr for living nouns"
                  className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Category
                  </span>
                  <select
                    value={ruleDraft.category}
                    onChange={(e) =>
                      setRuleDraft((d) => ({
                        ...d,
                        category: e.target.value as DictionaryRuleCategory,
                      }))
                    }
                    className="glass-input mt-1 w-full px-2.5 py-2 text-sm outline-none"
                  >
                    {RULE_CAT_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {RULE_CATEGORY_META[k].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Short formula / pattern
                  </span>
                  <input
                    type="text"
                    value={ruleDraft.pattern}
                    onChange={(e) => setRuleDraft((d) => ({...d, pattern: e.target.value}))}
                    placeholder="Noun + -ôr → Plural"
                    className="glass-input mt-1 w-full px-3 py-2 font-mono text-xs outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Explanation
                </span>
                <textarea
                  rows={3}
                  value={ruleDraft.description}
                  onChange={(e) => setRuleDraft((d) => ({...d, description: e.target.value}))}
                  placeholder="Explain when this rule applies, exceptions, and regional quirks..."
                  className="glass-input mt-1 w-full resize-none px-3 py-2 text-sm outline-none"
                />
              </label>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Examples
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRuleDraft((d) => ({
                        ...d,
                        examples: [...d.examples, {source: '', translation: ''}],
                      }))
                    }
                    className="text-xs font-medium text-[#0058B8] hover:underline dark:text-[#5AC8FA]"
                  >
                    + Add example
                  </button>
                </div>
                <div className="mt-1.5 space-y-2">
                  {ruleDraft.examples.map((ex, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={ex.source}
                        onChange={(e) =>
                          setRuleDraft((d) => ({
                            ...d,
                            examples: d.examples.map((row, idx) =>
                              idx === i ? {...row, source: e.target.value} : row
                            ),
                          }))
                        }
                        placeholder="solen → solenôr"
                        className="glass-input min-w-0 flex-1 px-2.5 py-1.5 text-xs outline-none"
                      />
                      <input
                        type="text"
                        value={ex.translation}
                        onChange={(e) =>
                          setRuleDraft((d) => ({
                            ...d,
                            examples: d.examples.map((row, idx) =>
                              idx === i ? {...row, translation: e.target.value} : row
                            ),
                          }))
                        }
                        placeholder="lantern → lanterns"
                        className="glass-input min-w-0 flex-1 px-2.5 py-1.5 text-xs outline-none"
                      />
                      {ruleDraft.examples.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setRuleDraft((d) => ({
                              ...d,
                              examples: d.examples.filter((_, idx) => idx !== i),
                            }))
                          }
                          aria-label="Remove example"
                          className="text-zinc-400 hover:text-rose-500"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={ruleDraft.pinned}
                  onChange={(e) => setRuleDraft((d) => ({...d, pinned: e.target.checked}))}
                  className="h-4 w-4 rounded accent-[#0071e3]"
                />
                Pin rule to top
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRuleModalOpen(false)}
                className="glass-btn px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary px-5 py-2 text-xs font-medium">
                {editingRuleId ? 'Save Rule' : 'Add Rule'}
              </button>
            </div>
          </form>
        </div>,
          document.body
        )}

      {/* Phrase Editor Modal */}
      {phraseModalOpen && activeDict &&
        createPortal(
          <div
            className="animate-glass-backdrop fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
            onClick={() => setPhraseModalOpen(false)}
          >
            <form
              onSubmit={handleSavePhrase}
              onClick={(e) => e.stopPropagation()}
              className="animate-glass-modal max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/60 bg-white/95 p-6 shadow-2xl backdrop-blur-md dark:border-white/16 dark:bg-zinc-900/95"
            >
            <div className="flex items-center justify-between gap-3">
              <h3
                className="text-lg font-semibold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {editingPhraseId ? 'Edit Phrase' : 'New Phrase'}
              </h3>
              <button
                type="button"
                onClick={() => setPhraseModalOpen(false)}
                aria-label="Close"
                className="glass-icon-btn flex h-8 w-8 items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Phrase in {activeDict.name} *
                </span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={phraseDraft.phrase}
                  onChange={(e) => setPhraseDraft((d) => ({...d, phrase: e.target.value}))}
                  placeholder="Solen an vaer."
                  className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Pronunciation
                </span>
                <input
                  type="text"
                  value={phraseDraft.pronunciation}
                  onChange={(e) =>
                    setPhraseDraft((d) => ({...d, pronunciation: e.target.value}))
                  }
                  placeholder="SOH-len ahn VAH-ehr"
                  className="glass-input mt-1 w-full px-3 py-2 font-mono text-sm outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Translation *
                </span>
                <input
                  type="text"
                  required
                  value={phraseDraft.translation}
                  onChange={(e) => setPhraseDraft((d) => ({...d, translation: e.target.value}))}
                  placeholder="Light guide you home."
                  className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Literal translation
                </span>
                <input
                  type="text"
                  value={phraseDraft.literal}
                  onChange={(e) => setPhraseDraft((d) => ({...d, literal: e.target.value}))}
                  placeholder="lantern toward hearth"
                  className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  When it’s used
                </span>
                <input
                  type="text"
                  value={phraseDraft.context}
                  onChange={(e) => setPhraseDraft((d) => ({...d, context: e.target.value}))}
                  placeholder="Traditional farewell spoken at dusk"
                  className="glass-input mt-1 w-full px-3 py-2 text-sm outline-none"
                />
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPhraseModalOpen(false)}
                className="glass-btn px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary px-5 py-2 text-xs font-medium">
                {editingPhraseId ? 'Save Phrase' : 'Add Phrase'}
              </button>
            </div>
          </form>
        </div>,
          document.body
        )}
    </div>
  );
}
