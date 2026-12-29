import {useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  FileText,
  FlaskConical,
  GitBranch,
  Lightbulb,
  Link2,
  Map as MapIcon,
  Search,
  Share2,
  Unlink,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterProfile,
  FileNode,
  MindMap,
  Project,
  StoryMap,
  Timeline,
  WorldEntry,
} from '../types.ts';
import {countWordStats, collectNotesWithPath, generateId} from '../utils/storage.ts';
import {ProjectCover} from './ProjectCover.tsx';

export interface CarryOverSelection {
  noteIds: string[];
  characterIds: string[];
  worldEntryIds: string[];
  timelineIds: string[];
  mindMapIds: string[];
  mapIds: string[];
  ideaIndices: number[];
}

export interface CarryOverResult {
  notes: FileNode[];
  characters: CharacterProfile[];
  worldEntries: WorldEntry[];
  timelines: Timeline[];
  mindMaps: MindMap[];
  maps: StoryMap[];
  savedIdeas: string[];
  totalCount: number;
}

type CarryTab =
  | 'notes'
  | 'characters'
  | 'world'
  | 'timelines'
  | 'mindmaps'
  | 'maps'
  | 'ideas';

interface SeriesLinkModalProps {
  open: boolean;
  activeProject: Project;
  allProjects: Project[];
  onUpdateSeriesName: (projectId: string, seriesName: string) => void;
  onToggleLinkProject: (projectAId: string, projectBId: string) => void;
  onCarryOver: (sourceProject: Project, payload: CarryOverResult) => void;
  onClose: () => void;
}

const EMPTY_SEL: CarryOverSelection = {
  noteIds: [],
  characterIds: [],
  worldEntryIds: [],
  timelineIds: [],
  mindMapIds: [],
  mapIds: [],
  ideaIndices: [],
};

function remapLoreHtml(html: string, idMap: Map<string, string>): string {
  if (!html || idMap.size === 0) return html;
  let out = html;
  for (const [oldId, newId] of idMap.entries()) {
    if (!oldId || oldId === newId) continue;
    out = out.split(oldId).join(newId);
  }
  return out;
}

export function buildCarryOverPayload(
  source: Project,
  sel: CarryOverSelection
): CarryOverResult {
  const now = new Date().toISOString();
  const idMap = new Map<string, string>();
  const sourceNotes = collectNotesWithPath(source.nodes);

  // Pre-allocate IDs so cross-references between copied entities remap seamlessly
  const pickedNotes = sourceNotes.filter((n) => sel.noteIds.includes(n.id));
  for (const n of pickedNotes) idMap.set(n.id, generateId('note'));

  const pickedChars = (source.characters ?? []).filter((c) => sel.characterIds.includes(c.id));
  for (const c of pickedChars) idMap.set(c.id, generateId('char'));

  const pickedWorld = (source.worldEntries ?? []).filter((w) => sel.worldEntryIds.includes(w.id));
  for (const w of pickedWorld) idMap.set(w.id, generateId('world'));

  const pickedTimelines = (source.timelines ?? []).filter((t) => sel.timelineIds.includes(t.id));
  for (const tl of pickedTimelines) {
    idMap.set(tl.id, generateId('tl'));
    for (const p of tl.periods) idMap.set(p.id, generateId('period'));
    for (const ev of tl.events) idMap.set(ev.id, generateId('ev'));
  }

  const pickedMindMaps = (source.mindMaps ?? []).filter((m) => sel.mindMapIds.includes(m.id));
  for (const mm of pickedMindMaps) {
    idMap.set(mm.id, generateId('mm'));
    for (const cat of mm.categories) idMap.set(cat.id, generateId('cat'));
    for (const nd of mm.nodes) idMap.set(nd.id, generateId('mnode'));
  }

  const pickedMaps = (source.maps ?? []).filter((m) => sel.mapIds.includes(m.id));
  for (const mp of pickedMaps) {
    idMap.set(mp.id, generateId('map'));
    for (const loc of mp.locations) idMap.set(loc.id, generateId('pin'));
    for (const tok of mp.tokens) idMap.set(tok.id, generateId('tok'));
    for (const pt of mp.paths) idMap.set(pt.id, generateId('path'));
  }

  const mapId = (id?: string) => (id ? idMap.get(id) ?? id : undefined);
  const mapIds = (ids?: string[]) => (ids ? ids.map((id) => idMap.get(id) ?? id) : undefined);

  const characters: CharacterProfile[] = pickedChars.map((c) => ({
    ...c,
    id: idMap.get(c.id)!,
    links: (c.links ?? []).map((lnk) => ({
      ...lnk,
      id: generateId('clink'),
      targetId: idMap.get(lnk.targetId) ?? lnk.targetId,
    })),
    createdAt: now,
    updatedAt: now,
  }));

  const worldEntries: WorldEntry[] = pickedWorld.map((w) => ({
    ...w,
    id: idMap.get(w.id)!,
    tags: [...w.tags],
    createdAt: now,
    updatedAt: now,
  }));

  const timelines: Timeline[] = pickedTimelines.map((tl) => ({
    ...tl,
    id: idMap.get(tl.id)!,
    labels: [...tl.labels],
    periods: tl.periods.map((p) => ({...p, id: idMap.get(p.id)!})),
    events: tl.events.map((ev) => ({
      ...ev,
      id: idMap.get(ev.id)!,
      periodId: idMap.get(ev.periodId) ?? ev.periodId,
      labels: [...ev.labels],
      characterIds: mapIds(ev.characterIds) ?? [],
      connectedEventIds: mapIds(ev.connectedEventIds) ?? [],
      linkedNoteId: mapId(ev.linkedNoteId),
      linkedMapId: mapId(ev.linkedMapId),
      linkedPinId: mapId(ev.linkedPinId),
      createdAt: now,
      updatedAt: now,
    })),
    createdAt: now,
    updatedAt: now,
  }));

  const mindMaps: MindMap[] = pickedMindMaps.map((mm) => ({
    ...mm,
    id: idMap.get(mm.id)!,
    categories: mm.categories.map((cat) => ({...cat, id: idMap.get(cat.id)!})),
    nodes: mm.nodes.map((nd) => ({
      ...nd,
      id: idMap.get(nd.id)!,
      categoryId: idMap.get(nd.categoryId) ?? nd.categoryId,
      linkedCharacterId: mapId(nd.linkedCharacterId),
      linkedEventId: mapId(nd.linkedEventId),
      linkedTimelineId: mapId(nd.linkedTimelineId),
      linkedWorldEntryId: mapId(nd.linkedWorldEntryId),
    })),
    edges: mm.edges.map((ed) => ({
      ...ed,
      id: generateId('edge'),
      fromId: idMap.get(ed.fromId) ?? ed.fromId,
      toId: idMap.get(ed.toId) ?? ed.toId,
    })),
    createdAt: now,
    updatedAt: now,
  }));

  const maps: StoryMap[] = pickedMaps.map((mp) => ({
    ...mp,
    id: idMap.get(mp.id)!,
    locations: mp.locations.map((loc) => ({
      ...loc,
      id: idMap.get(loc.id)!,
      linkedWorldEntryId: mapId(loc.linkedWorldEntryId),
    })),
    tokens: mp.tokens.map((tok) => ({
      ...tok,
      id: idMap.get(tok.id)!,
      characterId: idMap.get(tok.characterId) ?? tok.characterId,
    })),
    paths: mp.paths.map((pt) => ({
      ...pt,
      id: idMap.get(pt.id)!,
      characterId: mapId(pt.characterId),
      travelerIds: mapIds(pt.travelerIds),
      parentPathId: mapId(pt.parentPathId),
      rejoinPathId: mapId(pt.rejoinPathId),
      points: pt.points.map((p) => ({...p})),
    })),
    createdAt: now,
    updatedAt: now,
  }));

  const notes: FileNode[] = pickedNotes.map((n) => ({
    ...n.node,
    id: idMap.get(n.id)!,
    content: remapLoreHtml(n.node.content, idMap),
    povCharacterId: mapId(n.node.povCharacterId),
    linkedNoteIds: (n.node.linkedNoteIds ?? [])
      .map((id) => idMap.get(id))
      .filter((id): id is string => Boolean(id)),
    linkedWorldEntryIds: (n.node.linkedWorldEntryIds ?? [])
      .map((id) => idMap.get(id))
      .filter((id): id is string => Boolean(id)),
    snapshots: [],
    comments: [],
    updatedAt: now,
  }));

  const savedIdeas = (source.savedIdeas ?? []).filter((_, idx) => sel.ideaIndices.includes(idx));

  return {
    notes,
    characters,
    worldEntries,
    timelines,
    mindMaps,
    maps,
    savedIdeas,
    totalCount:
      notes.length +
      characters.length +
      worldEntries.length +
      timelines.length +
      mindMaps.length +
      maps.length +
      savedIdeas.length,
  };
}

export function SeriesLinkModal({
  open,
  activeProject,
  allProjects,
  onUpdateSeriesName,
  onToggleLinkProject,
  onCarryOver,
  onClose,
}: SeriesLinkModalProps) {
  const [seriesInput, setSeriesInput] = useState('');
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<CarryTab>('characters');
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState<CarryOverSelection>(EMPTY_SEL);

  const otherBooks = useMemo(
    () => allProjects.filter((p) => p.id !== activeProject.id),
    [allProjects, activeProject.id]
  );

  const linkedIds = useMemo(
    () => new Set(activeProject.linkedProjectIds ?? []),
    [activeProject.linkedProjectIds]
  );

  const linkedBooks = useMemo(
    () => otherBooks.filter((p) => linkedIds.has(p.id)),
    [otherBooks, linkedIds]
  );

  useEffect(() => {
    if (open) {
      setSeriesInput(activeProject.seriesName ?? '');
      setSel(EMPTY_SEL);
      setQuery('');
    }
  }, [open, activeProject.id, activeProject.seriesName]);

  useEffect(() => {
    if (!open) return;
    setSelectedSourceId((prev) => {
      if (prev && linkedBooks.some((b) => b.id === prev)) return prev;
      return linkedBooks[0]?.id ?? null;
    });
  }, [open, linkedBooks]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const sourceProject = useMemo(
    () => linkedBooks.find((b) => b.id === selectedSourceId) ?? null,
    [linkedBooks, selectedSourceId]
  );

  const sourceNotes = useMemo(
    () => (sourceProject ? collectNotesWithPath(sourceProject.nodes) : []),
    [sourceProject]
  );

  const existingNames = useMemo(() => {
    return {
      notes: new Set(collectNotesWithPath(activeProject.nodes).map((n) => n.name.toLowerCase())),
      characters: new Set((activeProject.characters ?? []).map((c) => c.name.toLowerCase())),
      world: new Set((activeProject.worldEntries ?? []).map((w) => w.name.toLowerCase())),
      timelines: new Set((activeProject.timelines ?? []).map((t) => t.name.toLowerCase())),
      mindmaps: new Set((activeProject.mindMaps ?? []).map((m) => m.name.toLowerCase())),
      maps: new Set((activeProject.maps ?? []).map((m) => m.name.toLowerCase())),
      ideas: new Set((activeProject.savedIdeas ?? []).map((s) => s.toLowerCase())),
    };
  }, [activeProject]);

  if (!open) return null;

  const q = query.trim().toLowerCase();

  const toggleInArray = <T,>(arr: T[], value: T): T[] =>
    arr.includes(value) ? arr.filter((x) => x !== value) : [...arr, value];

  const selectedTotal =
    sel.noteIds.length +
    sel.characterIds.length +
    sel.worldEntryIds.length +
    sel.timelineIds.length +
    sel.mindMapIds.length +
    sel.mapIds.length +
    sel.ideaIndices.length;

  const tabs: Array<{id: CarryTab; label: string; count: number; selCount: number; Icon: typeof FileText}> =
    sourceProject
      ? [
          {id: 'characters', label: 'Characters', count: (sourceProject.characters ?? []).length, selCount: sel.characterIds.length, Icon: Users},
          {id: 'world', label: 'World DB', count: (sourceProject.worldEntries ?? []).length, selCount: sel.worldEntryIds.length, Icon: FlaskConical},
          {id: 'notes', label: 'Notes', count: sourceNotes.length, selCount: sel.noteIds.length, Icon: FileText},
          {id: 'timelines', label: 'Timelines', count: (sourceProject.timelines ?? []).length, selCount: sel.timelineIds.length, Icon: GitBranch},
          {id: 'mindmaps', label: 'Mind Maps', count: (sourceProject.mindMaps ?? []).length, selCount: sel.mindMapIds.length, Icon: Share2},
          {id: 'maps', label: 'Maps', count: (sourceProject.maps ?? []).length, selCount: sel.mapIds.length, Icon: MapIcon},
          {id: 'ideas', label: 'Ideas', count: (sourceProject.savedIdeas ?? []).length, selCount: sel.ideaIndices.length, Icon: Lightbulb},
        ]
      : [];

  const handleSelectAllCurrentTab = () => {
    if (!sourceProject) return;
    setSel((prev) => {
      if (activeTab === 'notes') {
        const ids = sourceNotes.filter((n) => !q || n.name.toLowerCase().includes(q)).map((n) => n.id);
        const allPicked = ids.length > 0 && ids.every((id) => prev.noteIds.includes(id));
        return {...prev, noteIds: allPicked ? prev.noteIds.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev.noteIds, ...ids]))};
      }
      if (activeTab === 'characters') {
        const ids = (sourceProject.characters ?? []).filter((c) => !q || c.name.toLowerCase().includes(q)).map((c) => c.id);
        const allPicked = ids.length > 0 && ids.every((id) => prev.characterIds.includes(id));
        return {...prev, characterIds: allPicked ? prev.characterIds.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev.characterIds, ...ids]))};
      }
      if (activeTab === 'world') {
        const ids = (sourceProject.worldEntries ?? []).filter((w) => !q || w.name.toLowerCase().includes(q)).map((w) => w.id);
        const allPicked = ids.length > 0 && ids.every((id) => prev.worldEntryIds.includes(id));
        return {...prev, worldEntryIds: allPicked ? prev.worldEntryIds.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev.worldEntryIds, ...ids]))};
      }
      if (activeTab === 'timelines') {
        const ids = (sourceProject.timelines ?? []).filter((t) => !q || t.name.toLowerCase().includes(q)).map((t) => t.id);
        const allPicked = ids.length > 0 && ids.every((id) => prev.timelineIds.includes(id));
        return {...prev, timelineIds: allPicked ? prev.timelineIds.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev.timelineIds, ...ids]))};
      }
      if (activeTab === 'mindmaps') {
        const ids = (sourceProject.mindMaps ?? []).filter((m) => !q || m.name.toLowerCase().includes(q)).map((m) => m.id);
        const allPicked = ids.length > 0 && ids.every((id) => prev.mindMapIds.includes(id));
        return {...prev, mindMapIds: allPicked ? prev.mindMapIds.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev.mindMapIds, ...ids]))};
      }
      if (activeTab === 'maps') {
        const ids = (sourceProject.maps ?? []).filter((m) => !q || m.name.toLowerCase().includes(q)).map((m) => m.id);
        const allPicked = ids.length > 0 && ids.every((id) => prev.mapIds.includes(id));
        return {...prev, mapIds: allPicked ? prev.mapIds.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev.mapIds, ...ids]))};
      }
      const indices = (sourceProject.savedIdeas ?? [])
        .map((s, idx) => ({s, idx}))
        .filter(({s}) => !q || s.toLowerCase().includes(q))
        .map(({idx}) => idx);
      const allPicked = indices.length > 0 && indices.every((idx) => prev.ideaIndices.includes(idx));
      return {
        ...prev,
        ideaIndices: allPicked
          ? prev.ideaIndices.filter((i) => !indices.includes(i))
          : Array.from(new Set([...prev.ideaIndices, ...indices])),
      };
    });
  };

  const handleConfirmCarryOver = () => {
    if (!sourceProject || selectedTotal === 0) return;
    const payload = buildCarryOverPayload(sourceProject, sel);
    onCarryOver(sourceProject, payload);
    setSel(EMPTY_SEL);
  };

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="series-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-md dark:border-white/18 dark:bg-zinc-900/95"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-900/10 px-6 py-4 dark:border-white/10">
          <div className="flex min-w-0 items-center gap-3">
            <ProjectCover
              title={activeProject.title}
              coverUrl={activeProject.coverUrl}
              coverFrame={activeProject.coverFrame}
              accentColor={activeProject.accentColor}
              compact
              className="h-10 w-7 shrink-0 rounded-md shadow-sm"
            />
            <div className="min-w-0">
              <h3
                id="series-modal-title"
                className="truncate text-lg font-semibold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                Series & Linked Books
              </h3>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                Link books in the same series and carry over notes, characters, maps, timelines, or World DB entries into{' '}
                <span className="font-medium text-zinc-700 dark:text-zinc-200">{activeProject.title}</span>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close series dialog"
            className="glass-icon-btn h-8 w-8 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-zinc-900/10 overflow-hidden dark:divide-white/10 md:grid-cols-[270px_minmax(0,1fr)] md:divide-x md:divide-y-0">
          {/* Left column: Series name + link/unlink books */}
          <div className="flex min-h-0 flex-col overflow-y-auto p-4">
            <label className="mb-3 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Series Name
              <input
                type="text"
                value={seriesInput}
                onChange={(e) => {
                  setSeriesInput(e.target.value);
                  onUpdateSeriesName(activeProject.id, e.target.value);
                }}
                placeholder="e.g. The Saltwind Trilogy"
                maxLength={80}
                className="glass-input mt-1.5 w-full px-3 py-1.5 text-xs font-normal normal-case tracking-normal text-zinc-900 outline-none dark:text-zinc-100"
              />
            </label>

            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Other Books
              </span>
              <span className="text-[10.5px] text-zinc-400">
                {linkedBooks.length} linked
              </span>
            </div>

            {otherBooks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-900/15 p-4 text-center text-xs text-zinc-500 dark:border-white/15 dark:text-zinc-400">
                <BookOpen className="mx-auto mb-1.5 h-5 w-5 opacity-60" />
                Create a second book in your Library to link it as part of a series.
              </div>
            ) : (
              <div className="space-y-1.5">
                {otherBooks.map((book) => {
                  const isLinked = linkedIds.has(book.id);
                  const isSelected = selectedSourceId === book.id;
                  return (
                    <div
                      key={book.id}
                      onClick={() => {
                        if (isLinked) {
                          setSelectedSourceId(book.id);
                          setSel(EMPTY_SEL);
                        }
                      }}
                      className={`flex items-center gap-2.5 rounded-xl border p-2 transition ${
                        isLinked
                          ? isSelected
                            ? 'cursor-pointer border-[#007AFF]/50 bg-[#007AFF]/10 dark:border-[#5AC8FA]/50 dark:bg-[#5AC8FA]/12'
                            : 'cursor-pointer border-zinc-900/10 bg-white/60 hover:bg-white dark:border-white/12 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]'
                          : 'border-transparent bg-zinc-900/[0.03] dark:bg-white/[0.03]'
                      }`}
                    >
                      <ProjectCover
                        title={book.title}
                        coverUrl={book.coverUrl}
                        coverFrame={book.coverFrame}
                        accentColor={book.accentColor}
                        compact
                        className="h-10 w-7 shrink-0 rounded-md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {book.title}
                        </div>
                        <div className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                          {book.seriesName || book.category}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleLinkProject(activeProject.id, book.id);
                          if (!isLinked) {
                            setSelectedSourceId(book.id);
                            setSel(EMPTY_SEL);
                          } else if (selectedSourceId === book.id) {
                            setSelectedSourceId(null);
                            setSel(EMPTY_SEL);
                          }
                        }}
                        title={isLinked ? `Unlink ${book.title}` : `Link ${book.title}`}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-medium transition ${
                          isLinked
                            ? 'bg-zinc-900/[0.07] text-zinc-600 hover:bg-red-500/12 hover:text-red-600 dark:bg-white/[0.09] dark:text-zinc-300 dark:hover:text-red-400'
                            : 'bg-[#007AFF] text-white hover:bg-[#0066D6]'
                        }`}
                      >
                        {isLinked ? (
                          <>
                            <Unlink className="h-3 w-3" />
                            Unlink
                          </>
                        ) : (
                          <>
                            <Link2 className="h-3 w-3" />
                            Link
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right column: Carry over selected items */}
          <div className="flex min-h-0 flex-col overflow-hidden">
            {!sourceProject ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <Link2 className="mb-3 h-9 w-9 text-zinc-400 dark:text-zinc-500" />
                <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                  Link a book to carry over lore & drafts
                </p>
                <p className="mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
                  Click <span className="font-semibold">Link</span> on any book on the left to connect it in your series and copy over selected notes, characters, World DB entries, timelines, mind maps, or maps.
                </p>
              </div>
            ) : (
              <>
                <div className="shrink-0 space-y-2.5 border-b border-zinc-900/10 px-4 py-3 dark:border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200">
                      <span className="truncate max-w-[160px] font-semibold">{sourceProject.title}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#5AC8FA]" />
                      <span className="truncate max-w-[160px] font-semibold">{activeProject.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSelectAllCurrentTab}
                      className="text-[11px] font-medium text-[#0058B8] hover:underline dark:text-[#5AC8FA]"
                    >
                      Toggle all in tab
                    </button>
                  </div>

                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                    {tabs.map(({id, label, count, selCount, Icon}) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTab(id)}
                        className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                          activeTab === id
                            ? 'bg-[#007AFF] text-white shadow-sm'
                            : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-300 dark:hover:bg-white/[0.14]'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{label}</span>
                        <span className="opacity-75 tabular-nums">
                          {selCount > 0 ? `${selCount}/${count}` : count}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={`Filter ${activeTab} in ${sourceProject.title}...`}
                      className="glass-input w-full py-1.5 pl-8 pr-3 text-xs outline-none"
                    />
                  </div>
                </div>

                {/* Items list */}
                <div className="min-h-0 flex-1 overflow-y-auto p-3">
                  {activeTab === 'characters' && (
                    <ItemChecklist
                      emptyText="No characters in this book yet."
                      items={(sourceProject.characters ?? [])
                        .filter((c) => !q || `${c.name} ${c.role} ${c.faction ?? ''}`.toLowerCase().includes(q))
                        .map((c) => ({
                          key: c.id,
                          title: c.name,
                          subtitle: [c.role, c.faction].filter(Boolean).join(' · '),
                          checked: sel.characterIds.includes(c.id),
                          exists: existingNames.characters.has(c.name.toLowerCase()),
                          accent: c.accentColor,
                        }))}
                      onToggle={(id) =>
                        setSel((p) => ({...p, characterIds: toggleInArray(p.characterIds, id)}))
                      }
                    />
                  )}
                  {activeTab === 'world' && (
                    <ItemChecklist
                      emptyText="No World DB entries in this book yet."
                      items={(sourceProject.worldEntries ?? [])
                        .filter((w) => !q || `${w.name} ${w.kind} ${w.subtype ?? ''}`.toLowerCase().includes(q))
                        .map((w) => ({
                          key: w.id,
                          title: w.name,
                          subtitle: [w.kind, w.subtype].filter(Boolean).join(' · '),
                          checked: sel.worldEntryIds.includes(w.id),
                          exists: existingNames.world.has(w.name.toLowerCase()),
                          accent: w.color,
                        }))}
                      onToggle={(id) =>
                        setSel((p) => ({...p, worldEntryIds: toggleInArray(p.worldEntryIds, id)}))
                      }
                    />
                  )}
                  {activeTab === 'notes' && (
                    <ItemChecklist
                      emptyText="No notes in this book yet."
                      items={sourceNotes
                        .filter((n) => !q || `${n.name} ${n.folderPath}`.toLowerCase().includes(q))
                        .map((n) => ({
                          key: n.id,
                          title: n.name,
                          subtitle: `${n.folderPath || 'Root'} · ${countWordStats(n.node.content).words.toLocaleString()} words`,
                          checked: sel.noteIds.includes(n.id),
                          exists: existingNames.notes.has(n.name.toLowerCase()),
                          accent: '#007AFF',
                        }))}
                      onToggle={(id) =>
                        setSel((p) => ({...p, noteIds: toggleInArray(p.noteIds, id)}))
                      }
                    />
                  )}
                  {activeTab === 'timelines' && (
                    <ItemChecklist
                      emptyText="No timelines in this book yet."
                      items={(sourceProject.timelines ?? [])
                        .filter((t) => !q || t.name.toLowerCase().includes(q))
                        .map((t) => ({
                          key: t.id,
                          title: t.name,
                          subtitle: `${t.events.length} event${t.events.length === 1 ? '' : 's'} · ${t.periods.length} era${t.periods.length === 1 ? '' : 's'}`,
                          checked: sel.timelineIds.includes(t.id),
                          exists: existingNames.timelines.has(t.name.toLowerCase()),
                          accent: '#E11D48',
                        }))}
                      onToggle={(id) =>
                        setSel((p) => ({...p, timelineIds: toggleInArray(p.timelineIds, id)}))
                      }
                    />
                  )}
                  {activeTab === 'mindmaps' && (
                    <ItemChecklist
                      emptyText="No mind maps in this book yet."
                      items={(sourceProject.mindMaps ?? [])
                        .filter((m) => !q || m.name.toLowerCase().includes(q))
                        .map((m) => ({
                          key: m.id,
                          title: m.name,
                          subtitle: `${m.nodes.length} node${m.nodes.length === 1 ? '' : 's'} · ${m.edges.length} link${m.edges.length === 1 ? '' : 's'}`,
                          checked: sel.mindMapIds.includes(m.id),
                          exists: existingNames.mindmaps.has(m.name.toLowerCase()),
                          accent: '#4F46E5',
                        }))}
                      onToggle={(id) =>
                        setSel((p) => ({...p, mindMapIds: toggleInArray(p.mindMapIds, id)}))
                      }
                    />
                  )}
                  {activeTab === 'maps' && (
                    <ItemChecklist
                      emptyText="No maps in this book yet."
                      items={(sourceProject.maps ?? [])
                        .filter((m) => !q || m.name.toLowerCase().includes(q))
                        .map((m) => ({
                          key: m.id,
                          title: m.name,
                          subtitle: `${m.locations.length} pin${m.locations.length === 1 ? '' : 's'} · ${m.paths.length} journey${m.paths.length === 1 ? '' : 's'}`,
                          checked: sel.mapIds.includes(m.id),
                          exists: existingNames.maps.has(m.name.toLowerCase()),
                          accent: '#D97706',
                        }))}
                      onToggle={(id) =>
                        setSel((p) => ({...p, mapIds: toggleInArray(p.mapIds, id)}))
                      }
                    />
                  )}
                  {activeTab === 'ideas' && (
                    <ItemChecklist
                      emptyText="No saved ideas in this book yet."
                      items={(sourceProject.savedIdeas ?? [])
                        .map((idea, idx) => ({idea, idx}))
                        .filter(({idea}) => !q || idea.toLowerCase().includes(q))
                        .map(({idea, idx}) => ({
                          key: String(idx),
                          title: idea,
                          subtitle: 'Saved generator idea',
                          checked: sel.ideaIndices.includes(idx),
                          exists: existingNames.ideas.has(idea.toLowerCase()),
                          accent: '#8B5CF6',
                        }))}
                      onToggle={(key) => {
                        const idx = Number(key);
                        setSel((p) => ({...p, ideaIndices: toggleInArray(p.ideaIndices, idx)}));
                      }}
                    />
                  )}
                </div>

                {/* Carry over action bar */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-900/10 px-4 py-3 dark:border-white/10">
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Copied items get fresh IDs and keep cross-links intact for items copied together.
                  </p>
                  <div className="flex items-center gap-2">
                    {selectedTotal > 0 && (
                      <button
                        type="button"
                        onClick={() => setSel(EMPTY_SEL)}
                        className="glass-btn px-3 py-1.5 text-xs font-medium"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={selectedTotal === 0}
                      onClick={handleConfirmCarryOver}
                      className="glass-btn-primary px-4 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Carry Over {selectedTotal > 0 ? `${selectedTotal} Item${selectedTotal === 1 ? '' : 's'}` : ''}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ItemChecklist({
  items,
  emptyText,
  onToggle,
}: {
  items: Array<{
    key: string;
    title: string;
    subtitle: string;
    checked: boolean;
    exists: boolean;
    accent: string;
  }>;
  emptyText: string;
  onToggle: (key: string) => void;
}) {
  if (items.length === 0) {
    return (
      <p className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">{emptyText}</p>
    );
  }

  return (
    <div className="space-y-1">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onToggle(item.key)}
          className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
            item.checked
              ? 'border-[#007AFF]/45 bg-[#007AFF]/10 dark:border-[#5AC8FA]/45 dark:bg-[#5AC8FA]/12'
              : 'border-transparent hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.07]'
          }`}
        >
          <span
            className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition ${
              item.checked
                ? 'border-[#007AFF] bg-[#007AFF] text-white'
                : 'border-zinc-400/50 bg-white dark:border-white/25 dark:bg-zinc-800'
            }`}
          >
            {item.checked && <Check className="h-3 w-3" />}
          </span>
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{backgroundColor: item.accent}}
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {item.title}
            </div>
            <div className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
              {item.subtitle}
            </div>
          </div>
          {item.exists && (
            <span className="shrink-0 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800 dark:text-amber-300">
              Already exists
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
