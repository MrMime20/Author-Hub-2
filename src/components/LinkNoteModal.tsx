import {useEffect, useMemo, useRef, useState} from 'react';
import {
  FileText,
  FlaskConical,
  GitBranch,
  Link2,
  Map as MapIcon,
  MapPin,
  Search,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterProfile,
  LoreLinkTarget,
  MindMap,
  StoryMap,
  Timeline,
  WorldEntry,
} from '../types.ts';
import type {FlatNoteRef} from '../utils/storage.ts';

type EntityCategory =
  | 'all'
  | 'note'
  | 'character'
  | 'world'
  | 'location'
  | 'timeline'
  | 'mindmap';

interface LinkNoteModalProps {
  open: boolean;
  selectedText?: string;
  notes: FlatNoteRef[];
  activeNoteId: string;
  existingLinkedIds: string[];
  characters?: CharacterProfile[];
  worldEntries?: WorldEntry[];
  existingLinkedWorldIds?: string[];
  maps?: StoryMap[];
  timelines?: Timeline[];
  mindMaps?: MindMap[];
  onInsertInline: (target: FlatNoteRef) => void;
  onInsertLoreInline?: (target: LoreLinkTarget) => void;
  onAddRelated: (target: FlatNoteRef) => void;
  onAddWorldEntry?: (entry: WorldEntry) => void;
  onClose: () => void;
}

interface UnifiedLinkItem {
  key: string;
  category: Exclude<EntityCategory, 'all'>;
  badge: string;
  target: LoreLinkTarget;
  subtitle: string;
  accent: string;
  searchText: string;
  alreadyLinked?: boolean;
  noteRef?: FlatNoteRef;
  worldEntry?: WorldEntry;
}

const CATEGORY_TABS: Array<{id: EntityCategory; label: string}> = [
  {id: 'all', label: 'All'},
  {id: 'note', label: 'Notes'},
  {id: 'character', label: 'People'},
  {id: 'world', label: 'World DB'},
  {id: 'location', label: 'Maps & Pins'},
  {id: 'timeline', label: 'Timelines'},
  {id: 'mindmap', label: 'Mind Maps'},
];

export function LinkNoteModal({
  open,
  selectedText = '',
  notes,
  activeNoteId,
  existingLinkedIds,
  characters = [],
  worldEntries = [],
  existingLinkedWorldIds = [],
  maps = [],
  timelines = [],
  mindMaps = [],
  onInsertInline,
  onInsertLoreInline,
  onAddRelated,
  onAddWorldEntry,
  onClose,
}: LinkNoteModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<EntityCategory>('all');
  const [placement, setPlacement] = useState<'inline' | 'pin'>('inline');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery(selectedText ? selectedText.slice(0, 60) : '');
      setCategory('all');
      setPlacement('inline');
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 0);
    }
  }, [open, selectedText]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const linkedSet = useMemo(() => new Set(existingLinkedIds), [existingLinkedIds]);
  const linkedWorldSet = useMemo(
    () => new Set(existingLinkedWorldIds),
    [existingLinkedWorldIds]
  );

  const allItems = useMemo<UnifiedLinkItem[]>(() => {
    const out: UnifiedLinkItem[] = [];

    for (const n of notes) {
      if (n.id === activeNoteId) continue;
      out.push({
        key: `note:${n.id}`,
        category: 'note',
        badge: 'Note',
        target: {type: 'note', id: n.id, label: n.name},
        subtitle: n.folderPath || 'Note',
        accent: '#007AFF',
        searchText: `${n.name} ${n.folderPath}`.toLowerCase(),
        alreadyLinked: linkedSet.has(n.id),
        noteRef: n,
      });
    }

    for (const c of characters) {
      const sub = [c.role, c.faction, c.alias ? `aka ${c.alias}` : ''].filter(Boolean).join(' · ');
      out.push({
        key: `character:${c.id}`,
        category: 'character',
        badge: 'Character',
        target: {type: 'character', id: c.id, label: c.name},
        subtitle: sub || 'Character',
        accent: c.accentColor || '#7C3AED',
        searchText: `${c.name} ${c.alias ?? ''} ${c.role} ${c.faction ?? ''} ${c.origin ?? ''}`.toLowerCase(),
      });
    }

    for (const w of worldEntries) {
      const sub = [w.kind, w.subtype, w.origin].filter(Boolean).join(' · ');
      out.push({
        key: `world:${w.id}`,
        category: 'world',
        badge: w.kind === 'place' ? 'Place' : w.kind,
        target: {type: 'world', id: w.id, label: w.name},
        subtitle: sub || 'World DB entry',
        accent: w.color || '#10B981',
        searchText: `${w.name} ${w.kind} ${w.subtype ?? ''} ${w.tags.join(' ')} ${w.summary ?? ''}`.toLowerCase(),
        alreadyLinked: linkedWorldSet.has(w.id),
        worldEntry: w,
      });
    }

    for (const mp of maps) {
      out.push({
        key: `map:${mp.id}`,
        category: 'location',
        badge: 'Full Map',
        target: {type: 'map', id: mp.id, label: mp.name},
        subtitle: `${mp.locations.length} pin${mp.locations.length === 1 ? '' : 's'} · ${mp.description || 'Story map'}`,
        accent: '#D97706',
        searchText: `${mp.name} ${mp.description ?? ''} map`.toLowerCase(),
      });
      for (const pin of mp.locations) {
        out.push({
          key: `pin:${mp.id}:${pin.id}`,
          category: 'location',
          badge: pin.kind || 'Location',
          target: {type: 'pin', id: mp.id, subId: pin.id, label: pin.name},
          subtitle: `On map: ${mp.name}`,
          accent: pin.color || '#F59E0B',
          searchText: `${pin.name} ${pin.kind ?? ''} ${pin.notes ?? ''} ${mp.name}`.toLowerCase(),
        });
      }
    }

    for (const tl of timelines) {
      out.push({
        key: `timeline:${tl.id}`,
        category: 'timeline',
        badge: 'Full Timeline',
        target: {type: 'timeline', id: tl.id, label: tl.name},
        subtitle: `${tl.events.length} event${tl.events.length === 1 ? '' : 's'}${tl.description ? ` · ${tl.description}` : ''}`,
        accent: '#E11D48',
        searchText: `${tl.name} ${tl.description ?? ''} timeline`.toLowerCase(),
      });
      for (const ev of tl.events) {
        out.push({
          key: `event:${tl.id}:${ev.id}`,
          category: 'timeline',
          badge: 'Event',
          target: {type: 'event', id: tl.id, subId: ev.id, label: ev.title},
          subtitle: `${tl.name}${ev.dateLabel ? ` · ${ev.dateLabel}` : ''}`,
          accent: ev.color || '#F43F5E',
          searchText: `${ev.title} ${ev.dateLabel ?? ''} ${ev.summary ?? ''} ${tl.name}`.toLowerCase(),
        });
      }
    }

    for (const mm of mindMaps) {
      out.push({
        key: `mindmap:${mm.id}`,
        category: 'mindmap',
        badge: 'Mind Map',
        target: {type: 'mindmap', id: mm.id, label: mm.name},
        subtitle: `${mm.nodes.length} node${mm.nodes.length === 1 ? '' : 's'} · ${mm.edges.length} link${mm.edges.length === 1 ? '' : 's'}`,
        accent: '#4F46E5',
        searchText: `${mm.name} mind map ${mm.nodes.map((n) => n.label).join(' ')}`.toLowerCase(),
      });
    }

    return out;
  }, [notes, activeNoteId, characters, worldEntries, maps, timelines, mindMaps, linkedSet, linkedWorldSet]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      if (placement === 'pin' && item.category !== 'note' && item.category !== 'world') {
        return false;
      }
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return item.searchText.includes(q);
    });
  }, [allItems, category, placement, query]);

  const renderIcon = (item: UnifiedLinkItem) => {
    switch (item.target.type) {
      case 'note':
        return <FileText className="h-3.5 w-3.5" />;
      case 'character':
        return <Users className="h-3.5 w-3.5" />;
      case 'world':
        return item.worldEntry?.kind === 'place' ? (
          <MapPin className="h-3.5 w-3.5" />
        ) : (
          <FlaskConical className="h-3.5 w-3.5" />
        );
      case 'map':
        return <MapIcon className="h-3.5 w-3.5" />;
      case 'pin':
        return <MapPin className="h-3.5 w-3.5" />;
      case 'timeline':
        return <GitBranch className="h-3.5 w-3.5" />;
      case 'event':
        return <Sparkles className="h-3.5 w-3.5" />;
      case 'mindmap':
        return <Share2 className="h-3.5 w-3.5" />;
    }
  };

  const handleSelect = (item: UnifiedLinkItem) => {
    if (placement === 'pin') {
      if (item.noteRef) {
        onAddRelated(item.noteRef);
      } else if (item.worldEntry && onAddWorldEntry) {
        onAddWorldEntry(item.worldEntry);
      }
      onClose();
      return;
    }

    if (onInsertLoreInline) {
      onInsertLoreInline(item.target);
    } else if (item.noteRef) {
      onInsertInline(item.noteRef);
    }
    onClose();
  };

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
        className="animate-glass-modal flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-white/18 dark:bg-zinc-900/95"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-900/10 px-5 py-3.5 dark:border-white/10">
          <div className="flex min-w-0 items-center gap-2">
            <Link2 className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]" />
            <div className="min-w-0">
              <h3
                id="link-note-modal-title"
                className="truncate text-base font-semibold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                Link Text to Lore
              </h3>
              {selectedText && placement === 'inline' && (
                <p className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                  Selected: <span className="font-medium text-zinc-800 dark:text-zinc-200">&ldquo;{selectedText}&rdquo;</span>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close link dialog"
            className="glass-icon-btn h-7 w-7 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Mode toggle + Search + Category Tabs */}
        <div className="shrink-0 space-y-2.5 border-b border-zinc-900/10 px-5 py-3 dark:border-white/10">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]">
            <button
              type="button"
              onClick={() => setPlacement('inline')}
              className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                placement === 'inline'
                  ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              Link selected text
            </button>
            <button
              type="button"
              onClick={() => setPlacement('pin')}
              className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                placement === 'pin'
                  ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              Pin below note
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people, places, pins, events, timelines, mind maps..."
              className="glass-input w-full py-2 pl-9 pr-8 text-xs text-zinc-900 outline-none dark:text-zinc-100"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-900/10 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {CATEGORY_TABS.filter((tab) =>
              placement === 'pin' ? tab.id === 'all' || tab.id === 'note' || tab.id === 'world' : true
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  category === tab.id
                    ? 'bg-[#007AFF] text-white shadow-sm'
                    : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-300 dark:hover:bg-white/[0.14]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No matching entries found in this book.
            </p>
          ) : (
            <div className="space-y-1">
              {filtered.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.09]"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                    style={{backgroundColor: `${item.accent}20`, color: item.accent}}
                  >
                    {renderIcon(item)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {item.target.label}
                    </div>
                    <div className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                      {item.subtitle}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-zinc-900/[0.05] px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:bg-white/[0.08] dark:text-zinc-400">
                    {item.alreadyLinked && placement === 'pin' ? 'Linked' : item.badge}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-zinc-900/10 px-5 py-2.5 text-[11px] text-zinc-500 dark:border-white/10 dark:text-zinc-400">
          {placement === 'inline'
            ? 'Wraps selected text (or inserts at cursor). Click any link in a note to jump or unlink, or Ctrl/⌘+Click to open immediately.'
            : 'Pins a Note or World DB entry to the Connected bar below this note.'}
        </div>
      </div>
    </div>
  );
}
