import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowUpRight,
  BookA,
  Check,
  Copy,
  FlaskConical,
  Search,
  Users,
  X,
} from 'lucide-react';
import type {CharacterProfile, WorldEntry} from '../types.ts';
import {
  DICTIONARIES_UPDATED_EVENT,
  getDictionariesForProject,
  PART_OF_SPEECH_META,
  type WorldDictionary,
} from '../utils/dictionaries.ts';

interface InlineLookupPanelProps {
  open: boolean;
  projectId: string;
  initialQuery?: string;
  characters: CharacterProfile[];
  worldEntries: WorldEntry[];
  onClose: () => void;
  onOpenCharacter: (id: string) => void;
  onOpenWorldEntry: (id: string) => void;
  onOpenDictionaries: () => void;
}

export function InlineLookupPanel({
  open,
  projectId,
  initialQuery = '',
  characters,
  worldEntries,
  onClose,
  onOpenCharacter,
  onOpenWorldEntry,
  onOpenDictionaries,
}: InlineLookupPanelProps) {
  const [query, setQuery] = useState(initialQuery);
  const [tab, setTab] = useState<'all' | 'dict' | 'lore'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dictionaries, setDictionaries] = useState<WorldDictionary[]>(() =>
    getDictionariesForProject(projectId, true)
  );
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const refresh = () => {
      setDictionaries(getDictionariesForProject(projectId, true));
    };
    refresh();
    window.addEventListener(DICTIONARIES_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(DICTIONARIES_UPDATED_EVENT, refresh);
  }, [projectId]);

  useEffect(() => {
    if (!open) return;
    if (initialQuery) setQuery(initialQuery);
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open, initialQuery]);

  const dictMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: Array<{
      id: string;
      lang: string;
      langColor: string;
      term: string;
      pronunciation?: string;
      pos: string;
      meaning: string;
      literal?: string;
      score: number;
    }> = [];

    for (const dict of dictionaries) {
      for (const w of dict.words) {
        const termL = w.term.toLowerCase();
        const meanL = w.meaning.toLowerCase();
        const litL = (w.literal ?? '').toLowerCase();
        const pronL = (w.pronunciation ?? '').toLowerCase();
        const tagsL = (w.tags ?? []).join(' ').toLowerCase();

        let score = 0;
        if (!q) {
          score = w.pinned ? 10 : 1;
        } else if (termL === q) {
          score = 100;
        } else if (termL.startsWith(q)) {
          score = 80;
        } else if (termL.includes(q)) {
          score = 60;
        } else if (meanL.includes(q)) {
          score = 50;
        } else if (pronL.includes(q) || litL.includes(q) || tagsL.includes(q)) {
          score = 35;
        }
        if (score <= 0) continue;

        out.push({
          id: `${dict.id}:${w.id}`,
          lang: dict.name,
          langColor: dict.color,
          term: w.term,
          pronunciation: w.pronunciation,
          pos: PART_OF_SPEECH_META[w.pos]?.short ?? w.pos,
          meaning: w.meaning,
          literal: w.literal,
          score,
        });
      }
    }

    return out
      .sort((a, b) => b.score - a.score || a.term.localeCompare(b.term))
      .slice(0, 24);
  }, [dictionaries, query]);

  const loreMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const chars = characters
      .map((c) => {
        const nameL = c.name.toLowerCase();
        const aliasL = (c.alias ?? '').toLowerCase();
        const detail = [c.role, c.faction, c.species, c.occupation].filter(Boolean).join(' · ');
        const hay = `${nameL} ${aliasL} ${detail.toLowerCase()} ${(c.personality ?? '').toLowerCase()}`;
        let score = !q ? (c.pinned ? 10 : 1) : 0;
        if (q) {
          if (nameL === q || aliasL === q) score = 100;
          else if (nameL.startsWith(q) || aliasL.startsWith(q)) score = 80;
          else if (nameL.includes(q) || aliasL.includes(q)) score = 60;
          else if (hay.includes(q)) score = 35;
        }
        return {
          kind: 'character' as const,
          id: c.id,
          title: c.name,
          subtitle: detail || 'Character',
          snippet: c.appearance || c.personality || c.goals || '',
          score,
        };
      })
      .filter((x) => x.score > 0);

    const worlds = worldEntries
      .map((w) => {
        const nameL = w.name.toLowerCase();
        const kindLabel = [w.kind, w.subtype].filter(Boolean).join(' · ');
        const detail = [kindLabel, w.summary].filter(Boolean).join(' · ');
        const hay = `${nameL} ${detail.toLowerCase()} ${(w.tags ?? []).join(' ').toLowerCase()}`;
        let score = !q ? (w.pinned ? 10 : 1) : 0;
        if (q) {
          if (nameL === q) score = 100;
          else if (nameL.startsWith(q)) score = 80;
          else if (nameL.includes(q)) score = 60;
          else if (hay.includes(q)) score = 35;
        }
        return {
          kind: 'world' as const,
          id: w.id,
          title: w.name,
          subtitle: kindLabel || 'World Entry',
          snippet: w.summary || '',
          score,
        };
      })
      .filter((x) => x.score > 0);

    return [...chars, ...worlds]
      .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
      .slice(0, 20);
  }, [characters, worldEntries, query]);

  if (!open) return null;

  const showDict = tab === 'all' || tab === 'dict';
  const showLore = tab === 'all' || tab === 'lore';
  const hasAny =
    (showDict && dictMatches.length > 0) || (showLore && loreMatches.length > 0);

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400);
  };

  return (
    <div
      role="dialog"
      aria-label="Quick dictionary and lore lookup"
      className="animate-glass-modal fixed inset-x-3 bottom-3 z-50 flex max-h-[62dvh] flex-col overflow-hidden rounded-2xl border border-zinc-900/12 bg-white/95 shadow-2xl backdrop-blur-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:max-h-[70vh] sm:w-[360px] dark:border-white/15 dark:bg-zinc-900/95"
    >
      <div className="flex items-center justify-between gap-2 border-b border-zinc-900/8 px-3.5 py-2.5 dark:border-white/10">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-50">
          <BookA className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#5AC8FA]" />
          Quick Lookup
          <span className="hidden rounded bg-zinc-900/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 sm:inline dark:bg-white/[0.08] dark:text-zinc-400">
            Alt+L
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onOpenDictionaries();
              onClose();
            }}
            className="rounded-full px-2 py-0.5 text-[10.5px] font-medium text-[#0058B8] hover:bg-[#007AFF]/10 dark:text-[#5AC8FA] dark:hover:bg-[#5AC8FA]/15"
          >
            Dictionaries
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick lookup"
            className="glass-icon-btn h-6 w-6"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="shrink-0 space-y-2 border-b border-zinc-900/8 px-3.5 py-2.5 dark:border-white/10">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
            }}
            placeholder="Word, meaning, character, or lore..."
            className="glass-input w-full py-1.5 pl-8 pr-7 text-xs text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear lookup search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 text-[11px]">
          {(
            [
              ['all', `All (${dictMatches.length + loreMatches.length})`],
              ['dict', `Words (${dictMatches.length})`],
              ['lore', `Lore (${loreMatches.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-full px-2.5 py-0.5 font-medium transition-colors ${
                tab === id
                  ? 'bg-[#007AFF] text-white'
                  : 'bg-zinc-900/[0.05] text-zinc-600 hover:text-zinc-900 dark:bg-white/[0.07] dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
        {!hasAny && (
          <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            No matching words, characters, or world entries.
          </p>
        )}

        {showDict && dictMatches.length > 0 && (
          <div className="space-y-1.5">
            {tab === 'all' && (
              <div className="text-[10.5px] font-semibold text-zinc-500 dark:text-zinc-400">
                World Dictionaries
              </div>
            )}
            {dictMatches.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-zinc-900/8 bg-zinc-900/[0.025] px-3 py-2 dark:border-white/10 dark:bg-white/[0.04]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                        {m.term}
                      </span>
                      {m.pronunciation && (
                        <span className="text-[10.5px] italic text-zinc-500 dark:text-zinc-400">
                          /{m.pronunciation}/
                        </span>
                      )}
                      <span className="text-[10px] font-medium text-[#0058B8] dark:text-[#5AC8FA]">
                        {m.pos}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-400">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{backgroundColor: m.langColor}}
                      />
                      {m.lang}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(m.id, m.term)}
                    title="Copy word"
                    aria-label={`Copy ${m.term}`}
                    className="glass-icon-btn h-6 w-6 shrink-0"
                  >
                    {copiedId === m.id ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
                <p className="mt-1 text-[11.5px] leading-snug text-zinc-700 dark:text-zinc-200">
                  {m.meaning}
                </p>
                {m.literal && (
                  <p className="mt-0.5 text-[10.5px] italic text-zinc-500 dark:text-zinc-400">
                    lit. “{m.literal}”
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {showLore && loreMatches.length > 0 && (
          <div className="space-y-1.5">
            {tab === 'all' && (
              <div className="text-[10.5px] font-semibold text-zinc-500 dark:text-zinc-400">
                Characters & Lore
              </div>
            )}
            {loreMatches.map((item) => (
              <button
                key={`${item.kind}-${item.id}`}
                type="button"
                onClick={() => {
                  if (item.kind === 'character') onOpenCharacter(item.id);
                  else onOpenWorldEntry(item.id);
                  onClose();
                }}
                className="flex w-full items-start justify-between gap-2 rounded-xl border border-zinc-900/8 bg-zinc-900/[0.025] px-3 py-2 text-left transition-colors hover:bg-zinc-900/[0.06] dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.09]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {item.kind === 'character' ? (
                      <Users className="h-3 w-3 shrink-0 text-violet-500 dark:text-violet-400" />
                    ) : (
                      <FlaskConical className="h-3 w-3 shrink-0 text-emerald-500 dark:text-emerald-400" />
                    )}
                    <span className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                      {item.title}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                    {item.subtitle}
                  </div>
                  {item.snippet && (
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-600 dark:text-zinc-300">
                      {item.snippet}
                    </p>
                  )}
                </div>
                <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
