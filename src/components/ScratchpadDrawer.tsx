import {useEffect, useState} from 'react';
import {Check, Copy, FilePlus2, NotebookPen, Trash2, X} from 'lucide-react';

interface ScratchpadDrawerProps {
  open: boolean;
  projectTitle: string;
  value: string;
  onChange: (next: string) => void;
  onSaveAsNote: (title: string, text: string) => void;
  onClose: () => void;
}

export function ScratchpadDrawer({
  open,
  projectTitle,
  value,
  onChange,
  onSaveAsNote,
  onClose,
}: ScratchpadDrawerProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const words = value.trim() ? value.trim().split(/\s+/).length : 0;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleSendToNote = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    const firstLine = trimmed.split('\n')[0].slice(0, 48).trim() || 'Scratchpad Note';
    onSaveAsNote(firstLine, trimmed);
  };

  return (
    <div
      className="animate-drawer-bottom fixed bottom-4 right-4 z-[95] flex h-[min(520px,calc(100vh-110px))] w-[min(360px,calc(100vw-32px))] flex-col overflow-hidden rounded-3xl border border-white/60 bg-white/95 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.45)] dark:border-white/15 dark:bg-zinc-900/96"
      role="dialog"
      aria-label="Global Scratchpad"
    >
      <div className="flex items-center justify-between border-b border-zinc-900/10 px-4 py-3 dark:border-white/10">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <NotebookPen className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-50">
              Scratchpad
            </h2>
            <p className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
              {projectTitle} · auto-saved
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scratchpad"
          className="glass-icon-btn h-7 w-7"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <textarea
        autoFocus
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Jot down stray dialogue, plot fixes, names, or reminders from any tab..."
        className="min-h-0 flex-1 resize-none bg-transparent p-4 text-[13px] leading-relaxed text-zinc-800 placeholder:text-zinc-400 outline-none dark:text-zinc-100"
      />

      <div className="flex items-center justify-between border-t border-zinc-900/10 px-3.5 py-2.5 text-[11px] dark:border-white/10">
        <span className="tabular-nums text-zinc-500 dark:text-zinc-400">
          {words} word{words === 1 ? '' : 's'}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!value.trim()}
            className="glass-btn px-2 py-1 text-[11px] disabled:opacity-40"
            title="Copy scratchpad"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={handleSendToNote}
            disabled={!value.trim()}
            className="glass-btn px-2 py-1 text-[11px] disabled:opacity-40"
            title="Create a chapter note from this scratchpad"
          >
            <FilePlus2 className="h-3 w-3" />
            To Note
          </button>
          <button
            type="button"
            onClick={() => onChange('')}
            disabled={!value}
            className="glass-icon-btn h-7 w-7 text-rose-600 disabled:opacity-40 dark:text-rose-400"
            title="Clear scratchpad"
            aria-label="Clear scratchpad"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
