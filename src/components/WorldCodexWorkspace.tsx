import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Compass,
  Crop,
  Crown,
  FileText,
  FlaskConical,
  Gem,
  ImagePlus,
  Languages,
  LayoutTemplate,
  Leaf,
  MapPin,
  Pin,
  Plus,
  Search,
  Share2,
  Shield,
  Sparkles,
  Sword,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BuiltInWorldEntryKind,
  ImageFrame,
  MindMap,
  StoryMap,
  WorldEntry,
  WorldEntryCategory,
  WorldEntryKind,
} from '../types.ts';
import {createSampleWorldEntries} from '../utils/generatorsData.ts';
import {getImageFrameStyle} from '../utils/imageFrame.ts';
import {generateId, stripHtml, type FlatNoteRef} from '../utils/storage.ts';
import {addUserTemplate, type UnifiedTemplate} from '../utils/templates.ts';
import {ColorSwatchPicker} from './ColorSwatchPicker.tsx';
import {ImageCropModal, readFileAsRawDataUrl} from './ImageCropModal.tsx';
import {PresetImagePicker} from './PresetImagePicker.tsx';
import {TemplatesModal} from './TemplatesModal.tsx';
import {WorldDictionariesView} from './WorldDictionariesView.tsx';

interface WorldCodexWorkspaceProps {
  projectId?: string;
  initialTab?: 'codex' | 'dictionaries' | null;
  onConsumeInitialTab?: () => void;
  entries: WorldEntry[];
  customCategories?: WorldEntryCategory[];
  onChangeCustomCategories?: (next: WorldEntryCategory[]) => void;
  notes?: FlatNoteRef[];
  maps?: StoryMap[];
  mindMaps?: MindMap[];
  focusEntryId?: string | null;
  onConsumeFocusEntry?: () => void;
  onOpenNote?: (fileId: string) => void;
  onOpenMap?: (mapId: string) => void;
  onOpenMindMap?: (mindMapId: string) => void;
  onChangeEntries: (next: WorldEntry[]) => void;
  onNotice: (text: string, tone?: 'info' | 'error') => void;
}

const BUILTIN_KINDS: BuiltInWorldEntryKind[] = [
  'species',
  'material',
  'item',
  'spell',
  'place',
  'faction',
  'culture',
];

const KIND_META: Record<
  BuiltInWorldEntryKind,
  {label: string; shortLabel: string; color: string; subtypes: string[]}
> = {
  species: {
    label: 'Species & Flora',
    shortLabel: 'Nature',
    color: '#2e6a50',
    subtypes: ['Fauna', 'Flora', 'Humanoid', 'Mythic', 'Fungi', 'Aquatic'],
  },
  material: {
    label: 'Materials',
    shortLabel: 'Materials',
    color: '#0891b2',
    subtypes: ['Metal', 'Mineral', 'Herb', 'Textile', 'Alchemy', 'Wood'],
  },
  spell: {
    label: 'Spell Book',
    shortLabel: 'Spells',
    color: '#7c4a9c',
    subtypes: ['Evocation', 'Ward', 'Divination', 'Ritual', 'Healing', 'Illusion', 'Utility'],
  },
  place: {
    label: 'Places',
    shortLabel: 'Places',
    color: '#b8761b',
    subtypes: ['City', 'Town', 'Harbor', 'Fortress', 'Ruins', 'Region', 'Landmark', 'Wilderness'],
  },
  faction: {
    label: 'Factions',
    shortLabel: 'Factions',
    color: '#c2591e',
    subtypes: ['Guild', 'Kingdom', 'Order', 'House', 'Syndicate', 'Army', 'Council', 'Rebel Group'],
  },
  item: {
    label: 'Items & Relics',
    shortLabel: 'Items',
    color: '#c74b7b',
    subtypes: ['Artifact', 'Weapon', 'Armor', 'Tool', 'Heirloom', 'Book', 'Key', 'Vessel'],
  },
  culture: {
    label: 'Cultures',
    shortLabel: 'Cultures',
    color: '#0071e3',
    subtypes: ['Tradition', 'Religion', 'Language', 'Law', 'Holiday', 'Art', 'Myth', 'Diet'],
  },
};

const RARITIES = ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary'];
const COLOR_SWATCHES = ['#2e6a50', '#0891b2', '#7c4a9c', '#b8761b', '#c2591e', '#c74b7b', '#0071e3', '#475569'];

export function WorldCodexWorkspace({
  projectId = 'default',
  initialTab = null,
  onConsumeInitialTab,
  entries,
  customCategories = [],
  onChangeCustomCategories,
  notes = [],
  maps = [],
  mindMaps = [],
  focusEntryId = null,
  onConsumeFocusEntry,
  onOpenNote,
  onOpenMap,
  onOpenMindMap,
  onChangeEntries,
  onNotice,
}: WorldCodexWorkspaceProps) {
  const [workspaceTab, setWorkspaceTab] = useState<'codex' | 'dictionaries'>('codex');
  const [filterKind, setFilterKind] = useState<'all' | WorldEntryKind>('all');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatColor, setNewCatColor] = useState(COLOR_SWATCHES[0]);
  const [newCatSubtypes, setNewCatSubtypes] = useState('');
  const [deleteCatTargetId, setDeleteCatTargetId] = useState<string | null>(null);
  const [reassignTargetKind, setReassignTargetKind] = useState<WorldEntryKind>('item');
  const [presetPickerOpen, setPresetPickerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    kind: WorldEntryKind;
    name: string;
    subtype: string;
    rarity: string;
    origin: string;
    summary: string;
    properties: string;
    costOrDrawback: string;
    notes: string;
    tagsInput: string;
    color: string;
    imageUrl?: string;
    imageFrame?: ImageFrame;
  }>({
    kind: 'species',
    name: '',
    subtype: 'Fauna',
    rarity: 'Common',
    origin: '',
    summary: '',
    properties: '',
    costOrDrawback: '',
    notes: '',
    tagsInput: '',
    color: KIND_META.species.color,
  });

  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const visibleEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries
      .filter((e) => {
        if (filterKind !== 'all' && e.kind !== filterKind) return false;
        if (!q) return true;
        return (
          e.name.toLowerCase().includes(q) ||
          (e.subtype ?? '').toLowerCase().includes(q) ||
          (e.origin ?? '').toLowerCase().includes(q) ||
          (e.summary ?? '').toLowerCase().includes(q) ||
          e.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [entries, filterKind, query]);

  const entryBacklinks = useMemo(() => {
    if (!editingId) return {notes: [] as FlatNoteRef[], maps: [] as StoryMap[], mindMaps: [] as MindMap[]};
    const target = entries.find((e) => e.id === editingId);
    const name = target?.name.trim() ?? '';
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nameRegex = name.length >= 2 ? new RegExp(`\\b${esc}\\b`, 'i') : null;

    const linkedNotes = notes.filter((n) => {
      if (n.node.linkedWorldEntryIds?.includes(editingId)) return true;
      if (nameRegex) {
        const plain = stripHtml(n.node.content);
        if (nameRegex.test(plain) || nameRegex.test(n.name)) return true;
      }
      return false;
    });
    const linkedMaps = maps.filter((m) =>
      m.locations.some((loc) => loc.linkedWorldEntryId === editingId)
    );
    const linkedMindMaps = mindMaps.filter((mm) =>
      mm.nodes.some((nd) => nd.linkedWorldEntryId === editingId)
    );
    return {notes: linkedNotes, maps: linkedMaps, mindMaps: linkedMindMaps};
  }, [editingId, entries, notes, maps, mindMaps]);

  const customCategoryById = useMemo(() => {
    const map = new Map<string, WorldEntryCategory>();
    for (const c of customCategories) map.set(c.id, c);
    return map;
  }, [customCategories]);

  const getCategoryMeta = (
    kind: WorldEntryKind
  ): {label: string; shortLabel: string; color: string; subtypes: string[]; isCustom: boolean} => {
    if (Object.prototype.hasOwnProperty.call(KIND_META, kind)) {
      const m = KIND_META[kind as BuiltInWorldEntryKind];
      return {...m, isCustom: false};
    }
    const custom = customCategoryById.get(kind);
    if (custom) {
      return {
        label: custom.label,
        shortLabel: custom.label,
        color: custom.color,
        subtypes: custom.subtypes ?? [],
        isCustom: true,
      };
    }
    return {
      label: 'Custom',
      shortLabel: 'Custom',
      color: '#475569',
      subtypes: [],
      isCustom: true,
    };
  };

  const allCategoryTabs = useMemo(
    () => [
      {id: 'all' as const, label: 'All'},
      {id: 'species' as WorldEntryKind, label: 'Species'},
      {id: 'material' as WorldEntryKind, label: 'Materials'},
      {id: 'item' as WorldEntryKind, label: 'Items'},
      {id: 'spell' as WorldEntryKind, label: 'Spells'},
      {id: 'place' as WorldEntryKind, label: 'Places'},
      {id: 'faction' as WorldEntryKind, label: 'Factions'},
      {id: 'culture' as WorldEntryKind, label: 'Cultures'},
      ...customCategories.map((c) => ({id: c.id as WorldEntryKind, label: c.label})),
    ],
    [customCategories]
  );

  const openCreate = (kind: WorldEntryKind = filterKind === 'all' ? 'species' : filterKind) => {
    const meta = getCategoryMeta(kind);
    setEditingId(null);
    setDraft({
      kind,
      name: '',
      subtype: meta.subtypes[0] ?? '',
      rarity: 'Common',
      origin: '',
      summary: '',
      properties: '',
      costOrDrawback: '',
      notes: '',
      tagsInput: '',
      color: meta.color,
      imageUrl: undefined,
      imageFrame: undefined,
    });
    setModalOpen(true);
  };

  const openEdit = (entry: WorldEntry) => {
    const meta = getCategoryMeta(entry.kind);
    setEditingId(entry.id);
    setDraft({
      kind: entry.kind,
      name: entry.name,
      subtype: entry.subtype ?? meta.subtypes[0] ?? '',
      rarity: entry.rarity ?? 'Common',
      origin: entry.origin ?? '',
      summary: entry.summary ?? '',
      properties: entry.properties ?? '',
      costOrDrawback: entry.costOrDrawback ?? '',
      notes: entry.notes ?? '',
      tagsInput: entry.tags.join(', '),
      color: entry.color,
      imageUrl: entry.imageUrl,
      imageFrame: entry.imageFrame,
    });
    setModalOpen(true);
  };

  const handleApplyWorldTemplate = (tpl: UnifiedTemplate) => {
    if (!tpl.world) return;
    const w = tpl.world;
    setEditingId(null);
    setDraft({
      kind: w.kind,
      name: '',
      subtype: w.subtype ?? '',
      rarity: w.rarity ?? 'Common',
      origin: w.origin ?? '',
      summary: w.summary ?? '',
      properties: w.properties ?? '',
      costOrDrawback: w.costOrDrawback ?? '',
      notes: w.notes ?? '',
      tagsInput: w.tags.join(', '),
      color: w.color,
      imageUrl: undefined,
      imageFrame: undefined,
    });
    setModalOpen(true);
  };

  const handleSaveDraftAsTemplate = () => {
    const label = draft.name.trim() || `${getCategoryMeta(draft.kind).shortLabel} Template`;
    addUserTemplate({
      scope: 'world',
      name: label,
      description: draft.summary.trim() || `Reusable ${getCategoryMeta(draft.kind).label} prompt`,
      world: {
        kind: draft.kind,
        subtype: draft.subtype.trim() || undefined,
        rarity: draft.rarity || undefined,
        origin: draft.origin.trim() || undefined,
        summary: draft.summary.trim() || undefined,
        properties: draft.properties.trim() || undefined,
        costOrDrawback: draft.costOrDrawback.trim() || undefined,
        notes: draft.notes.trim() || undefined,
        tags: draft.tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        color: draft.color,
      },
    });
    onNotice(`Saved "${label}" as a reusable template.`);
  };

  const handleAddCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onChangeCustomCategories) return;
    const label = newCatLabel.trim().slice(0, 40);
    if (!label) {
      onNotice('Enter a category name first.', 'error');
      return;
    }
    const lower = label.toLowerCase();
    const dupBuiltIn = BUILTIN_KINDS.some(
      (k) => KIND_META[k].label.toLowerCase() === lower || KIND_META[k].shortLabel.toLowerCase() === lower
    );
    const dupCustom = customCategories.some((c) => c.label.toLowerCase() === lower);
    if (dupBuiltIn || dupCustom) {
      onNotice(`A category named "${label}" already exists.`, 'error');
      return;
    }
    const subtypes = Array.from(
      new Set(
        newCatSubtypes
          .split(',')
          .map((s) => s.trim().slice(0, 40))
          .filter(Boolean)
      )
    ).slice(0, 30);
    const created: WorldEntryCategory = {
      id: generateId('wcat'),
      label,
      color: newCatColor,
      ...(subtypes.length > 0 ? {subtypes} : {}),
    };
    onChangeCustomCategories([...customCategories, created]);
    setNewCatLabel('');
    setNewCatSubtypes('');
    setFilterKind(created.id);
    onNotice(`Added category "${label}".`);
  };

  const handleRequestDeleteCategory = (catId: string) => {
    const count = entries.filter((e) => e.kind === catId).length;
    if (count === 0) {
      onChangeCustomCategories?.(customCategories.filter((c) => c.id !== catId));
      if (filterKind === catId) setFilterKind('all');
      onNotice('Category removed.');
      return;
    }
    setReassignTargetKind('item');
    setDeleteCatTargetId(catId);
  };

  const handleConfirmDeleteCategory = (catId: string) => {
    const cat = customCategoryById.get(catId);
    onChangeEntries(
      entries.map((entry) =>
        entry.kind === catId ? {...entry, kind: reassignTargetKind} : entry
      )
    );
    onChangeCustomCategories?.(customCategories.filter((c) => c.id !== catId));
    if (filterKind === catId) setFilterKind('all');
    setDeleteCatTargetId(null);
    onNotice(
      `Removed "${cat?.label ?? 'Category'}" and moved its entries to ${getCategoryMeta(reassignTargetKind).shortLabel}.`
    );
  };

  const onConsumeFocusEntryRef = useRef(onConsumeFocusEntry);
  onConsumeFocusEntryRef.current = onConsumeFocusEntry;
  const lastConsumedFocusRef = useRef<string | null>(null);

  const onConsumeInitialTabRef = useRef(onConsumeInitialTab);
  onConsumeInitialTabRef.current = onConsumeInitialTab;

  useEffect(() => {
    if (!initialTab) return;
    setWorkspaceTab(initialTab);
    onConsumeInitialTabRef.current?.();
  }, [initialTab]);

  useEffect(() => {
    if (!focusEntryId) {
      lastConsumedFocusRef.current = null;
      return;
    }
    if (lastConsumedFocusRef.current === focusEntryId) return;
    lastConsumedFocusRef.current = focusEntryId;
    const match = entries.find((e) => e.id === focusEntryId);
    if (match) {
      setWorkspaceTab('codex');
      setFilterKind('all');
      openEdit(match);
    }
    onConsumeFocusEntryRef.current?.();
  }, [focusEntryId, entries]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      onNotice('Give this entry a name first.', 'error');
      return;
    }
    const tags = Array.from(
      new Set(
        draft.tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      )
    );
    const now = new Date().toISOString();

    if (editingId) {
      onChangeEntries(
        entries.map((item) =>
          item.id === editingId
            ? {
                ...item,
                kind: draft.kind,
                name,
                subtype: draft.subtype.trim(),
                rarity: draft.rarity,
                origin: draft.origin.trim(),
                summary: draft.summary.trim(),
                properties: draft.properties.trim(),
                costOrDrawback: draft.costOrDrawback.trim(),
                notes: draft.notes.trim(),
                tags,
                color: draft.color,
                imageUrl: draft.imageUrl,
                imageFrame: draft.imageFrame,
                updatedAt: now,
              }
            : item
        )
      );
      onNotice(`Updated "${name}".`);
    } else {
      const created: WorldEntry = {
        id: generateId('we'),
        kind: draft.kind,
        name,
        subtype: draft.subtype.trim(),
        rarity: draft.rarity,
        origin: draft.origin.trim(),
        summary: draft.summary.trim(),
        properties: draft.properties.trim(),
        costOrDrawback: draft.costOrDrawback.trim(),
        notes: draft.notes.trim(),
        tags,
        color: draft.color,
        pinned: false,
        imageUrl: draft.imageUrl,
        imageFrame: draft.imageFrame,
        createdAt: now,
        updatedAt: now,
      };
      onChangeEntries([created, ...entries]);
      onNotice(`Added "${name}".`);
    }
    setModalOpen(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rawUrl = await readFileAsRawDataUrl(file);
      setCropSrc(rawUrl);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Could not load image.', 'error');
    }
  };

  const KindIcon = ({kind, className}: {kind: WorldEntryKind; className?: string}) => {
    if (kind === 'species') return <Leaf className={className} />;
    if (kind === 'material') return <Gem className={className} />;
    if (kind === 'place') return <MapPin className={className} />;
    if (kind === 'faction') return <Shield className={className} />;
    if (kind === 'item') return <Sword className={className} />;
    if (kind === 'culture') return <Crown className={className} />;
    if (kind === 'spell') return <Sparkles className={className} />;
    return <Tag className={className} />;
  };

  return (
    <div className="animate-glass-note flex h-full min-h-0 flex-col overflow-hidden">
      {/* Clean top view switcher: Lore Entries | Dictionaries */}
      <div className="shrink-0 border-b border-white/35 px-5 py-2.5 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            role="tablist"
            aria-label="World DB views"
            className="relative grid grid-cols-2 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/2)] rounded-lg bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-white/20"
              style={{
                transform:
                  workspaceTab === 'dictionaries' ? 'translateX(100%)' : 'translateX(0%)',
              }}
            />
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === 'codex'}
              onClick={() => setWorkspaceTab('codex')}
              className={`relative z-10 flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1 text-xs font-medium transition-colors duration-150 ${
                workspaceTab === 'codex'
                  ? 'text-[#0058B8] dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Lore Entries
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === 'dictionaries'}
              onClick={() => setWorkspaceTab('dictionaries')}
              className={`relative z-10 flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1 text-xs font-medium transition-colors duration-150 ${
                workspaceTab === 'dictionaries'
                  ? 'text-[#0058B8] dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
              Dictionaries
            </button>
          </div>

          {workspaceTab === 'codex' && (
            <div className="flex items-center gap-2">
              <div className="relative w-44">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search codex..."
                  className="glass-input w-full py-1.5 pl-8 pr-6 text-xs outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setTemplatesOpen(true)}
                className="glass-btn px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                title="Start from a World DB template"
              >
                <LayoutTemplate className="h-3.5 w-3.5" />
                Templates
              </button>
              <button
                type="button"
                onClick={() => openCreate()}
                className="glass-btn-primary px-3.5 py-1.5 text-xs font-medium whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                New Entry
              </button>
            </div>
          )}
        </div>
      </div>

      {workspaceTab === 'dictionaries' ? (
        <WorldDictionariesView projectId={projectId} onNotice={onNotice} />
      ) : (
        <>
          {/* Category Filter Bar */}
          <div className="dict-panel-enter shrink-0 border-b border-white/25 px-5 py-2 dark:border-white/[0.07]">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {allCategoryTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterKind(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                      filterKind === tab.id
                        ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                        : 'text-zinc-600 hover:bg-zinc-900/[0.05] hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                {onChangeCustomCategories && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteCatTargetId(null);
                      setCategoryModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-dashed border-zinc-400/55 px-3 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:border-[#007AFF] hover:text-[#0058B8] dark:border-white/25 dark:text-zinc-300 dark:hover:border-[#5AC8FA] dark:hover:text-white"
                    title="Create or manage custom World DB categories"
                  >
                    <Plus className="h-3 w-3" />
                    Category
                  </button>
                )}
              </div>
            </div>
          </div>

      {/* Card Grid */}
      <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
        {visibleEntries.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-16 text-center">
            <span className="glass-btn flex h-14 w-14 items-center justify-center rounded-3xl text-zinc-600 dark:text-zinc-200">
              <FlaskConical className="h-6 w-6" />
            </span>
            <h3
              className="mt-4 text-xl font-semibold text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {entries.length === 0 ? 'Build your world database' : 'No matching entries'}
            </h3>
            <p className="mt-1.5 max-w-sm text-sm text-zinc-600 dark:text-zinc-300/80">
              Track species, materials, items, spells, places, factions, and cultures in one searchable codex.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              {entries.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeEntries(createSampleWorldEntries());
                    onNotice('Loaded sample species, materials, spells, and places.');
                  }}
                  className="glass-btn px-4 py-2 text-xs font-medium"
                >
                  Load Samples
                </button>
              )}
              <button
                type="button"
                onClick={() => openCreate()}
                className="glass-btn-primary px-5 py-2 text-xs font-medium"
              >
                <Plus className="h-4 w-4" />
                Add Entry
              </button>
            </div>
          </div>
        ) : (
          <div key={`${filterKind}-${query ? 'q' : 'all'}`} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleEntries.map((entry, idx) => (
              <article
                key={entry.id}
                onClick={() => openEdit(entry)}
                style={{animationDelay: `${Math.min(idx, 12) * 28}ms`}}
                className="project-card animate-card-in perf-card group cursor-pointer overflow-hidden rounded-2xl border border-white/55 bg-white/68 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/84 dark:border-white/14 dark:bg-zinc-900/62 dark:hover:bg-zinc-900/80"
              >
                {entry.imageUrl && (
                  <img
                    src={entry.imageUrl}
                    alt={entry.name}
                    style={getImageFrameStyle(entry.imageFrame)}
                    className="mb-3 h-32 w-full rounded-xl object-cover"
                  />
                )}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                      style={{backgroundColor: entry.color}}
                    >
                      <KindIcon kind={entry.kind} className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <h3
                        className="truncate text-[15px] font-semibold text-zinc-900 dark:text-zinc-50"
                        style={{fontFamily: 'var(--font-display)'}}
                      >
                        {entry.name}
                      </h3>
                      <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {[entry.subtype, entry.rarity].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeEntries(
                        entries.map((item) =>
                          item.id === entry.id ? {...item, pinned: !item.pinned} : item
                        )
                      );
                    }}
                    aria-label={entry.pinned ? 'Unpin entry' : 'Pin entry'}
                    className={`glass-icon-btn h-6 w-6 shrink-0 ${entry.pinned ? '!text-amber-500' : 'opacity-45 group-hover:opacity-100'}`}
                  >
                    <Pin className="h-3 w-3" />
                  </button>
                </div>

                {entry.summary && (
                  <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300/85">
                    {entry.summary}
                  </p>
                )}

                {entry.origin && (
                  <p className="mt-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                    Origin: {entry.origin}
                  </p>
                )}

                {entry.tags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {entry.tags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-zinc-900/[0.06] px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Entry Modal */}
      {modalOpen && (
        <div
          className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="animate-glass-modal max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-3xl border border-white/55 bg-white/96 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
          >
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />

            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50" style={{fontFamily: 'var(--font-display)'}}>
                {editingId ? 'Edit Entry' : 'New Codex Entry'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="glass-icon-btn h-7 w-7" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Kind Switcher */}
            <div className="flex flex-wrap gap-1 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]">
              {[...BUILTIN_KINDS, ...customCategories.map((c) => c.id)].map((k) => {
                const meta = getCategoryMeta(k);
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        kind: k,
                        subtype: meta.subtypes[0] ?? '',
                        color: meta.color,
                      }))
                    }
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      draft.kind === k
                        ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {meta.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-[1fr_auto_auto] gap-2">
              <input
                type="text"
                autoFocus
                value={draft.name}
                onChange={(e) => setDraft((d) => ({...d, name: e.target.value}))}
                placeholder="Name"
                className="glass-input px-3 py-2 text-sm font-medium outline-none"
              />
              <button
                type="button"
                onClick={() => setPresetPickerOpen(true)}
                className="glass-btn px-3 py-2 text-xs"
                title="Choose preset artwork"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Presets
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="glass-btn px-3 py-2 text-xs"
                title="Upload image"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {draft.imageUrl ? 'Change' : 'Upload'}
              </button>
            </div>

            {draft.imageUrl && (
              <div className="animate-card-in relative">
                <img
                  src={draft.imageUrl}
                  alt=""
                  style={getImageFrameStyle(draft.imageFrame)}
                  className="h-32 w-full rounded-xl object-cover"
                />
                <div className="absolute right-2 top-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCropSrc(draft.imageUrl ?? null)}
                    className="glass-icon-btn h-6 w-6 bg-black/55 text-white"
                    title="Reposition & frame image"
                    aria-label="Reposition image"
                  >
                    <Crop className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({...d, imageUrl: undefined, imageFrame: undefined}))
                    }
                    className="glass-icon-btn h-6 w-6 bg-black/55 text-white"
                    aria-label="Remove image"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-zinc-500">
                Type / School
                <input
                  list="codex-subtypes"
                  value={draft.subtype}
                  onChange={(e) => setDraft((d) => ({...d, subtype: e.target.value}))}
                  className="glass-input mt-0.5 w-full px-2.5 py-1.5 text-xs outline-none"
                />
                <datalist id="codex-subtypes">
                  {getCategoryMeta(draft.kind).subtypes.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </label>
              <label className="text-[11px] text-zinc-500">
                Rarity
                <select
                  value={draft.rarity}
                  onChange={(e) => setDraft((d) => ({...d, rarity: e.target.value}))}
                  className="glass-input mt-0.5 w-full cursor-pointer px-2.5 py-1.5 text-xs outline-none"
                >
                  {RARITIES.map((r) => (
                    <option key={r} value={r} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-zinc-500">Color</span>
              <ColorSwatchPicker
                value={draft.color}
                onChange={(swatch) => setDraft((d) => ({...d, color: swatch}))}
                swatches={COLOR_SWATCHES}
                size="xs"
                showHexInput
                ariaLabel="Entry color"
              />
            </div>

            <input
              type="text"
              value={draft.origin}
              onChange={(e) => setDraft((d) => ({...d, origin: e.target.value}))}
              placeholder={
                draft.kind === 'species'
                  ? 'Habitat / Region'
                  : draft.kind === 'material'
                    ? 'Where found / Source'
                    : draft.kind === 'place'
                      ? 'Region / Continent / Kingdom'
                      : draft.kind === 'faction'
                        ? 'Headquarters / Territory'
                        : draft.kind === 'item'
                          ? 'Current owner / Creator / Location'
                          : draft.kind === 'culture'
                            ? 'People / Region / Era'
                            : 'Tradition / Origin'
              }
              className="glass-input w-full px-3 py-1.5 text-xs outline-none"
            />

            <textarea
              rows={2}
              value={draft.summary}
              onChange={(e) => setDraft((d) => ({...d, summary: e.target.value}))}
              placeholder="Short summary..."
              className="glass-input w-full resize-none rounded-2xl px-3 py-2 text-xs outline-none"
            />

            <textarea
              rows={2}
              value={draft.properties}
              onChange={(e) => setDraft((d) => ({...d, properties: e.target.value}))}
              placeholder={
                draft.kind === 'spell'
                  ? 'Effects & capabilities...'
                  : draft.kind === 'place'
                    ? 'Climate, architecture, landmarks, culture...'
                    : draft.kind === 'faction'
                      ? 'Goals, leadership, allies, emblem...'
                      : draft.kind === 'item'
                        ? 'Appearance, powers, craftsmanship...'
                        : draft.kind === 'culture'
                          ? 'Customs, values, beliefs, ceremonies...'
                          : 'Traits, uses, or properties...'
              }
              className="glass-input w-full resize-none rounded-2xl px-3 py-2 text-xs outline-none"
            />

            <textarea
              rows={2}
              value={draft.costOrDrawback}
              onChange={(e) => setDraft((d) => ({...d, costOrDrawback: e.target.value}))}
              placeholder={
                draft.kind === 'spell'
                  ? 'Cost, components, or drawbacks...'
                  : draft.kind === 'place'
                    ? 'Hazards, tensions, or hidden secrets...'
                    : draft.kind === 'faction'
                      ? 'Rivals, internal fractures, or secrets...'
                      : draft.kind === 'item'
                        ? 'Curse, limits, or maintenance cost...'
                        : draft.kind === 'culture'
                          ? 'Taboos, conflicts, or misconceptions...'
                          : 'Risks, weaknesses, or drawbacks...'
              }
              className="glass-input w-full resize-none rounded-2xl px-3 py-2 text-xs outline-none"
            />

            <input
              type="text"
              value={draft.tagsInput}
              onChange={(e) => setDraft((d) => ({...d, tagsInput: e.target.value}))}
              placeholder="Tags (comma-separated, e.g. Alpine, Healing, Rare)"
              className="glass-input w-full px-3 py-1.5 text-xs outline-none"
            />

            {editingId &&
              (entryBacklinks.notes.length > 0 ||
                entryBacklinks.maps.length > 0 ||
                entryBacklinks.mindMaps.length > 0) && (
                <div className="rounded-2xl border border-zinc-900/10 bg-zinc-900/[0.03] px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.04]">
                  <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    Used in
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {entryBacklinks.notes.map((n) => (
                      <button
                        key={`bl-n-${n.id}`}
                        type="button"
                        onClick={() => {
                          setModalOpen(false);
                          onOpenNote?.(n.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-[#007AFF]/25 bg-[#007AFF]/10 px-2 py-0.5 text-[11px] font-medium text-[#0058B8] transition hover:bg-[#007AFF]/20 dark:border-[#5AC8FA]/30 dark:bg-[#5AC8FA]/15 dark:text-[#7DD3FC]"
                      >
                        <FileText className="h-3 w-3" />
                        {n.name}
                      </button>
                    ))}
                    {entryBacklinks.maps.map((m) => (
                      <button
                        key={`bl-m-${m.id}`}
                        type="button"
                        onClick={() => {
                          setModalOpen(false);
                          onOpenMap?.(m.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-800 transition hover:bg-emerald-500/20 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-200"
                      >
                        <Compass className="h-3 w-3" />
                        {m.name}
                      </button>
                    ))}
                    {entryBacklinks.mindMaps.map((mm) => (
                      <button
                        key={`bl-mm-${mm.id}`}
                        type="button"
                        onClick={() => {
                          setModalOpen(false);
                          onOpenMindMap?.(mm.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-purple-500/30 bg-purple-500/10 px-2 py-0.5 text-[11px] font-medium text-purple-800 transition hover:bg-purple-500/20 dark:border-purple-400/30 dark:bg-purple-400/15 dark:text-purple-200"
                      >
                        <Share2 className="h-3 w-3" />
                        {mm.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

            <div className="flex items-center justify-between pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeEntries(entries.filter((item) => item.id !== editingId));
                      setModalOpen(false);
                      onNotice('Entry deleted.');
                    }}
                    className="glass-btn px-3 py-1.5 text-xs text-red-600 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveDraftAsTemplate}
                  className="glass-btn px-3 py-1.5 text-xs font-medium"
                  title="Save these fields as a reusable starter template"
                >
                  <LayoutTemplate className="h-3.5 w-3.5" />
                  Save Template
                </button>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="glass-btn px-4 py-1.5 text-xs font-medium">
                  Cancel
                </button>
                <button type="submit" className="glass-btn-primary px-5 py-1.5 text-xs font-medium">
                  Save
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Custom Categories Modal */}
      {categoryModalOpen && onChangeCustomCategories && (
        <div
          className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setCategoryModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-glass-modal max-h-[85vh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl border border-white/55 bg-white/96 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
          >
            <div className="flex items-center justify-between">
              <h3
                className="text-lg font-semibold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                Custom Categories
              </h3>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(false)}
                className="glass-icon-btn h-7 w-7"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddCustomCategory} className="space-y-2.5">
              <input
                type="text"
                autoFocus
                value={newCatLabel}
                onChange={(e) => setNewCatLabel(e.target.value)}
                placeholder="Category name (e.g. Vehicles, Deities, Laws)"
                maxLength={40}
                className="glass-input w-full px-3 py-2 text-xs outline-none"
              />
              <input
                type="text"
                value={newCatSubtypes}
                onChange={(e) => setNewCatSubtypes(e.target.value)}
                placeholder="Default subtypes (optional, comma-separated)"
                className="glass-input w-full px-3 py-1.5 text-xs outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-zinc-500">Color</span>
                  <ColorSwatchPicker
                    value={newCatColor}
                    onChange={setNewCatColor}
                    swatches={COLOR_SWATCHES}
                    size="xs"
                    showHexInput
                    ariaLabel="Category color"
                  />
                </div>
                <button
                  type="submit"
                  className="glass-btn-primary px-3.5 py-1.5 text-xs font-medium whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </form>

            {customCategories.length > 0 ? (
              <div className="space-y-2 border-t border-zinc-900/10 pt-3 dark:border-white/10">
                {customCategories.map((cat) => {
                  const count = entries.filter((e) => e.kind === cat.id).length;
                  const confirming = deleteCatTargetId === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className="rounded-2xl border border-zinc-900/10 bg-zinc-900/[0.03] px-3 py-2 dark:border-white/10 dark:bg-white/[0.04]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{backgroundColor: cat.color}}
                          />
                          <span className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                            {cat.label}
                          </span>
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {count}
                          </span>
                        </div>
                        {!confirming && (
                          <button
                            type="button"
                            onClick={() => handleRequestDeleteCategory(cat.id)}
                            className="glass-icon-btn h-6 w-6 text-red-600 dark:text-red-400"
                            title="Delete category"
                            aria-label={`Delete ${cat.label}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      {confirming && (
                        <div className="mt-2 space-y-2 border-t border-zinc-900/10 pt-2 dark:border-white/10">
                          <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                            Move {count} existing {count === 1 ? 'entry' : 'entries'} to:
                          </p>
                          <div className="flex items-center gap-2">
                            <select
                              value={reassignTargetKind}
                              onChange={(e) => setReassignTargetKind(e.target.value)}
                              className="glass-input flex-1 px-2 py-1 text-xs outline-none"
                            >
                              {BUILTIN_KINDS.map((k) => (
                                <option
                                  key={k}
                                  value={k}
                                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                                >
                                  {KIND_META[k].label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setDeleteCatTargetId(null)}
                              className="glass-btn px-2.5 py-1 text-xs"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmDeleteCategory(cat.id)}
                              className="rounded-xl bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="border-t border-zinc-900/10 pt-3 text-center text-xs text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                Built-in categories stay untouched. Add your own above.
              </p>
            )}
          </div>
        </div>
      )}

      <PresetImagePicker
        open={presetPickerOpen}
        defaultCategory={
          draft.kind === 'species' ? 'fauna' : draft.kind === 'place' ? 'places' : 'things'
        }
        selectedUrl={draft.imageUrl}
        title="Choose Codex Artwork"
        onSelect={(preset) =>
          setDraft((d) => ({
            ...d,
            imageUrl: preset.url,
            imageFrame: undefined,
            color: preset.accentColor,
          }))
        }
        onClose={() => setPresetPickerOpen(false)}
      />
      <ImageCropModal
        open={Boolean(cropSrc)}
        src={cropSrc}
        title="Reposition Entry Artwork"
        defaultAspect="free"
        initialFrame={cropSrc === draft.imageUrl ? draft.imageFrame : undefined}
        defaultMaxDim={1280}
        onCancel={() => setCropSrc(null)}
        onConfirm={(dataUrl, frame) => {
          setDraft((d) => ({...d, imageUrl: dataUrl, imageFrame: frame}));
          setCropSrc(null);
        }}
      />
      <TemplatesModal
        open={templatesOpen}
        initialScope="world"
        customWorldCategories={customCategories}
        onApplyTemplate={handleApplyWorldTemplate}
        onClose={() => setTemplatesOpen(false)}
      />
        </>
      )}
    </div>
  );
}
