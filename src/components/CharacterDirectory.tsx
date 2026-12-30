import {useMemo, useState} from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Compass,
  Copy,
  FileText,
  GitBranch,
  LayoutGrid,
  Link2,
  List,
  Network,
  Pencil,
  Pin,
  Plus,
  Search,
  Share2,
  Tags,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterProfile,
  CustomMetadataCategory,
  MindMap,
  StoryMap,
  Timeline,
  WorldCalendar,
} from '../types.ts';
import {
  calculateAgeBetweenDates,
  findCalendarOrDefault,
  formatCalendarDate,
} from '../utils/calendar.ts';
import {stripHtml, type FlatNoteRef} from '../utils/storage.ts';
import {CharacterAvatar} from './CharacterAvatar.tsx';
import {CharacterRelationshipWeb} from './CharacterRelationshipWeb.tsx';

type SortOption = 'updated' | 'name' | 'role';
type ViewMode = 'grid' | 'list' | 'web';

interface CharacterDirectoryProps {
  projectTitle: string;
  characters: CharacterProfile[];
  customCategories: CustomMetadataCategory[];
  timelines: Timeline[];
  calendars?: WorldCalendar[];
  notes?: FlatNoteRef[];
  maps?: StoryMap[];
  mindMaps?: MindMap[];
  selectedCharacterId: string | null;
  onSelectCharacter: (id: string | null) => void;
  onCreateCharacter: () => void;
  onEditCharacter: (character: CharacterProfile) => void;
  onDuplicateCharacter: (character: CharacterProfile) => void;
  onTogglePinCharacter: (id: string) => void;
  onDeleteCharacter: (character: CharacterProfile) => void;
  onOpenCustomMetadata: () => void;
  onOpenTimelineEvent: (timelineId: string, eventId: string) => void;
  onOpenNote?: (fileId: string) => void;
  onOpenMap?: (mapId: string) => void;
  onOpenMindMap?: (mindMapId: string) => void;
}

const ROLE_ORDER: Record<string, number> = {
  Protagonist: 0,
  Deuteragonist: 1,
  Antagonist: 2,
  Mentor: 3,
  Supporting: 4,
  Minor: 5,
  Other: 6,
};

export function CharacterDirectory({
  projectTitle,
  characters,
  customCategories,
  timelines,
  calendars = [],
  notes = [],
  maps = [],
  mindMaps = [],
  selectedCharacterId,
  onSelectCharacter,
  onCreateCharacter,
  onEditCharacter,
  onDuplicateCharacter,
  onTogglePinCharacter,
  onDeleteCharacter,
  onOpenCustomMetadata,
  onOpenTimelineEvent,
  onOpenNote,
  onOpenMap,
  onOpenMindMap,
}: CharacterDirectoryProps) {
  const [query, setQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('All');
  const [selectedRelation, setSelectedRelation] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const selectedCharacter = useMemo(
    () => characters.find((c) => c.id === selectedCharacterId) ?? null,
    [characters, selectedCharacterId]
  );

  const roles = useMemo(() => {
    const present = new Set<string>();
    for (const c of characters) {
      present.add(c.role);
    }
    const ordered = Array.from(present).sort(
      (a, b) => (ROLE_ORDER[a] ?? 9) - (ROLE_ORDER[b] ?? 9)
    );
    const hasPinned = characters.some((c) => c.pinned);
    return hasPinned ? ['All', 'Pinned', ...ordered] : ['All', ...ordered];
  }, [characters]);

  const relationLabels = useMemo(() => {
    const labels = new Set<string>();
    for (const c of characters) {
      for (const l of c.links ?? []) {
        if (l.targetType === 'character' && l.label?.trim()) {
          labels.add(l.label.trim());
        }
      }
    }
    return Array.from(labels).sort((a, b) => a.localeCompare(b));
  }, [characters]);

  const effectiveRole = roles.includes(selectedRole) ? selectedRole : 'All';
  const effectiveRelation = relationLabels.includes(selectedRelation) ? selectedRelation : 'All';

  const visibleCharacters = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = characters.filter((c) => {
      if (effectiveRole === 'Pinned' && !c.pinned) return false;
      if (effectiveRole !== 'All' && effectiveRole !== 'Pinned' && c.role !== effectiveRole) {
        return false;
      }
      if (effectiveRelation !== 'All') {
        const hasOutgoing = (c.links ?? []).some(
          (l) => l.targetType === 'character' && l.label?.trim().toLowerCase() === effectiveRelation.toLowerCase()
        );
        const hasIncoming = characters.some(
          (other) =>
            other.id !== c.id &&
            (other.links ?? []).some(
              (l) =>
                l.targetType === 'character' &&
                l.targetId === c.id &&
                l.label?.trim().toLowerCase() === effectiveRelation.toLowerCase()
            )
        );
        if (!hasOutgoing && !hasIncoming) return false;
      }
      if (!q) return true;
      const customTagValues = Object.values(c.customTags ?? {}).flat();
      const customFieldValues = Object.values(c.customFields ?? {});
      return (
        c.name.toLowerCase().includes(q) ||
        (c.alias ?? '').toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        (c.faction ?? '').toLowerCase().includes(q) ||
        (c.species ?? '').toLowerCase().includes(q) ||
        (c.occupation ?? '').toLowerCase().includes(q) ||
        (c.origin ?? '').toLowerCase().includes(q) ||
        (c.birthDate ?? '').toLowerCase().includes(q) ||
        (c.deathDate ?? '').toLowerCase().includes(q) ||
        (c.alignment ?? '').toLowerCase().includes(q) ||
        (c.abilities ?? '').toLowerCase().includes(q) ||
        customTagValues.some((t) => t.toLowerCase().includes(q)) ||
        customFieldValues.some((v) => v.toLowerCase().includes(q))
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'updated' && Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'role') return (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9);
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [characters, effectiveRole, effectiveRelation, query, sortBy]);

  // Compute bidirectional character links for the selected profile
  const selectedConnections = useMemo(() => {
    if (!selectedCharacter) return [];
    const outgoing = (selectedCharacter.links ?? [])
      .filter((l) => l.targetType === 'character')
      .map((l) => {
        const target = characters.find((c) => c.id === l.targetId);
        return target
          ? {id: l.id, character: target, label: l.label || 'Connected to', reverse: false}
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const outgoingIds = new Set(outgoing.map((o) => o.character.id));
    const incoming = characters
      .filter((c) => c.id !== selectedCharacter.id && !outgoingIds.has(c.id))
      .flatMap((c) =>
        (c.links ?? [])
          .filter((l) => l.targetType === 'character' && l.targetId === selectedCharacter.id)
          .map((l) => ({
            id: `rev-${l.id}`,
            character: c,
            label: l.label ? `Listed as: ${l.label}` : 'Linked',
            reverse: true,
          }))
      );

    return [...outgoing, ...incoming];
  }, [selectedCharacter, characters]);

  // Linked timeline events across all timelines in this book
  const linkedTimelineEvents = useMemo(() => {
    if (!selectedCharacter) return [];
    const matches: Array<{
      timelineId: string;
      timelineName: string;
      periodName: string;
      eventId: string;
      eventTitle: string;
      dateLabel?: string;
      color: string;
    }> = [];
    for (const tl of timelines) {
      const periodMap = new Map(tl.periods.map((p) => [p.id, p.name]));
      for (const ev of tl.events) {
        if (ev.characterIds.includes(selectedCharacter.id)) {
          matches.push({
            timelineId: tl.id,
            timelineName: tl.name,
            periodName: periodMap.get(ev.periodId) ?? '',
            eventId: ev.id,
            eventTitle: ev.title,
            dateLabel: ev.dateLabel,
            color: ev.color,
          });
        }
      }
    }
    return matches;
  }, [selectedCharacter, timelines]);

  // Note mentions across chapters matching character name or alias on word boundaries
  const noteAppearances = useMemo(() => {
    if (!selectedCharacter || notes.length === 0) return [];
    const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rawTerms = [selectedCharacter.name, selectedCharacter.alias ?? '']
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    if (rawTerms.length === 0) return [];
    const uniqueTerms = Array.from(new Set(rawTerms.map((t) => t.toLowerCase())));
    const regexes = uniqueTerms.map((term) => new RegExp(`\\b${escapeRegExp(term)}\\b`, 'gi'));

    const matches: Array<{
      fileId: string;
      name: string;
      folderPath: string;
      mentions: number;
    }> = [];

    for (const ref of notes) {
      const plain = stripHtml(ref.node.content || '');
      if (!plain) continue;
      let mentions = 0;
      for (const rx of regexes) {
        rx.lastIndex = 0;
        const found = plain.match(rx);
        if (found) mentions += found.length;
      }
      if (mentions > 0) {
        matches.push({
          fileId: ref.id,
          name: ref.name,
          folderPath: ref.folderPath,
          mentions,
        });
      }
    }
    return matches.sort((a, b) => b.mentions - a.mentions);
  }, [selectedCharacter, notes]);

  // Story map appearances (tokens & journey paths)
  const mapAppearances = useMemo(() => {
    if (!selectedCharacter || maps.length === 0) return [];
    const cid = selectedCharacter.id;
    const matches: Array<{mapId: string; mapName: string; detail: string}> = [];
    for (const mp of maps) {
      const hasToken = (mp.tokens ?? []).some((t) => t.characterId === cid);
      const pathNames = (mp.paths ?? [])
        .filter((p) => (p.travelerIds ?? []).includes(cid) || p.characterId === cid)
        .map((p) => p.name);
      if (hasToken || pathNames.length > 0) {
        const parts: string[] = [];
        if (hasToken) parts.push('Map token');
        if (pathNames.length > 0) parts.push(pathNames.join(', '));
        matches.push({mapId: mp.id, mapName: mp.name, detail: parts.join(' · ')});
      }
    }
    return matches;
  }, [selectedCharacter, maps]);

  // Mind map appearances (linked character nodes)
  const mindMapAppearances = useMemo(() => {
    if (!selectedCharacter || mindMaps.length === 0) return [];
    const cid = selectedCharacter.id;
    const matches: Array<{mindMapId: string; name: string; nodeLabel: string}> = [];
    for (const mm of mindMaps) {
      const matchedNodes = (mm.nodes ?? []).filter((n) => n.linkedCharacterId === cid);
      if (matchedNodes.length > 0) {
        matches.push({
          mindMapId: mm.id,
          name: mm.name,
          nodeLabel: matchedNodes.map((n) => n.label).join(', '),
        });
      }
    }
    return matches;
  }, [selectedCharacter, mindMaps]);

  // --- Selected Character Profile View ---
  if (selectedCharacter) {
    const birthCal = selectedCharacter.birthCalendarDate
      ? findCalendarOrDefault(calendars, selectedCharacter.birthCalendarDate.calendarId)
      : undefined;
    const computedAge =
      selectedCharacter.birthCalendarDate && calendars.length > 0
        ? calculateAgeBetweenDates(
            calendars,
            selectedCharacter.birthCalendarDate,
            selectedCharacter.deathCalendarDate ?? birthCal?.currentDate
          )
        : null;
    const metaFacts = [
      selectedCharacter.role,
      selectedCharacter.age
        ? `Age ${selectedCharacter.age}`
        : computedAge !== null
          ? selectedCharacter.deathCalendarDate
            ? `Lived ${computedAge} yrs`
            : `Age ${computedAge} (calendar)`
          : '',
      selectedCharacter.pronouns,
      selectedCharacter.species,
      selectedCharacter.alignment,
      selectedCharacter.status,
    ].filter(Boolean);

    const birthDisplay = selectedCharacter.birthCalendarDate
      ? formatCalendarDate(calendars, selectedCharacter.birthCalendarDate, {includeSeason: true}) ||
        selectedCharacter.birthDate
      : selectedCharacter.birthDate;
    const deathDisplay = selectedCharacter.deathCalendarDate
      ? formatCalendarDate(calendars, selectedCharacter.deathCalendarDate, {includeSeason: true}) ||
        selectedCharacter.deathDate
      : selectedCharacter.deathDate;

    const vitalFacts = [
      {label: 'Birthdate', value: birthDisplay},
      {label: 'Deathdate', value: deathDisplay},
      {label: 'Occupation', value: selectedCharacter.occupation},
      {label: 'Faction', value: selectedCharacter.faction},
      {label: 'Origin', value: selectedCharacter.origin},
      {
        label: 'Features',
        value: [
          selectedCharacter.height,
          selectedCharacter.eyeColor ? `${selectedCharacter.eyeColor} eyes` : '',
          selectedCharacter.hairColor ? `${selectedCharacter.hairColor} hair` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      },
    ].filter((f) => Boolean(f.value && f.value.trim()));

    const populatedCustomCategories = customCategories
      .map((cat) => ({
        category: cat,
        tags: selectedCharacter.customTags?.[cat.id] ?? [],
        value: selectedCharacter.customFields?.[cat.id] ?? '',
      }))
      .filter((entry) => entry.tags.length > 0 || entry.value.trim().length > 0);

    const profileSections = [
      {title: 'Appearance', text: selectedCharacter.appearance},
      {title: 'Abilities & skills', text: selectedCharacter.abilities},
      {title: 'Personality', text: selectedCharacter.personality},
      {title: 'Goals & inner conflict', text: selectedCharacter.goals},
      {title: 'Backstory & secrets', text: selectedCharacter.backstory},
      {title: 'Voice & mannerisms', text: selectedCharacter.voiceNotes},
      {title: 'Relationship notes', text: selectedCharacter.relationshipsNote},
    ].filter((s) => Boolean(s.text && s.text.trim()));

    return (
      <div className="animate-glass-note flex h-full min-h-0 flex-col overflow-hidden">
        {/* Top bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/35 px-6 py-3.5 dark:border-white/10">
          <button
            type="button"
            onClick={() => onSelectCharacter(null)}
            className="glass-btn px-3 py-1.5 text-xs font-medium"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All characters
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onTogglePinCharacter(selectedCharacter.id)}
              className="glass-icon-btn h-8 w-8"
              title={selectedCharacter.pinned ? 'Unpin' : 'Pin'}
              aria-label={selectedCharacter.pinned ? 'Unpin character' : 'Pin character'}
            >
              <Pin
                className={`h-3.5 w-3.5 ${
                  selectedCharacter.pinned ? 'fill-current text-[#007AFF] dark:text-[#5AC8FA]' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => onDuplicateCharacter(selectedCharacter)}
              className="glass-icon-btn h-8 w-8"
              title="Duplicate"
              aria-label="Duplicate character"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteCharacter(selectedCharacter)}
              className="glass-icon-btn h-8 w-8 hover:!bg-red-500/20 hover:!text-red-600 dark:hover:!text-red-400"
              title="Delete"
              aria-label="Delete character"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onEditCharacter(selectedCharacter)}
              className="glass-btn-primary px-3.5 py-1.5 text-xs font-medium"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit profile
            </button>
          </div>
        </div>

        {/* Scrollable dossier */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-7">
          <div className="mx-auto max-w-3xl space-y-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              <CharacterAvatar
                name={selectedCharacter.name}
                avatarUrl={selectedCharacter.avatarUrl}
                avatarFrame={selectedCharacter.avatarFrame}
                accentColor={selectedCharacter.accentColor}
                className="h-36 w-36 shrink-0 rounded-3xl border border-white/55 shadow-[0_18px_36px_-18px_rgba(15,23,42,0.48)] dark:border-white/15"
                textClassName="text-4xl"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h2
                    className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                    style={{fontFamily: 'var(--font-display)'}}
                  >
                    {selectedCharacter.name}
                  </h2>
                  {selectedCharacter.pinned && (
                    <Pin className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]" />
                  )}
                </div>
                {selectedCharacter.alias && (
                  <p className="mt-1 text-sm italic text-zinc-600 dark:text-zinc-300/85">
                    “{selectedCharacter.alias}”
                  </p>
                )}
                <p className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-zinc-700 dark:text-zinc-200/90">
                  {metaFacts.map((fact, idx) => (
                    <span key={idx} className="inline-flex items-center gap-2">
                      {idx > 0 && (
                        <span aria-hidden="true" className="text-zinc-400">
                          ·
                        </span>
                      )}
                      <span>{fact}</span>
                    </span>
                  ))}
                </p>

                {vitalFacts.length > 0 && (
                  <dl className="mt-5 grid grid-cols-1 gap-x-8 gap-y-3 border-t border-zinc-900/[0.08] pt-4 text-xs sm:grid-cols-3 dark:border-white/10">
                    {vitalFacts.map((f) => (
                      <div key={f.label}>
                        <dt className="text-zinc-500 dark:text-zinc-400">{f.label}</dt>
                        <dd className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                          {f.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>

            {/* Custom metadata categories & tags */}
            {populatedCustomCategories.length > 0 && (
              <section className="space-y-3 border-t border-zinc-900/[0.08] pt-6 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <h3
                    className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                    style={{fontFamily: 'var(--font-display)'}}
                  >
                    Custom metadata
                  </h3>
                  <button
                    type="button"
                    onClick={onOpenCustomMetadata}
                    className="text-xs font-medium text-[#007AFF] hover:underline dark:text-[#5AC8FA]"
                  >
                    Manage categories
                  </button>
                </div>
                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {populatedCustomCategories.map(({category, tags, value}) => {
                    const color = category.color || '#0071e3';
                    return (
                      <div key={category.id} className="space-y-1.5">
                        <dt className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{backgroundColor: color}}
                            aria-hidden="true"
                          />
                          {category.name}
                        </dt>
                        <dd className="space-y-1">
                          {tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-lg border px-2 py-0.5 text-xs font-medium text-zinc-800 dark:text-zinc-100"
                                  style={{
                                    borderColor: `${color}45`,
                                    backgroundColor: `${color}18`,
                                  }}
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                          {value && (
                            <p className="text-xs text-zinc-700 dark:text-zinc-200/90">{value}</p>
                          )}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </section>
            )}

            {profileSections.length > 0 ? (
              <div className="space-y-6 border-t border-zinc-900/[0.08] pt-6 dark:border-white/10">
                {profileSections.map((sec) => (
                  <section key={sec.title}>
                    <h3
                      className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                      style={{fontFamily: 'var(--font-display)'}}
                    >
                      {sec.title}
                    </h3>
                    <p className="mt-1.5 whitespace-pre-wrap text-[14.5px] leading-relaxed text-zinc-700 dark:text-zinc-200/90">
                      {sec.text}
                    </p>
                  </section>
                ))}
              </div>
            ) : (
              <div className="border-t border-zinc-900/[0.08] pt-6 dark:border-white/10">
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  No appearance, personality, or backstory notes yet. Click{' '}
                  <button
                    type="button"
                    onClick={() => onEditCharacter(selectedCharacter)}
                    className="font-medium text-[#007AFF] hover:underline dark:text-[#5AC8FA]"
                  >
                    Edit profile
                  </button>{' '}
                  to flesh out {selectedCharacter.name}.
                </p>
              </div>
            )}

            {/* Connections section (live character links + live timeline links + upcoming maps) */}
            <section className="space-y-4 border-t border-zinc-900/[0.08] pt-6 dark:border-white/10">
              <div className="flex items-center justify-between gap-3">
                <h3
                  className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                  style={{fontFamily: 'var(--font-display)'}}
                >
                  Connections
                </h3>
                <button
                  type="button"
                  onClick={() => onEditCharacter(selectedCharacter)}
                  className="glass-btn px-2.5 py-1 text-xs font-medium"
                >
                  <Link2 className="h-3 w-3" />
                  Manage links
                </button>
              </div>

              {selectedConnections.length > 0 ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {selectedConnections.map((conn) => (
                    <button
                      key={conn.id}
                      type="button"
                      onClick={() => onSelectCharacter(conn.character.id)}
                      className="flex items-center gap-3 rounded-xl border border-zinc-900/10 bg-white/48 px-3.5 py-2.5 text-left transition-colors hover:bg-white/75 dark:border-white/10 dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
                    >
                      <CharacterAvatar
                        name={conn.character.name}
                        avatarUrl={conn.character.avatarUrl}
                        avatarFrame={conn.character.avatarFrame}
                        accentColor={conn.character.accentColor}
                        className="h-9 w-9 shrink-0 rounded-full"
                        textClassName="text-xs"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {conn.character.name}
                        </div>
                        <div className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                          {conn.label}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  No linked characters yet.
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                {/* Live Timeline Events */}
                <div className="rounded-xl bg-zinc-900/[0.035] px-3.5 py-3 dark:bg-white/[0.04]">
                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-200">
                    <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]" />
                    <span>
                      Timeline appearances
                      {linkedTimelineEvents.length > 0 && (
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {linkedTimelineEvents.length}
                        </span>
                      )}
                    </span>
                  </div>
                  {linkedTimelineEvents.length > 0 ? (
                    <ul className="mt-2.5 space-y-1.5">
                      {linkedTimelineEvents.map((item) => (
                        <li key={`${item.timelineId}-${item.eventId}`}>
                          <button
                            type="button"
                            onClick={() => onOpenTimelineEvent(item.timelineId, item.eventId)}
                            className="group flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/65 dark:hover:bg-white/[0.08]"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{backgroundColor: item.color}}
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                                  {item.eventTitle}
                                </div>
                                <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                  {[item.timelineName, item.dateLabel]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </div>
                              </div>
                            </div>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-700 dark:group-hover:text-zinc-200" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      Link {selectedCharacter.name} to events in the Timelines tab to see their story arc here.
                    </p>
                  )}
                </div>

                {/* Live Story Maps */}
                <div className="rounded-xl bg-zinc-900/[0.035] px-3.5 py-3 dark:bg-white/[0.04]">
                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-200">
                    <Compass className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      Maps
                      {mapAppearances.length > 0 && (
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {mapAppearances.length}
                        </span>
                      )}
                    </span>
                  </div>
                  {mapAppearances.length > 0 ? (
                    <ul className="mt-2.5 space-y-1.5">
                      {mapAppearances.map((item) => (
                        <li key={item.mapId}>
                          <button
                            type="button"
                            onClick={() => onOpenMap?.(item.mapId)}
                            className="group flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/65 dark:hover:bg-white/[0.08]"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                                {item.mapName}
                              </div>
                              <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                {item.detail}
                              </div>
                            </div>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-700 dark:group-hover:text-zinc-200" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      Place {selectedCharacter.name} as a token or journey traveler in Maps to track them here.
                    </p>
                  )}
                </div>

                {/* Live Note Mentions */}
                <div className="rounded-xl bg-zinc-900/[0.035] px-3.5 py-3 dark:bg-white/[0.04]">
                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-200">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
                    <span>
                      Note mentions
                      {noteAppearances.length > 0 && (
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {noteAppearances.length}
                        </span>
                      )}
                    </span>
                  </div>
                  {noteAppearances.length > 0 ? (
                    <ul className="mt-2.5 space-y-1.5">
                      {noteAppearances.map((item) => (
                        <li key={item.fileId}>
                          <button
                            type="button"
                            onClick={() => onOpenNote?.(item.fileId)}
                            className="group flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/65 dark:hover:bg-white/[0.08]"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                                {item.name}
                              </div>
                              <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                {[
                                  item.folderPath,
                                  `${item.mentions} ${item.mentions === 1 ? 'mention' : 'mentions'}`,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            </div>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-700 dark:group-hover:text-zinc-200" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      Chapters that mention “{selectedCharacter.name}” will appear here automatically.
                    </p>
                  )}
                </div>

                {/* Live Mind Maps */}
                <div className="rounded-xl bg-zinc-900/[0.035] px-3.5 py-3 dark:bg-white/[0.04]">
                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-200">
                    <Share2 className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
                    <span>
                      Mind maps
                      {mindMapAppearances.length > 0 && (
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {mindMapAppearances.length}
                        </span>
                      )}
                    </span>
                  </div>
                  {mindMapAppearances.length > 0 ? (
                    <ul className="mt-2.5 space-y-1.5">
                      {mindMapAppearances.map((item) => (
                        <li key={item.mindMapId}>
                          <button
                            type="button"
                            onClick={() => onOpenMindMap?.(item.mindMapId)}
                            className="group flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/65 dark:hover:bg-white/[0.08]"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                                {item.name}
                              </div>
                              <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                {item.nodeLabel}
                              </div>
                            </div>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-700 dark:group-hover:text-zinc-200" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-[11.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                      Import {selectedCharacter.name} into a Mind Map to track their relationships here.
                    </p>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  // --- Character Library Grid / List View ---
  return (
    <div className="animate-glass-note flex h-full min-h-0 flex-col overflow-hidden">
      {/* Header controls */}
      <div className="shrink-0 border-b border-white/35 px-6 pb-4 pt-5 dark:border-white/10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              Character Directory
            </h2>
            <p className="mt-0.5 text-xs text-zinc-600 tabular-nums dark:text-zinc-300/80">
              {projectTitle} · {characters.length}{' '}
              {characters.length === 1 ? 'character' : 'characters'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-48">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500 dark:text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search cast & tags..."
                aria-label="Search characters"
                className="glass-input w-full py-1.5 pl-8 pr-7 text-xs text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear character search"
                  className="glass-icon-btn absolute right-1.5 top-1/2 h-5 w-5 -translate-y-1/2"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort characters"
              className="glass-input cursor-pointer px-3 py-1.5 text-xs font-medium text-zinc-800 outline-none dark:text-zinc-100"
            >
              <option
                value="updated"
                className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
              >
                Recent
              </option>
              <option
                value="name"
                className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
              >
                Name A–Z
              </option>
              <option
                value="role"
                className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
              >
                Role
              </option>
            </select>

            <div className="flex items-center gap-0.5 rounded-full bg-zinc-900/[0.06] p-0.5 dark:bg-white/[0.07]">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Grid view"
                aria-label="Character grid view"
                className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/18 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300/75 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                title="List view"
                aria-label="Character list view"
                className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/18 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300/75 dark:hover:text-white'
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('web')}
                title="Relationship web & shared scenes"
                aria-label="Character relationship web view"
                className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                  viewMode === 'web'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/18 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300/75 dark:hover:text-white'
                }`}
              >
                <Network className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenCustomMetadata}
              className="glass-btn px-3 py-1.5 text-xs font-medium"
            >
              <Tags className="h-3.5 w-3.5" />
              Custom Fields
            </button>

            <button
              type="button"
              onClick={onCreateCharacter}
              className="glass-btn-primary px-3.5 py-1.5 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              New Character
            </button>
          </div>
        </div>

        {/* Role filter tabs + Relationship filter */}
        {(roles.length > 1 || relationLabels.length > 0) && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 pb-0.5">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {roles.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSelectedRole(r)}
                  className={`whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                    effectiveRole === r
                      ? 'bg-white/85 text-zinc-950 shadow-sm dark:bg-white/18 dark:text-white'
                      : 'text-zinc-600 hover:bg-zinc-900/[0.05] hover:text-zinc-900 dark:text-zinc-300/80 dark:hover:bg-white/[0.08] dark:hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            {relationLabels.length > 0 && (
              <select
                value={effectiveRelation}
                onChange={(e) => setSelectedRelation(e.target.value)}
                aria-label="Filter by relationship label"
                className="glass-input shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium outline-none"
              >
                <option value="All" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                  All Relationships
                </option>
                {relationLabels.map((lbl) => (
                  <option
                    key={lbl}
                    value={lbl}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {lbl}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* Relationship Web OR Scrollable roster */}
      {viewMode === 'web' ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <CharacterRelationshipWeb
            characters={characters}
            notes={notes}
            timelines={timelines}
            onOpenCharacter={(id) => onSelectCharacter(id)}
            onEditCharacter={onEditCharacter}
            onOpenNote={onOpenNote}
            onOpenTimelineEvent={onOpenTimelineEvent}
          />
        </div>
      ) : (
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
        {visibleCharacters.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <span className="glass-btn flex h-14 w-14 items-center justify-center rounded-3xl text-zinc-600 dark:text-zinc-200">
              <Users className="h-6 w-6" />
            </span>
            <h3
              className="mt-4 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {characters.length === 0 ? 'No characters yet' : 'No matching characters'}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-zinc-600 dark:text-zinc-300/80">
              {characters.length === 0
                ? 'Add protagonists, rivals, mentors, and side characters with portraits, vital dates, custom tags, and timeline links.'
                : 'Try adjusting your search or role filter.'}
            </p>
            {characters.length === 0 ? (
              <button
                type="button"
                onClick={onCreateCharacter}
                className="glass-btn-primary mt-5 px-5 py-2 text-sm font-medium"
              >
                <Plus className="h-4 w-4" />
                Add Character
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedRole('All');
                }}
                className="glass-btn mt-5 px-4 py-2 text-xs font-medium"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleCharacters.map((c) => {
              const summaryParts = [
                c.role,
                c.age ? `Age ${c.age}` : '',
                c.faction || c.occupation || c.species,
              ].filter(Boolean);
              const linkCount = (c.links ?? []).length;
              const eventCount = timelines.reduce(
                (acc, tl) => acc + tl.events.filter((ev) => ev.characterIds.includes(c.id)).length,
                0
              );
              const tagCount = Object.values(c.customTags ?? {}).reduce(
                (acc, arr) => acc + arr.length,
                0
              );

              return (
                <article
                  key={c.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectCharacter(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCharacter(c.id);
                    }
                  }}
                  className="project-card group relative flex cursor-pointer items-start gap-4 rounded-2xl border border-white/52 bg-white/54 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/74 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] dark:border-white/12 dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
                >
                  <CharacterAvatar
                    name={c.name}
                    avatarUrl={c.avatarUrl}
                    avatarFrame={c.avatarFrame}
                    accentColor={c.accentColor}
                    className="h-16 w-16 shrink-0 rounded-2xl shadow-sm"
                    textClassName="text-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className="truncate text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                        style={{fontFamily: 'var(--font-display)'}}
                      >
                        {c.name}
                      </h3>
                      {c.pinned && (
                        <Pin className="mt-1 h-3 w-3 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]" />
                      )}
                    </div>
                    {c.alias && (
                      <p className="truncate text-xs italic text-zinc-600 dark:text-zinc-300/80">
                        {c.alias}
                      </p>
                    )}
                    <p className="mt-1.5 truncate text-[11.5px] text-zinc-600 dark:text-zinc-300/80">
                      {summaryParts.join(' · ')}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                      {[
                        c.birthDate ? `b. ${c.birthDate}` : c.status || 'Alive',
                        eventCount > 0 ? `${eventCount} ${eventCount === 1 ? 'event' : 'events'}` : '',
                        linkCount > 0 ? `${linkCount} ${linkCount === 1 ? 'link' : 'links'}` : '',
                        tagCount > 0 ? `${tagCount} ${tagCount === 1 ? 'tag' : 'tags'}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {(() => {
                      const relTags = Array.from(
                        new Set(
                          (c.links ?? [])
                            .filter((l) => l.targetType === 'character' && l.label?.trim())
                            .map((l) => l.label.trim())
                        )
                      );
                      if (relTags.length === 0) return null;
                      return (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {relTags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md border border-[#007AFF]/20 bg-[#007AFF]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#0058B8] dark:border-[#5AC8FA]/25 dark:bg-[#5AC8FA]/12 dark:text-[#7DD3FC]"
                            >
                              {tag}
                            </span>
                          ))}
                          {relTags.length > 2 && (
                            <span className="rounded-md bg-zinc-900/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300">
                              +{relTags.length - 2}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Quick hover actions */}
                  <div
                    className="absolute bottom-3 right-3 flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onEditCharacter(c)}
                      title="Edit character"
                      aria-label={`Edit ${c.name}`}
                      className="tree-icon-btn h-6 w-6"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCharacter(c)}
                      title="Delete character"
                      aria-label={`Delete ${c.name}`}
                      className="tree-icon-btn tree-icon-btn-danger h-6 w-6"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-zinc-900/[0.08] overflow-hidden rounded-2xl border border-white/52 bg-white/50 dark:divide-white/[0.08] dark:border-white/12 dark:bg-white/[0.05]">
            {visibleCharacters.map((c) => (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectCharacter(c.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCharacter(c.id);
                  }
                }}
                className="group flex cursor-pointer items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-white/62 dark:hover:bg-white/[0.06]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <CharacterAvatar
                    name={c.name}
                    avatarUrl={c.avatarUrl}
                    avatarFrame={c.avatarFrame}
                    accentColor={c.accentColor}
                    className="h-10 w-10 shrink-0 rounded-full"
                    textClassName="text-sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3
                        className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50"
                        style={{fontFamily: 'var(--font-display)'}}
                      >
                        {c.name}
                      </h3>
                      {c.pinned && (
                        <Pin className="h-3 w-3 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]" />
                      )}
                    </div>
                    <p className="truncate text-xs text-zinc-600 dark:text-zinc-300/75">
                      {[
                        c.role,
                        c.age ? `Age ${c.age}` : '',
                        c.birthDate ? `b. ${c.birthDate}` : '',
                        c.occupation,
                        c.faction,
                        c.status,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                <div
                  className="flex shrink-0 items-center gap-1 opacity-75 transition-opacity group-hover:opacity-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onEditCharacter(c)}
                    title="Edit"
                    aria-label={`Edit ${c.name}`}
                    className="tree-icon-btn h-7 w-7"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCharacter(c)}
                    title="Delete"
                    aria-label={`Delete ${c.name}`}
                    className="tree-icon-btn tree-icon-btn-danger h-7 w-7"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
