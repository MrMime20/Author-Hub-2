import {useEffect, useMemo, useRef, useState} from 'react';
import {FileText, Link2, Search, X} from 'lucide-react';
import type {FlatNoteRef} from '../utils/storage.ts';

interface LinkNoteModalProps {
  open: boolean;
  notes: FlatNoteRef[];
  activeNoteId: string;
  existingLinkedIds: string[];
  onInsertInline: (target: FlatNoteRef) => void;
  onAddRelated: (target: FlatNoteRef) => void;
  onClose: () => void;
}

export function LinkNoteModal({
  open,
  notes,
  activeNoteId,
  existingLinkedIds,
  onInsertInline,
  onAddRelated,
  onClose,
}: LinkNoteModalProps) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'inline' | 'related'>('inline');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setMode('inline');
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const linkedSet = useMemo(() => new Set(existingLinkedIds), [existingLinkedIds]);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((n) => n.id !== activeNoteId)
      .filter((n) => {
        if (!q) return true;
        return (
          n.name.toLowerCase().includes(q) || n.folderPath.toLowerCase().includes(q)
        );
      });
  }, [notes, activeNoteId, query]);

  if (!open) return null;

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="link-note-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/94 shadow-2xl backdrop-blur-2xl dark:border-white/18 dark:bg-zinc-900/95"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-900/10 px-5 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[#007AFF] dark:text-[#5AC8FA]" />
            <h3
              id="link-note-modal-title"
              className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              Link to Another Note
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close link note dialog"
            className="glass-icon-btn h-7 w-7"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Mode toggle + Search */}
        <div className="shrink-0 space-y-2.5 border-b border-zinc-900/10 px-5 py-3 dark:border-white/10">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]">
            <button
              type="button"
              onClick={() => setMode('inline')}
              className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                mode === 'inline'
                  ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              Insert in text
            </button>
            <button
              type="button"
              onClick={() => setMode('related')}
              className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                mode === 'related'
                  ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              Add to related
            </button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notes or folders..."
              className="glass-input w-full py-2 pl-9 pr-3 text-xs text-zinc-900 outline-none dark:text-zinc-100"
            />
          </div>
        </div>

        {/* Note list */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5">
          {candidates.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {notes.length <= 1
                ? 'Create another note in this book to link to it.'
                : 'No matching notes found.'}
            </p>
          ) : (
            <div className="space-y-1">
              {candidates.map((note) => {
                const alreadyLinked = linkedSet.has(note.id);
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => {
                      if (mode === 'inline') {
                        onInsertInline(note);
                      } else {
                        onAddRelated(note);
                      }
                      onClose();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.09]"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#007AFF]/12 text-[#0058B8] dark:bg-[#5AC8FA]/16 dark:text-[#5AC8FA]">
                      <FileText className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {note.name}
                      </div>
                      {note.folderPath && (
                        <div className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                          {note.folderPath}
                        </div>
                      )}
                    </div>
                    {alreadyLinked && (
                      <span className="shrink-0 text-[10px] font-medium text-[#007AFF] dark:text-[#5AC8FA]">
                        Linked
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-zinc-900/10 px-5 py-2.5 text-[11px] text-zinc-500 dark:border-white/10 dark:text-zinc-400">
          {mode === 'inline'
            ? 'Inserts a clickable link at your cursor (or wraps selected text).'
            : 'Links this note in the Connected Notes bar without editing your text.'}
        </div>
      </div>
    </div>
  );
}
