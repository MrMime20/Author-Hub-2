import {useEffect, useState} from 'react';
import {Keyboard, Lightbulb, X} from 'lucide-react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShortcutItem {
  keys: string[];
  label: string;
}

const GROUPS: Array<{title: string; items: ShortcutItem[]}> = [
  {
    title: 'Text Formatting & Editing',
    items: [
      {keys: ['Ctrl', 'B'], label: 'Bold'},
      {keys: ['Ctrl', 'I'], label: 'Italic'},
      {keys: ['Ctrl', 'U'], label: 'Underline'},
      {keys: ['Ctrl', 'A'], label: 'Select all'},
      {keys: ['Ctrl', 'Z'], label: 'Undo'},
      {keys: ['Ctrl', 'Y / Ctrl + Shift + Z'], label: 'Redo'},
      {keys: ['Shift', 'Alt', '1'], label: 'Heading 1'},
      {keys: ['Shift', 'Alt', '2'], label: 'Heading 2'},
      {keys: ['Shift', 'Alt', '3'], label: 'Heading 3'},
      {keys: ['Shift', 'Alt', '4'], label: 'Heading 4'},
      {keys: ['Shift', 'Alt', '5'], label: 'Heading 5'},
      {keys: ['Shift', 'Alt', '6'], label: 'Heading 6'},
      {keys: ['Shift', 'Alt', '7'], label: 'Paragraph'},
      {keys: ['Shift', 'Alt', '8'], label: 'Div'},
      {keys: ['Shift', 'Alt', '9'], label: 'Address'},
    ],
  },
  {
    title: 'Editor Actions & Accessibility',
    items: [
      {keys: ['Alt', '0'], label: 'Open help dialog'},
      {keys: ['Alt', 'F9'], label: 'Focus to menubar'},
      {keys: ['Alt', 'F10'], label: 'Focus to toolbar'},
      {keys: ['Alt', 'F11'], label: 'Focus to element path'},
      {keys: ['Ctrl', 'F9'], label: 'Focus to contextual toolbar'},
      {keys: ['Shift', 'Enter'], label: 'Open popup menu for split buttons'},
      {keys: ['Ctrl', 'K'], label: 'Insert link (inside editor)'},
      {keys: ['Ctrl', 'S'], label: 'Save note immediately'},
      {keys: ['Ctrl', 'F'], label: 'Find / Find & Replace'},
      {keys: ['Ctrl', 'Shift', 'F'], label: 'Switch to or from fullscreen / Focus mode'},
    ],
  },
  {
    title: 'Global & Quick Navigation',
    items: [
      {keys: ['⌘ / Ctrl', 'K'], label: 'Quick jump (outside editor) to any note, character, place, or map'},
      {keys: ['Shift', '?'], label: 'Open this Help & Shortcuts guide'},
      {keys: ['Esc'], label: 'Exit Focus Mode or close active dialog'},
    ],
  },
  {
    title: 'Mind Map & Corkboard',
    items: [
      {keys: ['⌘ / Ctrl', 'Z'], label: 'Undo last Mind Map edit or layout'},
      {keys: ['⌘ / Ctrl', 'Shift', 'Z'], label: 'Redo undone Mind Map change'},
      {keys: ['Shift', 'Click'], label: 'Multi-select Mind Map nodes to drag, pin, or delete together'},
      {keys: ['Delete / Backspace'], label: 'Delete selected Mind Map nodes or connection'},
      {keys: ['Ctrl / ⌘', 'Scroll'], label: 'Zoom in/out smoothly on Corkboard or Mind Map'},
      {keys: ['Double-Click'], label: 'Rename a Corkboard tab right in place'},
    ],
  },
];

const TIPS = [
  {
    title: 'Link any lore straight to a phrase inside your note',
    body: 'Highlight a word or sentence inside the editor, click the Link Lore icon, and attach a character, place, map pin, timeline event, full timeline, or mind map. Ctrl/Cmd+Click the link later to jump straight there.',
  },
  {
    title: 'Lock traits you love while generating',
    body: 'In the Generators (Places, Fauna, Materials, Factions, and Relics), click the little lock icon on any trait you want to keep before hitting Roll again—and send favorites directly into your World DB or a new note with one click.',
  },
  {
    title: 'Keep drafts safe on multiple Corkboards',
    body: 'Taking a scene off a corkboard only unpins it from that board—it never deletes the actual chapter. Use standalone Sticky notes for loose beats, drag a Group header to move all stickies inside it together, and hit Line up for instant beat rows.',
  },
  {
    title: 'Pin anchor nodes before running Tidy Loose',
    body: 'In a Mind Map, click the pin icon on your main characters or core plot beats so Tidy Loose arranges the loose nodes around them without scrambling the spots you already like.',
  },
  {
    title: 'Carry worldbuilding between books in a series',
    body: 'On the Bookshelf Dashboard, link two or more books into a series to copy over selected characters, World DB entries, timelines, or notes with their cross-links remapped automatically.',
  },
  {
    title: 'Make any custom wallpaper easy to read',
    body: 'Open Appearance & Background to raise Panel opacity for busy photos, or toggle Auto-contrast text so the interface flips dark/light text automatically based on your background brightness.',
  },
  {
    title: 'Compare earlier drafts side by side',
    body: 'Save a local Snapshot before making big edits to a chapter so you can inspect a side-by-side diff and restore any earlier version with a single click.',
  },
  {
    title: 'Track WPM right inside distraction-free Focus Mode',
    body: 'Start a writing session and hit Ctrl+Shift+F—your floating WPM timer stays right at the bottom so you can pause, resume, or save your session without leaving the page.',
  },
];

export function KeyboardShortcutsModal({open, onClose}: KeyboardShortcutsModalProps) {
  const [view, setView] = useState<'shortcuts' | 'tips'>('shortcuts');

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
        className="animate-glass-modal flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-white/18 dark:bg-zinc-900/95"
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-900/10 px-5 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2">
            {view === 'shortcuts' ? (
              <Keyboard className="h-4 w-4 text-[#007AFF] dark:text-[#5AC8FA]" />
            ) : (
              <Lightbulb className="h-4 w-4 text-amber-500" />
            )}
            <h3
              id="shortcuts-modal-title"
              className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              Help & Shortcuts
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-full bg-zinc-900/[0.06] p-0.5 text-xs dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setView('shortcuts')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
                  view === 'shortcuts'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Keyboard className="h-3 w-3" />
                Shortcuts
              </button>
              <button
                type="button"
                onClick={() => setView('tips')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
                  view === 'tips'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Lightbulb className="h-3 w-3" />
                Tips & Tricks
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close help dialog"
              className="glass-icon-btn h-7 w-7"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {view === 'shortcuts' ? (
            <div className="space-y-5">
              {GROUPS.map((group) => (
                <div key={group.title}>
                  <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {group.title}
                  </h4>
                  <ul className="space-y-1.5">
                    {group.items.map((item) => (
                      <li
                        key={`${group.title}-${item.label}`}
                        className="flex items-center justify-between gap-3 rounded-xl bg-zinc-900/[0.035] px-3 py-2 text-xs text-zinc-800 dark:bg-white/[0.05] dark:text-zinc-200"
                      >
                        <span className="leading-snug">{item.label}</span>
                        <span className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                          {item.keys.map((k, idx) => (
                            <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-1">
                              {idx > 0 && (
                                <span className="text-[9.5px] text-zinc-400">+</span>
                              )}
                              <kbd className="rounded-md border border-zinc-900/15 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 shadow-sm dark:border-white/20 dark:bg-zinc-800 dark:text-zinc-200">
                                {k}
                              </kbd>
                            </span>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {TIPS.map((tip) => (
                <div
                  key={tip.title}
                  className="rounded-2xl border border-zinc-900/10 bg-zinc-900/[0.03] p-4 dark:border-white/10 dark:bg-white/[0.04]"
                >
                  <div className="mb-1.5 flex items-start gap-2">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <h4 className="text-xs font-semibold leading-snug text-zinc-900 dark:text-zinc-50">
                      {tip.title}
                    </h4>
                  </div>
                  <p className="text-[11.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {tip.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
