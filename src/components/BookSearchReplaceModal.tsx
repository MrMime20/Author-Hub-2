import {useMemo, useState} from 'react';
import {Check, Replace, Search, X} from 'lucide-react';
import {stripHtml, type FlatNoteRef} from '../utils/storage.ts';

interface BookSearchReplaceModalProps {
  open: boolean;
  notes: FlatNoteRef[];
  onClose: () => void;
  onReplaceInNotes: (
    updates: Array<{fileId: string; newContent: string; count: number}>,
    findTerm: string,
    replaceTerm: string
  ) => void;
  onOpenNote: (fileId: string) => void;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Safely replace occurrences inside text nodes of an HTML string
 * so HTML tags, attributes, and lore-link URLs are never corrupted.
 */
function replaceInHtmlTextNodes(
  html: string,
  regex: RegExp,
  replacement: string
): {html: string; count: number} {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  let count = 0;

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.nodeValue ?? '';
      if (!text) return;
      const next = text.replace(regex, (match) => {
        count += 1;
        return replacement === '$&' ? match : replacement;
      });
      if (next !== text) node.nodeValue = next;
      return;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      const tag = (node as Element).tagName.toUpperCase();
      if (tag === 'SCRIPT' || tag === 'STYLE') return;
      for (const child of Array.from(node.childNodes)) {
        walk(child);
      }
    }
  };

  walk(doc.body);
  return {html: doc.body.innerHTML, count};
}

export function BookSearchReplaceModal({
  open,
  notes,
  onClose,
  onReplaceInNotes,
  onOpenNote,
}: BookSearchReplaceModalProps) {
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());

  const searchRegex = useMemo(() => {
    const trimmed = findText;
    if (!trimmed) return null;
    const body = wholeWord ? `\\b${escapeRegExp(trimmed)}\\b` : escapeRegExp(trimmed);
    const flags = caseSensitive ? 'g' : 'gi';
    try {
      return new RegExp(body, flags);
    } catch {
      return null;
    }
  }, [findText, caseSensitive, wholeWord]);

  const matches = useMemo(() => {
    if (!searchRegex) return [];
    const results: Array<{
      ref: FlatNoteRef;
      count: number;
      snippet: string;
    }> = [];
    for (const ref of notes) {
      const plain = stripHtml(ref.node.content || '');
      if (!plain) continue;
      searchRegex.lastIndex = 0;
      const all = plain.match(searchRegex);
      if (!all || all.length === 0) continue;
      searchRegex.lastIndex = 0;
      const first = searchRegex.exec(plain);
      const start = first ? Math.max(0, first.index - 36) : 0;
      const end = first ? Math.min(plain.length, first.index + findText.length + 52) : 90;
      const snippet = `${start > 0 ? '…' : ''}${plain.slice(start, end)}${end < plain.length ? '…' : ''}`;
      results.push({ref, count: all.length, snippet});
    }
    return results.sort((a, b) => b.count - a.count);
  }, [notes, searchRegex, findText.length]);

  if (!open) return null;

  const totalMatches = matches.reduce((acc, m) => acc + m.count, 0);
  const activeMatches = matches.filter((m) => !excludedIds.has(m.ref.id));
  const activeMatchCount = activeMatches.reduce((acc, m) => acc + m.count, 0);

  const toggleNote = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleReplace = () => {
    if (!searchRegex || activeMatches.length === 0) return;
    const updates: Array<{fileId: string; newContent: string; count: number}> = [];
    for (const m of activeMatches) {
      const res = replaceInHtmlTextNodes(m.ref.node.content || '', searchRegex, replaceText);
      if (res.count > 0) {
        updates.push({fileId: m.ref.id, newContent: res.html, count: res.count});
      }
    }
    if (updates.length > 0) {
      onReplaceInNotes(updates, findText, replaceText);
      setExcludedIds(new Set());
    }
  };

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Book-wide Find and Replace"
      onClick={onClose}
    >
      <div
        className="animate-glass-modal flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/55 bg-white/96 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-900/10 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#007AFF]/15 text-[#0058B8] dark:text-[#5AC8FA]">
              <Replace className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Book-Wide Find &amp; Replace
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Searches all chapters safely without breaking HTML tags or links
              </p>
            </div>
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

        <div className="space-y-3 border-b border-zinc-900/10 px-5 py-4 dark:border-white/10">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                Find
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  autoFocus
                  type="text"
                  value={findText}
                  onChange={(e) => setFindText(e.target.value)}
                  placeholder="Word, name, or phrase..."
                  className="glass-input w-full py-2 pl-8 pr-3 text-sm outline-none"
                />
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                Replace with
              </span>
              <input
                type="text"
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
                placeholder="New text (leave blank to delete)"
                className="glass-input w-full px-3 py-2 text-sm outline-none"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-700 dark:text-zinc-300">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={caseSensitive}
                  onChange={(e) => setCaseSensitive(e.target.checked)}
                  className="accent-[#007AFF]"
                />
                Case sensitive
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={wholeWord}
                  onChange={(e) => setWholeWord(e.target.checked)}
                  className="accent-[#007AFF]"
                />
                Whole word
              </label>
            </div>
            <span className="text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
              {findText
                ? `${totalMatches} match${totalMatches === 1 ? '' : 'es'} in ${matches.length} note${matches.length === 1 ? '' : 's'}`
                : 'Type to search across your book'}
            </span>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          {findText && matches.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No matches found for &ldquo;{findText}&rdquo;.
            </p>
          ) : (
            <ul className="space-y-2">
              {matches.map(({ref, count, snippet}) => {
                const checked = !excludedIds.has(ref.id);
                return (
                  <li
                    key={ref.id}
                    className={`rounded-2xl border p-3 transition ${
                      checked
                        ? 'border-zinc-900/12 bg-white/75 dark:border-white/12 dark:bg-zinc-800/60'
                        : 'border-zinc-900/8 bg-zinc-900/[0.02] opacity-60 dark:border-white/8'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleNote(ref.id)}
                        className="flex min-w-0 items-center gap-2 text-left"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? 'border-[#007AFF] bg-[#007AFF] text-white'
                              : 'border-zinc-400/60 bg-transparent'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <span className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                          {ref.name}
                        </span>
                        {ref.folderPath && (
                          <span className="truncate text-[10.5px] text-zinc-400">
                            {ref.folderPath}
                          </span>
                        )}
                      </button>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full bg-[#007AFF]/12 px-2 py-0.5 text-[10.5px] font-semibold text-[#0058B8] tabular-nums dark:text-[#7DD3FC]">
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onOpenNote(ref.id);
                            onClose();
                          }}
                          className="text-[11px] font-medium text-[#007AFF] hover:underline dark:text-[#5AC8FA]"
                        >
                          Open
                        </button>
                      </div>
                    </div>
                    <p className="mt-1.5 line-clamp-2 pl-6 text-xs text-zinc-600 dark:text-zinc-300">
                      {snippet}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-900/10 px-5 py-3.5 dark:border-white/10">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            A backup snapshot is automatically saved for each updated note.
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="glass-btn px-3.5 py-1.5 text-xs">
              Close
            </button>
            <button
              type="button"
              onClick={handleReplace}
              disabled={!searchRegex || activeMatchCount === 0}
              className="btn-glass-primary px-4 py-1.5 text-xs font-semibold disabled:opacity-40"
            >
              Replace {activeMatchCount > 0 ? `(${activeMatchCount})` : 'All'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
