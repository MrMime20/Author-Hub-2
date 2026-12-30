import {BookOpen, ExternalLink, FileText, Sparkles, X} from 'lucide-react';
import type {WorldEntry} from '../types.ts';
import {getImageFrameStyle} from '../utils/imageFrame.ts';
import {countWordStats, stripHtml, type FlatNoteRef} from '../utils/storage.ts';

export interface PinChapterMatch {
  note: FlatNoteRef;
  isManual: boolean;
  mentions: number;
  snippet: string;
  wordCount: number;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractSnippet(plain: string, term: string): string {
  if (!plain) return '';
  if (!term) return plain.slice(0, 120).trim();
  const idx = plain.toLowerCase().indexOf(term.toLowerCase());
  if (idx < 0) return plain.slice(0, 120).trim();
  const start = Math.max(0, idx - 42);
  const end = Math.min(plain.length, idx + term.length + 72);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < plain.length ? '…' : '';
  return `${prefix}${plain.slice(start, end).trim()}${suffix}`;
}

export function findChaptersForMapPin(
  pinName: string,
  linkedNoteIds: string[] | undefined,
  linkedWorldEntry: WorldEntry | undefined,
  notes: FlatNoteRef[]
): PinChapterMatch[] {
  if (notes.length === 0) return [];
  const manualSet = new Set(linkedNoteIds ?? []);
  const terms = Array.from(
    new Set(
      [pinName.trim(), linkedWorldEntry?.name?.trim() ?? '']
        .filter((t) => t.length >= 3)
        .sort((a, b) => b.length - a.length)
    )
  );
  const regexes = terms.map((t) => ({
    term: t,
    re: new RegExp(`\\b${escapeRegExp(t)}\\b`, 'gi'),
  }));

  const results: PinChapterMatch[] = [];
  for (const n of notes) {
    const isManual = manualSet.has(n.node.id);
    const plain = stripHtml(n.node.content || '');
    let mentions = 0;
    let firstTerm = terms[0] ?? '';

    for (const {term, re} of regexes) {
      re.lastIndex = 0;
      const matches = plain.match(re);
      if (matches && matches.length > 0) {
        if (mentions === 0) firstTerm = term;
        mentions += matches.length;
      }
    }

    if (isManual || mentions > 0) {
      results.push({
        note: n,
        isManual,
        mentions,
        snippet: extractSnippet(plain, mentions > 0 ? firstTerm : ''),
        wordCount: countWordStats(plain).words,
      });
    }
  }

  return results.sort((a, b) => {
    if (a.isManual !== b.isManual) return a.isManual ? -1 : 1;
    return b.mentions - a.mentions;
  });
}

interface InlineLoreCardProps {
  entry: WorldEntry;
  compact?: boolean;
  onOpen?: (entryId: string) => void;
}

export function InlineLorePreviewCard({entry, compact = false, onOpen}: InlineLoreCardProps) {
  return (
    <div className="rounded-xl border border-zinc-900/10 bg-white/75 p-2.5 dark:border-white/12 dark:bg-white/[0.06]">
      <div className="flex items-start gap-2.5">
        {entry.imageUrl ? (
          <img
            src={entry.imageUrl}
            alt={entry.name}
            style={getImageFrameStyle(entry.imageFrame)}
            className={`${
              compact ? 'h-10 w-10' : 'h-12 w-12'
            } shrink-0 rounded-lg border border-white/50 object-cover shadow-sm dark:border-white/15`}
          />
        ) : (
          <span
            className={`${
              compact ? 'h-10 w-10' : 'h-12 w-12'
            } flex shrink-0 items-center justify-center rounded-lg text-white shadow-sm`}
            style={{backgroundColor: entry.color}}
          >
            <Sparkles className="h-4 w-4" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1.5">
            <div className="min-w-0">
              <div className="truncate text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-50">
                {entry.name}
              </div>
              <div className="flex flex-wrap items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                <span className="capitalize">{entry.kind}</span>
                {entry.subtype && (
                  <>
                    <span>·</span>
                    <span>{entry.subtype}</span>
                  </>
                )}
                {entry.rarity && (
                  <>
                    <span>·</span>
                    <span>{entry.rarity}</span>
                  </>
                )}
              </div>
            </div>
            {onOpen && (
              <button
                type="button"
                onClick={() => onOpen(entry.id)}
                title="Open in World DB"
                aria-label="Open linked World DB entry"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-900/8 hover:text-[#007AFF] dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-[#5AC8FA]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {entry.summary && (
            <p className="mt-1 line-clamp-2 text-[10.5px] leading-snug text-zinc-600 dark:text-zinc-300">
              {entry.summary}
            </p>
          )}
          {!compact && entry.tags.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {entry.tags.slice(0, 4).map((t) => (
                <span
                  key={t}
                  className="rounded-md bg-zinc-900/[0.06] px-1.5 py-0.5 text-[9.5px] font-medium text-zinc-600 dark:bg-white/[0.09] dark:text-zinc-300"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface FloatingMapPinCardProps {
  title: string;
  subtitle?: string;
  color: string;
  notes?: string;
  linkedEntry?: WorldEntry;
  chapters: PinChapterMatch[];
  onOpenWorldEntry?: (entryId: string) => void;
  onOpenNote?: (noteId: string) => void;
  onClose?: () => void;
}

export function FloatingMapPinPreviewCard({
  title,
  subtitle,
  color,
  notes,
  linkedEntry,
  chapters,
  onOpenWorldEntry,
  onOpenNote,
  onClose,
}: FloatingMapPinCardProps) {
  return (
    <div
      className="w-[290px] max-w-[calc(100vw-2rem)] rounded-2xl border border-zinc-900/12 bg-white/95 p-3 shadow-2xl backdrop-blur-md dark:border-white/15 dark:bg-zinc-900/95"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/80"
            style={{backgroundColor: color}}
          />
          <div className="min-w-0">
            <h4 className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-50">
              {title}
            </h4>
            {subtitle && (
              <p className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pin preview"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-900/8 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {notes && (
        <p className="mt-2 line-clamp-2 text-[10.5px] leading-snug text-zinc-600 dark:text-zinc-300">
          {notes}
        </p>
      )}

      {linkedEntry && (
        <div className="mt-2.5">
          <div className="mb-1 flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-wider text-zinc-400">
            <Sparkles className="h-2.5 w-2.5" />
            Linked Lore
          </div>
          <InlineLorePreviewCard entry={linkedEntry} compact onOpen={onOpenWorldEntry} />
        </div>
      )}

      {chapters.length > 0 && (
        <div className="mt-2.5">
          <div className="mb-1 flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-wider text-zinc-400">
            <BookOpen className="h-2.5 w-2.5" />
            Chapters ({chapters.length})
          </div>
          <div className="max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
            {chapters.slice(0, 4).map((m) => (
              <button
                key={m.note.node.id}
                type="button"
                onClick={() => onOpenNote?.(m.note.node.id)}
                disabled={!onOpenNote}
                className="w-full rounded-xl border border-zinc-900/8 bg-zinc-900/[0.025] px-2.5 py-1.5 text-left transition-colors hover:border-[#007AFF]/40 hover:bg-[#007AFF]/[0.06] disabled:cursor-default dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-[#5AC8FA]/40 dark:hover:bg-[#5AC8FA]/10"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
                    <FileText className="h-3 w-3 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]" />
                    <span className="truncate">{m.note.node.name}</span>
                  </span>
                  <span className="shrink-0 text-[9.5px] tabular-nums text-zinc-500 dark:text-zinc-400">
                    {m.isManual
                      ? m.mentions > 0
                        ? `Linked · ${m.mentions}×`
                        : 'Linked'
                      : `${m.mentions}×`}
                  </span>
                </div>
                {m.snippet && (
                  <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-zinc-500 dark:text-zinc-400">
                    {m.snippet}
                  </p>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
