import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  Command,
  Compass,
  FileText,
  FlaskConical,
  GitBranch,
  MapPin,
  Search,
  Share2,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterProfile,
  MindMap,
  StoryMap,
  Timeline,
  WorldEntry,
} from '../types.ts';
import type {FlatNoteRef} from '../utils/storage.ts';
import {stripHtml} from '../utils/storage.ts';

export interface QuickCommand {
  id: string;
  label: string;
  subtitle: string;
  shortcut?: string;
  keywords?: string;
  accent?: string;
  onRun: () => void;
}

export type QuickJumpTarget =
  | {type: 'note'; id: string}
  | {type: 'character'; id: string}
  | {type: 'world'; id: string}
  | {type: 'timeline'; id: string}
  | {type: 'event'; timelineId: string; eventId: string}
  | {type: 'mindmap'; id: string}
  | {type: 'map'; id: string}
  | {type: 'command'; id: string};

interface QuickItem {
  key: string;
  label: string;
  subtitle: string;
  group: string;
  target: QuickJumpTarget;
  accent?: string;
  shortcut?: string;
  searchExtra?: string;
  bodyText?: string;
}

interface QuickSwitcherModalProps {
  open: boolean;
  notes: FlatNoteRef[];
  characters: CharacterProfile[];
  worldEntries: WorldEntry[];
  timelines: Timeline[];
  mindMaps: MindMap[];
  maps: StoryMap[];
  commands?: QuickCommand[];
  onJump: (target: QuickJumpTarget) => void;
  onClose: () => void;
}

export function QuickSwitcherModal({
  open,
  notes,
  characters,
  worldEntries,
  timelines,
  mindMaps,
  maps,
  commands = [],
  onJump,
  onClose,
}: QuickSwitcherModalProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const allItems = useMemo<QuickItem[]>(() => {
    const out: QuickItem[] = [];
    for (const cmd of commands) {
      out.push({
        key: `cmd-${cmd.id}`,
        label: cmd.label,
        subtitle: cmd.subtitle,
        group: 'Actions',
        target: {type: 'command', id: cmd.id},
        accent: cmd.accent ?? '#007AFF',
        shortcut: cmd.shortcut,
        searchExtra: cmd.keywords,
      });
    }
    for (const n of notes) {
      const plain = stripHtml(n.node.content).replace(/\s+/g, ' ').trim();
      out.push({
        key: `note-${n.id}`,
        label: n.name,
        subtitle: n.folderPath ? `Note · ${n.folderPath}` : 'Note',
        group: 'Notes',
        target: {type: 'note', id: n.id},
        bodyText: plain,
      });
    }
    for (const c of characters) {
      out.push({
        key: `char-${c.id}`,
        label: c.name,
        subtitle: [c.role, c.alias ? `aka ${c.alias}` : ''].filter(Boolean).join(' · '),
        group: 'Characters',
        target: {type: 'character', id: c.id},
        accent: c.accentColor,
        searchExtra: [c.alias, c.occupation, c.faction, c.backstory, c.personality, c.species, c.origin]
          .filter(Boolean)
          .join(' '),
      });
    }
    for (const w of worldEntries) {
      out.push({
        key: `world-${w.id}`,
        label: w.name,
        subtitle: [w.kind.charAt(0).toUpperCase() + w.kind.slice(1), w.subtype || '']
          .filter(Boolean)
          .join(' · '),
        group: 'World DB',
        target: {type: 'world', id: w.id},
        accent: w.color,
        searchExtra: [w.origin, w.summary, w.properties, ...w.tags].filter(Boolean).join(' '),
      });
    }
    for (const tl of timelines) {
      out.push({
        key: `tl-${tl.id}`,
        label: tl.name,
        subtitle: `Timeline · ${tl.events.length} events`,
        group: 'Timelines',
        target: {type: 'timeline', id: tl.id},
      });
      for (const ev of tl.events) {
        out.push({
          key: `ev-${tl.id}-${ev.id}`,
          label: ev.title,
          subtitle: [ev.dateLabel || '', tl.name].filter(Boolean).join(' · '),
          group: 'Timeline Events',
          target: {type: 'event', timelineId: tl.id, eventId: ev.id},
          accent: ev.color,
          searchExtra: [ev.summary, ev.notes].filter(Boolean).join(' '),
        });
      }
    }
    for (const mm of mindMaps) {
      out.push({
        key: `mm-${mm.id}`,
        label: mm.name,
        subtitle: `Mind Map · ${mm.nodes.length} nodes`,
        group: 'Mind Maps',
        target: {type: 'mindmap', id: mm.id},
        searchExtra: mm.nodes.map((nd) => nd.label).join(' '),
      });
    }
    for (const m of maps) {
      out.push({
        key: `map-${m.id}`,
        label: m.name,
        subtitle: `Map · ${m.locations.length} pins`,
        group: 'Maps',
        target: {type: 'map', id: m.id},
      });
      for (const loc of m.locations) {
        out.push({
          key: `pin-${m.id}-${loc.id}`,
          label: loc.name,
          subtitle: `Pin on ${m.name}`,
          group: 'Map Pins',
          target: {type: 'map', id: m.id},
          accent: loc.color,
          searchExtra: [loc.notes, loc.kind].filter(Boolean).join(' '),
        });
      }
    }
    return out;
  }, [commands, notes, characters, worldEntries, timelines, mindMaps, maps]);

  const filtered = useMemo(() => {
    const rawQ = query.trim().toLowerCase();
    const cmdOnly = rawQ.startsWith('>');
    const q = cmdOnly ? rawQ.slice(1).trim() : rawQ;
    if (!q) {
      if (cmdOnly) return allItems.filter((i) => i.target.type === 'command');
      return allItems.slice(0, 40);
    }

    const makeSnippet = (text: string): string | null => {
      const idx = text.toLowerCase().indexOf(q);
      if (idx === -1) return null;
      const start = Math.max(0, idx - 32);
      const end = Math.min(text.length, idx + q.length + 56);
      const prefix = start > 0 ? '…' : '';
      const suffix = end < text.length ? '…' : '';
      return `${prefix}${text.slice(start, end).trim()}${suffix}`;
    };

    const matched: (QuickItem & {rank: number})[] = [];
    for (const item of allItems) {
      if (cmdOnly && item.target.type !== 'command') continue;
      const labelLower = item.label.toLowerCase();
      const subLower = item.subtitle.toLowerCase();
      const groupLower = item.group.toLowerCase();
      const extraLower = (item.searchExtra ?? '').toLowerCase();
      const bodyLower = (item.bodyText ?? '').toLowerCase();

      if (labelLower.startsWith(q)) {
        matched.push({...item, rank: 0});
      } else if (labelLower.includes(q)) {
        matched.push({...item, rank: 1});
      } else if (subLower.includes(q) || groupLower.includes(q) || extraLower.includes(q)) {
        matched.push({...item, rank: 2});
      } else if (bodyLower.includes(q) && item.bodyText) {
        const snippet = makeSnippet(item.bodyText);
        matched.push({
          ...item,
          subtitle: snippet ? `"${snippet}"` : item.subtitle,
          rank: 3,
        });
      }
    }

    return matched
      .sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label))
      .slice(0, 45);
  }, [allItems, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((prev) =>
          filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length
        );
      } else if (e.key === 'Enter' && filtered[activeIdx]) {
        e.preventDefault();
        const picked = filtered[activeIdx].target;
        if (picked.type === 'command') {
          const cmd = commands.find((c) => c.id === picked.id);
          onClose();
          cmd?.onRun();
        } else {
          onJump(picked);
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIdx, commands, onJump, onClose]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(`[data-qs-idx="${activeIdx}"]`);
    activeEl?.scrollIntoView({block: 'nearest'});
  }, [activeIdx, open]);

  if (!open) return null;

  const renderIcon = (item: QuickItem) => {
    switch (item.target.type) {
      case 'command':
        return <Command className="h-3.5 w-3.5" />;
      case 'note':
        return <FileText className="h-3.5 w-3.5" />;
      case 'character':
        return <Users className="h-3.5 w-3.5" />;
      case 'world':
        return item.subtitle.startsWith('Place') ? (
          <MapPin className="h-3.5 w-3.5" />
        ) : (
          <FlaskConical className="h-3.5 w-3.5" />
        );
      case 'timeline':
      case 'event':
        return <GitBranch className="h-3.5 w-3.5" />;
      case 'mindmap':
        return <Share2 className="h-3.5 w-3.5" />;
      case 'map':
        return item.group === 'Map Pins' ? (
          <MapPin className="h-3.5 w-3.5" />
        ) : (
          <Compass className="h-3.5 w-3.5" />
        );
    }
  };

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[70] flex items-start justify-center bg-black/40 p-4 pt-[12vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quick switcher"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[70vh] w-full max-w-xl flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl dark:border-white/18 dark:bg-zinc-900/95"
      >
        <div className="flex shrink-0 items-center gap-2.5 border-b border-zinc-900/10 px-4 py-3 dark:border-white/10">
          <Search className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to anything or run a command (type > for actions only)..."
            className="min-w-0 flex-1 bg-transparent text-sm text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick switcher"
            className="glass-icon-btn h-7 w-7"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No matches found in this book.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {filtered.map((item, idx) => {
                const selected = idx === activeIdx;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      data-qs-idx={idx}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => {
                        if (item.target.type === 'command') {
                          const cmdId = item.target.id;
                          const cmd = commands.find((c) => c.id === cmdId);
                          onClose();
                          cmd?.onRun();
                        } else {
                          onJump(item.target);
                          onClose();
                        }
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${
                        selected
                          ? 'bg-[#007AFF]/12 text-[#0058B8] dark:bg-[#0A84FF]/22 dark:text-white'
                          : 'text-zinc-800 hover:bg-zinc-900/[0.04] dark:text-zinc-200 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-900/[0.06] text-zinc-600 dark:bg-white/[0.09] dark:text-zinc-300"
                        style={
                          item.accent
                            ? {backgroundColor: `${item.accent}22`, color: item.accent}
                            : undefined
                        }
                      >
                        {renderIcon(item)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium">{item.label}</div>
                        <div className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                          {item.subtitle}
                        </div>
                      </div>
                      {item.shortcut && (
                        <kbd className="hidden shrink-0 rounded bg-zinc-900/[0.07] px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 sm:inline dark:bg-white/[0.1] dark:text-zinc-300">
                          {item.shortcut}
                        </kbd>
                      )}
                      <span className="hidden shrink-0 text-[10px] font-medium uppercase tracking-wide text-zinc-400 sm:inline">
                        {item.group}
                      </span>
                      {selected && <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-70" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-zinc-900/10 px-4 py-2 text-[10.5px] text-zinc-500 dark:border-white/10 dark:text-zinc-400">
          <span>Use ↑ ↓ to move · Enter to jump · Esc to close</span>
          <span className="tabular-nums">{allItems.length} items indexed</span>
        </div>
      </div>
    </div>
  );
}
