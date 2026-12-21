import {useMemo, useState} from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  ExternalLink,
  Gauge,
  Link2Off,
  Users,
  X,
} from 'lucide-react';
import type {CharacterProfile, MindMap, StoryMap, Timeline, WorldEntry} from '../types.ts';
import {countWordStats, stripHtml, type FlatNoteRef} from '../utils/storage.ts';

interface DiagnosticsModalProps {
  open: boolean;
  notes: FlatNoteRef[];
  characters: CharacterProfile[];
  worldEntries: WorldEntry[];
  timelines: Timeline[];
  maps: StoryMap[];
  mindMaps: MindMap[];
  activeFileId: string | null;
  onOpenNote: (fileId: string) => void;
  onOpenCharacter: (charId: string) => void;
  onOpenWorldEntry: (entryId: string) => void;
  onClose: () => void;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'was', 'were', 'are', 'but', 'not', 'you', 'all', 'can',
  'her', 'him', 'his', 'she', 'they', 'them', 'their', 'this', 'from', 'have', 'has', 'had',
  'one', 'our', 'out', 'day', 'get', 'who', 'did', 'its', 'may', 'new', 'now', 'old', 'see',
  'two', 'way', 'would', 'could', 'should', 'into', 'than', 'then', 'there', 'when', 'where',
  'which', 'while', 'about', 'after', 'again', 'back', 'been', 'before', 'down', 'even',
  'from', 'here', 'just', 'like', 'look', 'more', 'most', 'much', 'must', 'only', 'over',
  'said', 'some', 'still', 'such', 'take', 'time', 'very', 'well', 'went', 'what', 'will',
  'your', 'also', 'around', 'away', 'because', 'between', 'both', 'come', 'came', 'does',
  'each', 'every', 'eyes', 'felt', 'first', 'good', 'hand', 'head', 'how', 'know', 'knew',
  'last', 'left', 'life', 'little', 'long', 'made', 'make', 'many', 'mind', 'never', 'next',
  'night', 'nothing', 'once', 'other', 'own', 'right', 'room', 'same', 'side', 'something',
  'think', 'thought', 'through', 'under', 'until', 'upon', 'want', 'wanted', 'without', 'word',
]);

function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (clean.length <= 3) return 1;
  const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return groups ? Math.max(1, groups.length) : 1;
}

function analyzeChapter(content: string) {
  const plain = stripHtml(content).replace(/\s+/g, ' ').trim();
  const words = countWordStats(content).words;
  const wordTokens = plain.match(/[A-Za-z'’]+/g) ?? [];
  const sentences = plain
    .split(/[.!?]+(?:\s|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
  const sentenceCount = Math.max(1, sentences.length);
  const avgSentenceLen = words > 0 ? Number((words / sentenceCount).toFixed(1)) : 0;

  // Sentence length pacing buckets
  let shortCount = 0;
  let medCount = 0;
  let longCount = 0;
  for (const s of sentences) {
    const wc = (s.match(/\S+/g) ?? []).length;
    if (wc <= 10) shortCount += 1;
    else if (wc <= 22) medCount += 1;
    else longCount += 1;
  }

  // Dialogue ratio heuristic (text inside straight or curly double quotes)
  const quotedMatches = plain.match(/["“][^"”]{1,800}["”]/g) ?? [];
  const dialogueWords = quotedMatches.reduce(
    (acc, q) => acc + (q.match(/\S+/g) ?? []).length,
    0
  );
  const dialoguePct = words > 0 ? Math.min(100, Math.round((dialogueWords / words) * 100)) : 0;

  // Flesch Reading Ease approximation
  const totalSyllables = wordTokens.reduce((acc, w) => acc + countSyllables(w), 0);
  const flesch =
    words >= 15
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(206.835 - 1.015 * (words / sentenceCount) - 84.6 * (totalSyllables / Math.max(1, wordTokens.length)))
          )
        )
      : null;

  // Top overused words (length >= 4, excluding stop words)
  const freq = new Map<string, number>();
  for (const w of wordTokens) {
    const low = w.toLowerCase().replace(/^['’]+|['’]+$/g, '');
    if (low.length < 4 || STOP_WORDS.has(low)) continue;
    freq.set(low, (freq.get(low) ?? 0) + 1);
  }
  const overused = Array.from(freq.entries())
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);

  return {
    words,
    readingMin: Math.max(1, Math.ceil(words / 238)),
    sentenceCount: sentences.length,
    avgSentenceLen,
    shortPct: sentences.length ? Math.round((shortCount / sentences.length) * 100) : 0,
    medPct: sentences.length ? Math.round((medCount / sentences.length) * 100) : 0,
    longPct: sentences.length ? Math.round((longCount / sentences.length) * 100) : 0,
    dialoguePct,
    flesch,
    overused,
  };
}

function readabilityBand(score: number | null): {label: string; tone: string} {
  if (score === null) return {label: 'Too short', tone: 'text-zinc-500'};
  if (score >= 70) return {label: 'Crisp & Breezy', tone: 'text-emerald-600 dark:text-emerald-400'};
  if (score >= 55) return {label: 'Standard Fiction', tone: 'text-[#0058B8] dark:text-[#5AC8FA]'};
  if (score >= 40) return {label: 'Dense Literary', tone: 'text-amber-600 dark:text-amber-400'};
  return {label: 'Very Heavy', tone: 'text-rose-600 dark:text-rose-400'};
}

export function DiagnosticsModal({
  open,
  notes,
  characters,
  worldEntries,
  timelines,
  maps,
  mindMaps,
  activeFileId,
  onOpenNote,
  onOpenCharacter,
  onOpenWorldEntry,
  onClose,
}: DiagnosticsModalProps) {
  const [tab, setTab] = useState<'continuity' | 'readability'>('continuity');
  const [selectedNoteId, setSelectedNoteId] = useState<string>(activeFileId ?? notes[0]?.id ?? '');

  const effectiveNoteId = notes.some((n) => n.id === selectedNoteId)
    ? selectedNoteId
    : activeFileId && notes.some((n) => n.id === activeFileId)
      ? activeFileId
      : notes[0]?.id ?? '';

  const continuity = useMemo(() => {
    const noteIds = new Set(notes.map((n) => n.id));
    const charIds = new Set(characters.map((c) => c.id));
    const worldIds = new Set(worldEntries.map((w) => w.id));
    const mapIds = new Set(maps.map((m) => m.id));
    const timelineIds = new Set(timelines.map((t) => t.id));
    const mindMapIds = new Set(mindMaps.map((mm) => mm.id));

    const brokenLinks: Array<{noteId: string; noteName: string; kind: string; text: string}> = [];
    const referencedCharIds = new Set<string>();
    const referencedWorldIds = new Set<string>();

    const parser = new DOMParser();
    const allPlainTexts = notes.map((n) => stripHtml(n.node.content || '').toLowerCase()).join('\n');

    for (const ref of notes) {
      if (ref.node.povCharacterId) {
        if (!charIds.has(ref.node.povCharacterId)) {
          brokenLinks.push({
            noteId: ref.id,
            noteName: ref.name,
            kind: 'POV',
            text: 'Missing POV character reference',
          });
        } else {
          referencedCharIds.add(ref.node.povCharacterId);
        }
      }
      const doc = parser.parseFromString(ref.node.content || '', 'text/html');
      doc.querySelectorAll('a[data-lore-type], a[data-note-link]').forEach((a) => {
        const type = a.getAttribute('data-lore-type') || (a.getAttribute('data-note-link') ? 'note' : '');
        const id = a.getAttribute('data-lore-id') || a.getAttribute('data-note-link') || '';
        const text = a.textContent?.trim() || 'link';
        if (type === 'note' && !noteIds.has(id)) {
          brokenLinks.push({noteId: ref.id, noteName: ref.name, kind: 'Note', text});
        } else if (type === 'character') {
          if (!charIds.has(id)) brokenLinks.push({noteId: ref.id, noteName: ref.name, kind: 'Character', text});
          else referencedCharIds.add(id);
        } else if (type === 'world') {
          if (!worldIds.has(id)) brokenLinks.push({noteId: ref.id, noteName: ref.name, kind: 'World DB', text});
          else referencedWorldIds.add(id);
        } else if ((type === 'map' || type === 'pin') && !mapIds.has(id)) {
          brokenLinks.push({noteId: ref.id, noteName: ref.name, kind: 'Map', text});
        } else if ((type === 'timeline' || type === 'event') && !timelineIds.has(id)) {
          brokenLinks.push({noteId: ref.id, noteName: ref.name, kind: 'Timeline', text});
        } else if (type === 'mindmap' && !mindMapIds.has(id)) {
          brokenLinks.push({noteId: ref.id, noteName: ref.name, kind: 'Mind Map', text});
        }
      });
    }

    // Track mentions inside timelines, maps, mind maps too
    for (const tl of timelines) {
      for (const ev of tl.events) {
        ev.characterIds.forEach((cid) => referencedCharIds.add(cid));
      }
    }
    for (const mp of maps) {
      mp.tokens.forEach((t) => referencedCharIds.add(t.characterId));
      mp.paths.forEach((p) => {
        if (p.characterId) referencedCharIds.add(p.characterId);
        (p.travelerIds ?? []).forEach((tid) => referencedCharIds.add(tid));
      });
      mp.locations.forEach((l) => {
        if (l.linkedWorldEntryId) referencedWorldIds.add(l.linkedWorldEntryId);
      });
      (mp.regions ?? []).forEach((r) => {
        if (r.linkedWorldEntryId) referencedWorldIds.add(r.linkedWorldEntryId);
      });
    }
    for (const mm of mindMaps) {
      mm.nodes.forEach((n) => {
        if (n.linkedCharacterId) referencedCharIds.add(n.linkedCharacterId);
        if (n.linkedWorldEntryId) referencedWorldIds.add(n.linkedWorldEntryId);
      });
    }

    const unusedCharacters = characters.filter((c) => {
      if (referencedCharIds.has(c.id)) return false;
      const nm = c.name.trim().toLowerCase();
      if (nm.length >= 2 && allPlainTexts.includes(nm)) return false;
      return true;
    });

    const unusedWorld = worldEntries.filter((w) => {
      if (referencedWorldIds.has(w.id)) return false;
      const nm = w.name.trim().toLowerCase();
      if (nm.length >= 2 && allPlainTexts.includes(nm)) return false;
      return true;
    });

    const incompleteChapters = notes.filter(
      (n) => !n.node.status || !n.node.synopsis?.trim()
    );

    return {brokenLinks, unusedCharacters, unusedWorld, incompleteChapters};
  }, [notes, characters, worldEntries, timelines, maps, mindMaps]);

  const readability = useMemo(() => {
    const ref = notes.find((n) => n.id === effectiveNoteId);
    if (!ref) return null;
    return {ref, stats: analyzeChapter(ref.node.content || '')};
  }, [notes, effectiveNoteId]);

  if (!open) return null;

  const totalIssues =
    continuity.brokenLinks.length +
    continuity.unusedCharacters.length +
    continuity.unusedWorld.length;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Continuity and Readability Diagnostics"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-white/55 bg-white/94 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-900/95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-900/10 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <BookOpenCheck className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Book Diagnostics
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Continuity checks, broken links, pacing &amp; readability
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-xl bg-zinc-900/[0.06] p-0.5 text-xs dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setTab('continuity')}
                className={`rounded-lg px-3 py-1 font-medium transition ${
                  tab === 'continuity'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Continuity {totalIssues > 0 ? `(${totalIssues})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setTab('readability')}
                className={`rounded-lg px-3 py-1 font-medium transition ${
                  tab === 'readability'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Readability
              </button>
            </div>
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

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {tab === 'continuity' ? (
            <div className="space-y-5">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                    Broken Links
                  </div>
                  <div className={`mt-1 text-xl font-bold tabular-nums ${continuity.brokenLinks.length ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {continuity.brokenLinks.length}
                  </div>
                </div>
                <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                    Unused Cast
                  </div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {continuity.unusedCharacters.length}
                  </div>
                </div>
                <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                    Unused Lore
                  </div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {continuity.unusedWorld.length}
                  </div>
                </div>
                <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                    Missing Meta
                  </div>
                  <div className="mt-1 text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {continuity.incompleteChapters.length}
                  </div>
                </div>
              </div>

              {/* Broken Links */}
              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300">
                  <Link2Off className="h-3.5 w-3.5 text-rose-500" />
                  Broken Links ({continuity.brokenLinks.length})
                </h3>
                {continuity.brokenLinks.length === 0 ? (
                  <p className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    No broken lore links or missing POV references found across your notes.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {continuity.brokenLinks.map((bl, idx) => (
                      <li
                        key={`${bl.noteId}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/25 bg-rose-500/[0.06] px-3.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-50">
                            {bl.noteName}
                          </span>
                          <span className="mx-1.5 text-zinc-400">·</span>
                          <span className="text-rose-700 dark:text-rose-300">
                            Missing {bl.kind}: &ldquo;{bl.text}&rdquo;
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onOpenNote(bl.noteId);
                            onClose();
                          }}
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#007AFF] hover:underline"
                        >
                          Fix <ExternalLink className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Unused Characters */}
              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300">
                  <Users className="h-3.5 w-3.5 text-violet-500" />
                  Unreferenced Characters ({continuity.unusedCharacters.length})
                </h3>
                {continuity.unusedCharacters.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Every character appears in at least one note, timeline, map, or mind map.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {continuity.unusedCharacters.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onOpenCharacter(c.id);
                          onClose();
                        }}
                        className="rounded-lg border border-zinc-900/12 bg-white/75 px-2.5 py-1 text-xs font-medium text-zinc-800 hover:border-[#007AFF] hover:text-[#0058B8] dark:border-white/12 dark:bg-zinc-800/70 dark:text-zinc-200"
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Unused World DB entries */}
              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  Unreferenced World DB Entries ({continuity.unusedWorld.length})
                </h3>
                {continuity.unusedWorld.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Every World DB entry is referenced somewhere in your book.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {continuity.unusedWorld.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          onOpenWorldEntry(w.id);
                          onClose();
                        }}
                        className="rounded-lg border border-zinc-900/12 bg-white/75 px-2.5 py-1 text-xs font-medium text-zinc-800 hover:border-[#007AFF] hover:text-[#0058B8] dark:border-white/12 dark:bg-zinc-800/70 dark:text-zinc-200"
                      >
                        {w.name} <span className="text-zinc-400">({w.kind})</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  <Gauge className="h-3.5 w-3.5 text-[#007AFF]" />
                  Chapter:
                  <select
                    value={effectiveNoteId}
                    onChange={(e) => setSelectedNoteId(e.target.value)}
                    className="glass-input max-w-xs px-2.5 py-1.5 text-xs font-medium outline-none"
                  >
                    {notes.map((n) => (
                      <option key={n.id} value={n.id} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                        {n.name}
                      </option>
                    ))}
                  </select>
                </label>
                {readability && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenNote(readability.ref.id);
                      onClose();
                    }}
                    className="glass-btn px-3 py-1 text-xs"
                  >
                    Open Chapter
                  </button>
                )}
              </div>

              {readability ? (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                        Readability
                      </div>
                      <div className={`mt-1 text-xl font-bold tabular-nums ${readabilityBand(readability.stats.flesch).tone}`}>
                        {readability.stats.flesch ?? '—'}
                      </div>
                      <div className="text-[10.5px] text-zinc-500">
                        {readabilityBand(readability.stats.flesch).label}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                        Avg Sentence
                      </div>
                      <div className="mt-1 text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                        {readability.stats.avgSentenceLen}
                      </div>
                      <div className="text-[10.5px] text-zinc-500">words / sentence</div>
                    </div>
                    <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                        Dialogue
                      </div>
                      <div className="mt-1 text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                        {readability.stats.dialoguePct}%
                      </div>
                      <div className="text-[10.5px] text-zinc-500">estimated share</div>
                    </div>
                    <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-3 dark:border-white/10 dark:bg-zinc-800/50">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                        Read Time
                      </div>
                      <div className="mt-1 text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                        {readability.stats.readingMin}m
                      </div>
                      <div className="text-[10.5px] text-zinc-500 tabular-nums">
                        {readability.stats.words.toLocaleString()} words
                      </div>
                    </div>
                  </div>

                  {/* Sentence Pacing Bar */}
                  <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-4 dark:border-white/10 dark:bg-zinc-800/50">
                    <div className="mb-2 flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      <span>Sentence Pacing Rhythm</span>
                      <span className="text-[11px] font-normal text-zinc-500">
                        {readability.stats.sentenceCount} sentences
                      </span>
                    </div>
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-900/10 dark:bg-white/10">
                      <div
                        className="h-full bg-emerald-500"
                        style={{width: `${readability.stats.shortPct}%`}}
                        title={`Short (≤10 words): ${readability.stats.shortPct}%`}
                      />
                      <div
                        className="h-full bg-[#007AFF]"
                        style={{width: `${readability.stats.medPct}%`}}
                        title={`Medium (11–22 words): ${readability.stats.medPct}%`}
                      />
                      <div
                        className="h-full bg-amber-500"
                        style={{width: `${readability.stats.longPct}%`}}
                        title={`Long (23+ words): ${readability.stats.longPct}%`}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-zinc-600 dark:text-zinc-300">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                        Punchy (≤10w): {readability.stats.shortPct}%
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#007AFF]" />
                        Balanced (11–22w): {readability.stats.medPct}%
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                        Flowing (23+w): {readability.stats.longPct}%
                      </span>
                    </div>
                  </div>

                  {/* Overused Words */}
                  <div className="rounded-2xl border border-zinc-900/10 bg-white/70 p-4 dark:border-white/10 dark:bg-zinc-800/50">
                    <h3 className="mb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      Most Repeated Words (3+ times)
                    </h3>
                    {readability.stats.overused.length === 0 ? (
                      <p className="text-xs text-zinc-500">
                        No noticeably repeated content words yet in this chapter.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {readability.stats.overused.map(([word, count]) => (
                          <span
                            key={word}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-900/10 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 dark:border-white/10 dark:bg-zinc-900/70 dark:text-zinc-200"
                          >
                            {word}
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 tabular-nums dark:text-amber-300">
                              {count}×
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <p className="py-10 text-center text-sm text-zinc-500">
                  Add a chapter note to analyze readability and pacing.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
