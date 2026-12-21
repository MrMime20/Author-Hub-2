import {useEffect} from 'react';
import {Keyboard, X} from 'lucide-react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const GROUPS = [
  {
    title: 'Global',
    items: [
      {keys: ['⌘ / Ctrl', 'K'], label: 'Quick jump to any note, character, place, pin, or map'},
      {keys: ['Shift', '?'], label: 'Open keyboard shortcuts cheat sheet'},
      {keys: ['Esc'], label: 'Exit Focus Mode or close active dialog'},
    ],
  },
  {
    title: 'Notes & Drafting',
    items: [
      {keys: ['⌘ / Ctrl', 'Shift', 'F'], label: 'Toggle distraction-free Focus Mode'},
      {keys: ['⌘ / Ctrl', 'S'], label: 'Save note immediately'},
    ],
  },
  {
    title: 'Mind Map',
    items: [
      {keys: ['⌘ / Ctrl', 'Z'], label: 'Undo last layout or edit'},
      {keys: ['⌘ / Ctrl', 'Shift', 'Z'], label: 'Redo undone change'},
      {keys: ['Shift', 'Click'], label: 'Multi-select nodes to drag, pin, or delete together'},
      {keys: ['Delete / Backspace'], label: 'Delete selected nodes or connection'},
      {keys: ['Esc'], label: 'Cancel connection mode or clear selection'},
    ],
  },
];

export function KeyboardShortcutsModal({open, onClose}: KeyboardShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-white/18 dark:bg-zinc-900/95"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-900/10 px-5 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-[#007AFF] dark:text-[#5AC8FA]" />
            <h3
              id="shortcuts-modal-title"
              className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              Keyboard Shortcuts
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="glass-icon-btn h-7 w-7"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-5">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {group.title}
              </h4>
              <ul className="space-y-1.5">
                {group.items.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between gap-3 rounded-xl bg-zinc-900/[0.035] px-3 py-2 text-xs text-zinc-800 dark:bg-white/[0.05] dark:text-zinc-200"
                  >
                    <span className="leading-snug">{item.label}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k, idx) => (
                        <kbd
                          key={`${item.label}-${idx}`}
                          className="rounded-md border border-zinc-900/15 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 shadow-sm dark:border-white/20 dark:bg-zinc-800 dark:text-zinc-200"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
