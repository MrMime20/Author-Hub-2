import type {
  CalendarDateRef,
  CharacterProfile,
  Project,
  StoryMap,
  Timeline,
  WorldCalendar,
  WorldEntry,
  WorldEntryCategory,
} from '../types.ts';
import {generateId} from './storage.ts';

export type SeriesDomain = 'characters' | 'world' | 'calendars' | 'maps' | 'timelines';

export interface SeriesCluster {
  id: string;
  name: string;
  bookIds: string[];
  books: Project[];
}

export interface SeriesSharedCounts {
  characters: number;
  world: number;
  calendars: number;
  maps: number;
  timelines: number;
  total: number;
}

const DOMAIN_KEY_PREFIX: Record<SeriesDomain, string> = {
  characters: 'schar',
  world: 'sworld',
  calendars: 'scal',
  maps: 'smap',
  timelines: 'stl',
};

export function makeSeriesSharedKey(domain: SeriesDomain): string {
  return generateId(DOMAIN_KEY_PREFIX[domain]);
}

function getSymmetricAdjacency(projects: Project[]): Map<string, Set<string>> {
  const validIds = new Set(projects.map((p) => p.id));
  const adj = new Map<string, Set<string>>();
  for (const p of projects) {
    adj.set(p.id, new Set());
  }
  for (const p of projects) {
    for (const targetId of p.linkedProjectIds ?? []) {
      if (targetId === p.id || !validIds.has(targetId)) continue;
      adj.get(p.id)!.add(targetId);
      adj.get(targetId)!.add(p.id);
    }
  }
  return adj;
}

/**
 * Group all projects into connected series clusters based on explicit linkedProjectIds.
 * Each standalone book is returned as a 1-book cluster so users can easily link it.
 */
export function buildSeriesClusters(projects: Project[]): SeriesCluster[] {
  const adj = getSymmetricAdjacency(projects);
  const byId = new Map(projects.map((p) => [p.id, p]));
  const visited = new Set<string>();
  const clusters: SeriesCluster[] = [];

  for (const proj of projects) {
    if (visited.has(proj.id)) continue;
    const queue = [proj.id];
    const ids: string[] = [];
    visited.add(proj.id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      ids.push(curr);
      for (const next of adj.get(curr) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    const books = ids
      .map((id) => byId.get(id))
      .filter((b): b is Project => Boolean(b));
    const named = books.find((b) => b.seriesName?.trim())?.seriesName?.trim();
    clusters.push({
      id: ids[0],
      name: named || (books.length > 1 ? `${books[0].title} Series` : books[0].title),
      bookIds: ids,
      books,
    });
  }

  // Linked multi-book series first, then standalone books
  clusters.sort((a, b) => {
    if (a.books.length > 1 && b.books.length <= 1) return -1;
    if (b.books.length > 1 && a.books.length <= 1) return 1;
    return a.name.localeCompare(b.name);
  });

  return clusters;
}

/** Return all other books connected to projectId in the same series cluster. */
export function getSeriesPeerIds(projects: Project[], projectId: string): string[] {
  const adj = getSymmetricAdjacency(projects);
  if (!adj.has(projectId)) return [];
  const visited = new Set<string>([projectId]);
  const queue = [projectId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const next of adj.get(curr) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  visited.delete(projectId);
  return Array.from(visited);
}

export function countSeriesSharedItems(books: Project[]): SeriesSharedCounts {
  const sets: Record<SeriesDomain, Set<string>> = {
    characters: new Set(),
    world: new Set(),
    calendars: new Set(),
    maps: new Set(),
    timelines: new Set(),
  };
  for (const b of books) {
    for (const c of b.characters ?? []) if (c.seriesSharedKey) sets.characters.add(c.seriesSharedKey);
    for (const w of b.worldEntries ?? []) if (w.seriesSharedKey) sets.world.add(w.seriesSharedKey);
    for (const cal of b.calendars ?? []) if (cal.seriesSharedKey) sets.calendars.add(cal.seriesSharedKey);
    for (const m of b.maps ?? []) if (m.seriesSharedKey) sets.maps.add(m.seriesSharedKey);
    for (const tl of b.timelines ?? []) if (tl.seriesSharedKey) sets.timelines.add(tl.seriesSharedKey);
  }
  const counts = {
    characters: sets.characters.size,
    world: sets.world.size,
    calendars: sets.calendars.size,
    maps: sets.maps.size,
    timelines: sets.timelines.size,
  };
  return {
    ...counts,
    total:
      counts.characters + counts.world + counts.calendars + counts.maps + counts.timelines,
  };
}

interface SharedIdLookups {
  sourceCharKeyById: Map<string, string>;
  sourceWorldKeyById: Map<string, string>;
  sourceCalKeyById: Map<string, string>;
  sourceMapKeyById: Map<string, string>;
  sourceTimelineKeyById: Map<string, string>;
  peerCharIdByKey: Map<string, string>;
  peerWorldIdByKey: Map<string, string>;
  peerCalIdByKey: Map<string, string>;
  peerMapIdByKey: Map<string, string>;
  peerTimelineIdByKey: Map<string, string>;
}

function buildLookups(source: Project, peer: Project): SharedIdLookups {
  const sourceCharKeyById = new Map<string, string>();
  const sourceWorldKeyById = new Map<string, string>();
  const sourceCalKeyById = new Map<string, string>();
  const sourceMapKeyById = new Map<string, string>();
  const sourceTimelineKeyById = new Map<string, string>();

  for (const c of source.characters ?? []) if (c.seriesSharedKey) sourceCharKeyById.set(c.id, c.seriesSharedKey);
  for (const w of source.worldEntries ?? []) if (w.seriesSharedKey) sourceWorldKeyById.set(w.id, w.seriesSharedKey);
  for (const cal of source.calendars ?? []) if (cal.seriesSharedKey) sourceCalKeyById.set(cal.id, cal.seriesSharedKey);
  for (const m of source.maps ?? []) if (m.seriesSharedKey) sourceMapKeyById.set(m.id, m.seriesSharedKey);
  for (const tl of source.timelines ?? []) if (tl.seriesSharedKey) sourceTimelineKeyById.set(tl.id, tl.seriesSharedKey);

  const peerCharIdByKey = new Map<string, string>();
  const peerWorldIdByKey = new Map<string, string>();
  const peerCalIdByKey = new Map<string, string>();
  const peerMapIdByKey = new Map<string, string>();
  const peerTimelineIdByKey = new Map<string, string>();

  for (const c of peer.characters ?? []) if (c.seriesSharedKey) peerCharIdByKey.set(c.seriesSharedKey, c.id);
  for (const w of peer.worldEntries ?? []) if (w.seriesSharedKey) peerWorldIdByKey.set(w.seriesSharedKey, w.id);
  for (const cal of peer.calendars ?? []) if (cal.seriesSharedKey) peerCalIdByKey.set(cal.seriesSharedKey, cal.id);
  for (const m of peer.maps ?? []) if (m.seriesSharedKey) peerMapIdByKey.set(m.seriesSharedKey, m.id);
  for (const tl of peer.timelines ?? []) if (tl.seriesSharedKey) peerTimelineIdByKey.set(tl.seriesSharedKey, tl.id);

  return {
    sourceCharKeyById,
    sourceWorldKeyById,
    sourceCalKeyById,
    sourceMapKeyById,
    sourceTimelineKeyById,
    peerCharIdByKey,
    peerWorldIdByKey,
    peerCalIdByKey,
    peerMapIdByKey,
    peerTimelineIdByKey,
  };
}

function remapId(
  id: string | undefined,
  srcKeyById: Map<string, string>,
  peerIdByKey: Map<string, string>
): string | undefined {
  if (!id) return undefined;
  const key = srcKeyById.get(id);
  if (key) return peerIdByKey.get(key) ?? id;
  return id;
}

function remapCalendarDate(
  ref: CalendarDateRef | undefined,
  lookups: SharedIdLookups
): CalendarDateRef | undefined {
  if (!ref) return undefined;
  const key = lookups.sourceCalKeyById.get(ref.calendarId);
  const mappedId = key ? lookups.peerCalIdByKey.get(key) : undefined;
  return mappedId ? {...ref, calendarId: mappedId} : {...ref};
}

function ensureCustomCategoryInPeer(
  sourceCategories: WorldEntryCategory[] | undefined,
  peerCategories: WorldEntryCategory[] | undefined,
  kind: string
): WorldEntryCategory[] | undefined {
  const srcCat = sourceCategories?.find((c) => c.id === kind);
  if (!srcCat) return peerCategories;
  const current = peerCategories ? [...peerCategories] : [];
  const existingIdx = current.findIndex((c) => c.id === srcCat.id);
  if (existingIdx >= 0) {
    const existing = current[existingIdx];
    const mergedSubtypes = Array.from(
      new Set([...(existing.subtypes ?? []), ...(srcCat.subtypes ?? [])])
    );
    const updated: WorldEntryCategory = {
      ...existing,
      label: srcCat.label,
      color: srcCat.color,
      ...(mergedSubtypes.length > 0 ? {subtypes: mergedSubtypes} : {}),
    };
    current[existingIdx] = updated;
    return current;
  }
  current.push({
    ...srcCat,
    ...(srcCat.subtypes ? {subtypes: [...srcCat.subtypes]} : {}),
  });
  return current;
}

function cloneCalendarForPeer(
  src: WorldCalendar,
  existingPeer: WorldCalendar | undefined
): WorldCalendar {
  const targetId = existingPeer?.id ?? generateId('cal');
  const nextCurrentDate = src.currentDate
    ? {...src.currentDate, calendarId: targetId}
    : undefined;
  return {
    ...src,
    id: targetId,
    isDefault: existingPeer?.isDefault ?? false,
    eras: src.eras.map((era) => ({
      ...era,
      months: era.months.map((m) => ({...m})),
      seasons: era.seasons.map((s) => ({...s})),
      weekdays: [...era.weekdays],
      ...(era.leapRule ? {leapRule: {...era.leapRule}} : {}),
      ...(era.holidays ? {holidays: era.holidays.map((h) => ({...h}))} : {}),
    })),
    ...(nextCurrentDate ? {currentDate: nextCurrentDate} : {}),
    seriesSharedKey: src.seriesSharedKey,
  };
}

function cloneWorldEntryForPeer(
  src: WorldEntry,
  existingPeer: WorldEntry | undefined
): WorldEntry {
  return {
    ...src,
    id: existingPeer?.id ?? generateId('world'),
    tags: [...src.tags],
    ...(src.imageFrame ? {imageFrame: {...src.imageFrame}} : {}),
    seriesSharedKey: src.seriesSharedKey,
  };
}

function cloneCharacterForPeer(
  src: CharacterProfile,
  existingPeer: CharacterProfile | undefined,
  lookups: SharedIdLookups
): CharacterProfile {
  const nextLinks = (src.links ?? []).map((lnk) => {
    if (lnk.targetType === 'character') {
      const remapped = remapId(lnk.targetId, lookups.sourceCharKeyById, lookups.peerCharIdByKey);
      return {...lnk, targetId: remapped ?? lnk.targetId};
    }
    if (lnk.targetType === 'map') {
      const remapped = remapId(lnk.targetId, lookups.sourceMapKeyById, lookups.peerMapIdByKey);
      return {...lnk, targetId: remapped ?? lnk.targetId};
    }
    if (lnk.targetType === 'timeline') {
      const remapped = remapId(lnk.targetId, lookups.sourceTimelineKeyById, lookups.peerTimelineIdByKey);
      return {...lnk, targetId: remapped ?? lnk.targetId};
    }
    return {...lnk};
  }).filter((lnk) => {
    // Drop cross-book note links on initial insert; keep existing peer note links during update
    if (lnk.targetType === 'note' && !existingPeer) return false;
    return true;
  });

  // Preserve peer-local note links on update
  if (existingPeer?.links) {
    for (const oldLnk of existingPeer.links) {
      if (oldLnk.targetType === 'note' && !nextLinks.some((n) => n.id === oldLnk.id)) {
        nextLinks.push({...oldLnk});
      }
    }
  }

  return {
    ...src,
    id: existingPeer?.id ?? generateId('char'),
    birthCalendarDate: remapCalendarDate(src.birthCalendarDate, lookups),
    deathCalendarDate: remapCalendarDate(src.deathCalendarDate, lookups),
    ...(src.customFields ? {customFields: {...src.customFields}} : {}),
    ...(src.customTags
      ? {
          customTags: Object.fromEntries(
            Object.entries(src.customTags).map(([k, v]) => [k, [...v]])
          ),
        }
      : {}),
    ...(src.avatarFrame ? {avatarFrame: {...src.avatarFrame}} : {}),
    links: nextLinks,
    seriesSharedKey: src.seriesSharedKey,
  };
}

function cloneMapForPeer(
  src: StoryMap,
  existingPeer: StoryMap | undefined,
  lookups: SharedIdLookups
): StoryMap {
  const prevPinNotesById = new Map<string, string[]>();
  const prevEventNotesById = new Map<string, string[]>();
  if (existingPeer) {
    for (const loc of existingPeer.locations) {
      if (loc.linkedNoteIds?.length) prevPinNotesById.set(loc.id, loc.linkedNoteIds);
    }
    for (const ev of existingPeer.events ?? []) {
      if (ev.linkedNoteIds?.length) prevEventNotesById.set(ev.id, ev.linkedNoteIds);
    }
  }

  return {
    ...src,
    id: existingPeer?.id ?? generateId('map'),
    calendarId: remapId(src.calendarId, lookups.sourceCalKeyById, lookups.peerCalIdByKey),
    ...(src.subYearLabels ? {subYearLabels: [...src.subYearLabels]} : {}),
    locations: src.locations.map((loc) => ({
      ...loc,
      ...(loc.customImageFrame ? {customImageFrame: {...loc.customImageFrame}} : {}),
      linkedWorldEntryId: remapId(loc.linkedWorldEntryId, lookups.sourceWorldKeyById, lookups.peerWorldIdByKey),
      linkedSubMapId: remapId(loc.linkedSubMapId, lookups.sourceMapKeyById, lookups.peerMapIdByKey),
      linkedNoteIds: prevPinNotesById.get(loc.id) ? [...prevPinNotesById.get(loc.id)!] : undefined,
    })),
    ...(src.events
      ? {
          events: src.events.map((ev) => ({
            ...ev,
            ...(ev.customImageFrame ? {customImageFrame: {...ev.customImageFrame}} : {}),
            calendarDate: remapCalendarDate(ev.calendarDate, lookups),
            linkedWorldEntryId: remapId(ev.linkedWorldEntryId, lookups.sourceWorldKeyById, lookups.peerWorldIdByKey),
            linkedTimelineId: remapId(ev.linkedTimelineId, lookups.sourceTimelineKeyById, lookups.peerTimelineIdByKey),
            linkedNoteIds: prevEventNotesById.get(ev.id) ? [...prevEventNotesById.get(ev.id)!] : undefined,
          })),
        }
      : {}),
    ...(src.regions
      ? {
          regions: src.regions.map((rg) => ({
            ...rg,
            points: rg.points.map((pt) => ({...pt})),
            linkedWorldEntryId: remapId(rg.linkedWorldEntryId, lookups.sourceWorldKeyById, lookups.peerWorldIdByKey),
          })),
        }
      : {}),
    tokens: src.tokens.map((tok) => ({
      ...tok,
      characterId:
        remapId(tok.characterId, lookups.sourceCharKeyById, lookups.peerCharIdByKey) ?? tok.characterId,
    })),
    paths: src.paths.map((pt) => ({
      ...pt,
      characterId: remapId(pt.characterId, lookups.sourceCharKeyById, lookups.peerCharIdByKey),
      travelerIds: pt.travelerIds?.map(
        (id) => remapId(id, lookups.sourceCharKeyById, lookups.peerCharIdByKey) ?? id
      ),
      points: pt.points.map((p) => ({...p})),
    })),
    seriesSharedKey: src.seriesSharedKey,
  };
}

function cloneTimelineForPeer(
  src: Timeline,
  existingPeer: Timeline | undefined,
  lookups: SharedIdLookups
): Timeline {
  const prevNoteIdByEventId = new Map<string, string>();
  if (existingPeer) {
    for (const ev of existingPeer.events) {
      if (ev.linkedNoteId) prevNoteIdByEventId.set(ev.id, ev.linkedNoteId);
    }
  }
  return {
    ...src,
    id: existingPeer?.id ?? generateId('tl'),
    labels: [...src.labels],
    periods: src.periods.map((p) => ({...p})),
    events: src.events.map((ev) => ({
      ...ev,
      labels: [...ev.labels],
      calendarDate: remapCalendarDate(ev.calendarDate, lookups),
      characterIds: ev.characterIds.map(
        (id) => remapId(id, lookups.sourceCharKeyById, lookups.peerCharIdByKey) ?? id
      ),
      connectedEventIds: [...ev.connectedEventIds],
      linkedMapId: remapId(ev.linkedMapId, lookups.sourceMapKeyById, lookups.peerMapIdByKey),
      linkedNoteId: prevNoteIdByEventId.get(ev.id),
    })),
    seriesSharedKey: src.seriesSharedKey,
  };
}

/** Fast structural equality ignoring local `id` and `isDefault` (peer-specific fields). */
function sameIgnoringLocalId<T extends {id: string}>(a: T, b: T): boolean {
  const strip = (item: Record<string, unknown>) => {
    const copy: Record<string, unknown> = {...item};
    delete copy.id;
    delete copy.isDefault;
    return copy;
  };
  return JSON.stringify(strip(a as Record<string, unknown>)) === JSON.stringify(strip(b as Record<string, unknown>));
}

function collectChangedSharedItems<T extends {id: string; seriesSharedKey?: string}>(
  prevList: T[] | undefined,
  nextList: T[] | undefined
): T[] {
  if (prevList === nextList || !nextList?.length) return [];
  const prevByKey = new Map<string, T>();
  for (const item of prevList ?? []) {
    if (item.seriesSharedKey) prevByKey.set(item.seriesSharedKey, item);
  }
  const changed: T[] = [];
  for (const item of nextList) {
    if (!item.seriesSharedKey) continue;
    const prev = prevByKey.get(item.seriesSharedKey);
    if (!prev || prev !== item) {
      changed.push(item);
    }
  }
  return changed;
}

/**
 * Automatically propagate edits to shared Series Bible items from the single
 * modified book to all other books in its connected series cluster.
 *
 * Returns the original `nextProjects` reference when nothing needs to sync,
 * keeping standalone books and non-shared edits completely zero-overhead.
 */
export function syncSeriesChanges(
  prevProjects: Project[],
  nextProjects: Project[]
): Project[] {
  if (prevProjects === nextProjects || prevProjects.length !== nextProjects.length) {
    return nextProjects;
  }

  const changedIndices: number[] = [];
  for (let i = 0; i < nextProjects.length; i++) {
    if (prevProjects[i] !== nextProjects[i]) {
      changedIndices.push(i);
      if (changedIndices.length > 1) return nextProjects; // bulk load/merge — never auto-overwrite
    }
  }
  if (changedIndices.length !== 1) return nextProjects;

  const sourceIdx = changedIndices[0];
  const prevSource = prevProjects[sourceIdx];
  const source = nextProjects[sourceIdx];
  if (prevSource.id !== source.id) return nextProjects;

  const peerIds = getSeriesPeerIds(nextProjects, source.id);
  if (peerIds.length === 0) return nextProjects;

  const changedCalendars = collectChangedSharedItems(prevSource.calendars, source.calendars);
  const changedWorld = collectChangedSharedItems(prevSource.worldEntries, source.worldEntries);
  const changedChars = collectChangedSharedItems(prevSource.characters, source.characters);
  const changedMaps = collectChangedSharedItems(prevSource.maps, source.maps);
  const changedTimelines = collectChangedSharedItems(prevSource.timelines, source.timelines);

  // Also detect edits to custom world categories used by any shared World DB entry
  const categoriesChanged = prevSource.worldCategories !== source.worldCategories;
  const sharedWorldKinds = new Set(
    (source.worldEntries ?? []).filter((w) => w.seriesSharedKey).map((w) => w.kind)
  );
  const changedCategories =
    categoriesChanged && source.worldCategories
      ? source.worldCategories.filter((cat) => sharedWorldKinds.has(cat.id))
      : [];

  if (
    changedCalendars.length === 0 &&
    changedWorld.length === 0 &&
    changedChars.length === 0 &&
    changedMaps.length === 0 &&
    changedTimelines.length === 0 &&
    changedCategories.length === 0
  ) {
    return nextProjects;
  }

  const peerSet = new Set(peerIds);
  let anyUpdated = false;

  const result = nextProjects.map((peer) => {
    if (!peerSet.has(peer.id)) return peer;

    let touched = false;
    let nextCalendars = peer.calendars;
    let nextWorld = peer.worldEntries;
    let nextCategories = peer.worldCategories;
    let nextChars = peer.characters;
    let nextMaps = peer.maps;
    let nextTimelines = peer.timelines;

    // 1. Calendars first (so chars/maps/timelines can remap calendarId)
    if (changedCalendars.length > 0) {
      const list = nextCalendars ? [...nextCalendars] : [];
      for (const srcItem of changedCalendars) {
        const key = srcItem.seriesSharedKey!;
        const idx = list.findIndex((c) => c.seriesSharedKey === key);
        const existing = idx >= 0 ? list[idx] : undefined;
        if (!existing || !sameIgnoringLocalId(existing, srcItem)) {
          const cloned = cloneCalendarForPeer(srcItem, existing);
          if (idx >= 0) list[idx] = cloned;
          else list.push(cloned);
          touched = true;
        }
      }
      if (touched) nextCalendars = list;
    }

    // 2. World DB entries & custom categories
    if (changedWorld.length > 0 || changedCategories.length > 0) {
      if (changedWorld.length > 0) {
        const list = nextWorld ? [...nextWorld] : [];
        let worldTouched = false;
        for (const srcItem of changedWorld) {
          const key = srcItem.seriesSharedKey!;
          const idx = list.findIndex((w) => w.seriesSharedKey === key);
          const existing = idx >= 0 ? list[idx] : undefined;
          if (!existing || !sameIgnoringLocalId(existing, srcItem)) {
            const cloned = cloneWorldEntryForPeer(srcItem, existing);
            if (idx >= 0) list[idx] = cloned;
            else list.push(cloned);
            worldTouched = true;
          }
          nextCategories = ensureCustomCategoryInPeer(
            source.worldCategories,
            nextCategories,
            srcItem.kind
          );
        }
        if (worldTouched) {
          nextWorld = list;
          touched = true;
        }
      }
      if (changedCategories.length > 0) {
        for (const cat of changedCategories) {
          const prevJson = JSON.stringify(nextCategories ?? []);
          nextCategories = ensureCustomCategoryInPeer(
            source.worldCategories,
            nextCategories,
            cat.id
          );
          if (JSON.stringify(nextCategories ?? []) !== prevJson) {
            touched = true;
          }
        }
      }
    }

    // Build lookups using updated calendars & world entries
    const tempPeer: Project = {
      ...peer,
      calendars: nextCalendars,
      worldEntries: nextWorld,
    };
    let lookups = buildLookups(source, tempPeer);

    // 3. Characters (pre-assign IDs for newly inserted shared characters so mutual relationships remap cleanly)
    if (changedChars.length > 0) {
      const list = nextChars ? [...nextChars] : [];
      const pendingPairs: Array<{src: CharacterProfile; existing?: CharacterProfile; idx: number}> = [];
      for (const srcItem of changedChars) {
        const key = srcItem.seriesSharedKey!;
        const idx = list.findIndex((c) => c.seriesSharedKey === key);
        const existing = idx >= 0 ? list[idx] : undefined;
        if (!existing) {
          const freshId = generateId('char');
          lookups.peerCharIdByKey.set(key, freshId);
          pendingPairs.push({src: srcItem, existing: {id: freshId} as CharacterProfile, idx: -1});
        } else {
          pendingPairs.push({src: srcItem, existing, idx});
        }
      }
      let charsTouched = false;
      for (const pair of pendingPairs) {
        const isInsert = pair.idx < 0;
        const cloned = cloneCharacterForPeer(pair.src, pair.existing, lookups);
        if (isInsert) {
          list.push(cloned);
          charsTouched = true;
        } else if (!sameIgnoringLocalId(list[pair.idx], cloned)) {
          list[pair.idx] = cloned;
          charsTouched = true;
        }
      }
      if (charsTouched) {
        nextChars = list;
        touched = true;
      }
    }

    // Update lookups with newly inserted chars
    lookups = buildLookups(source, {...tempPeer, characters: nextChars});

    // 4. Maps (pre-assign IDs for newly inserted shared maps so linkedSubMapId remaps cleanly)
    if (changedMaps.length > 0) {
      const list = nextMaps ? [...nextMaps] : [];
      const pendingMaps: Array<{src: StoryMap; existing?: StoryMap; idx: number}> = [];
      for (const srcItem of changedMaps) {
        const key = srcItem.seriesSharedKey!;
        const idx = list.findIndex((m) => m.seriesSharedKey === key);
        const existing = idx >= 0 ? list[idx] : undefined;
        if (!existing) {
          const freshId = generateId('map');
          lookups.peerMapIdByKey.set(key, freshId);
          pendingMaps.push({src: srcItem, existing: undefined, idx: -1});
        } else {
          pendingMaps.push({src: srcItem, existing, idx});
        }
      }
      let mapsTouched = false;
      for (const pair of pendingMaps) {
        const isInsert = pair.idx < 0;
        const reservedId = isInsert ? lookups.peerMapIdByKey.get(pair.src.seriesSharedKey!) : undefined;
        const cloned = cloneMapForPeer(pair.src, pair.existing, lookups);
        if (reservedId) cloned.id = reservedId;
        if (isInsert) {
          list.push(cloned);
          mapsTouched = true;
        } else if (!sameIgnoringLocalId(list[pair.idx], cloned)) {
          list[pair.idx] = cloned;
          mapsTouched = true;
        }
      }
      if (mapsTouched) {
        nextMaps = list;
        touched = true;
      }
    }

    // Update lookups with maps
    lookups = buildLookups(source, {...tempPeer, characters: nextChars, maps: nextMaps});

    // 5. Timelines
    if (changedTimelines.length > 0) {
      const list = nextTimelines ? [...nextTimelines] : [];
      let tlTouched = false;
      for (const srcItem of changedTimelines) {
        const key = srcItem.seriesSharedKey!;
        const idx = list.findIndex((tl) => tl.seriesSharedKey === key);
        const existing = idx >= 0 ? list[idx] : undefined;
        const cloned = cloneTimelineForPeer(srcItem, existing, lookups);
        if (idx < 0) {
          list.push(cloned);
          tlTouched = true;
        } else if (!sameIgnoringLocalId(list[idx], cloned)) {
          list[idx] = cloned;
          tlTouched = true;
        }
      }
      if (tlTouched) {
        nextTimelines = list;
        touched = true;
      }
    }

    // 6. When items are newly shared one-by-one, remap any already-synced peer items that still pointed to source's local ID
    const remapExisting = (
      id: string | undefined,
      srcList: Array<{id: string; seriesSharedKey?: string}> | undefined,
      peerIdByKey: Map<string, string>
    ): string | undefined => {
      if (!id || !srcList) return id;
      const src = srcList.find((x) => x.id === id && x.seriesSharedKey);
      if (!src?.seriesSharedKey) return id;
      return peerIdByKey.get(src.seriesSharedKey) ?? id;
    };

    const newlySharedAny =
      changedCalendars.length > 0 ||
      changedWorld.length > 0 ||
      changedChars.length > 0 ||
      changedMaps.length > 0 ||
      changedTimelines.length > 0;

    if (newlySharedAny) {
      if (nextChars?.length) {
        let charRefTouched = false;
        const patchedChars = nextChars.map((ch) => {
          if (!ch.seriesSharedKey) return ch;
          let changed = false;
          const links = ch.links?.map((lnk) => {
            const nextTarget =
              lnk.targetType === 'character'
                ? remapExisting(lnk.targetId, source.characters, lookups.peerCharIdByKey)
                : lnk.targetType === 'map'
                  ? remapExisting(lnk.targetId, source.maps, lookups.peerMapIdByKey)
                  : lnk.targetType === 'timeline'
                    ? remapExisting(lnk.targetId, source.timelines, lookups.peerTimelineIdByKey)
                    : lnk.targetId;
            if (nextTarget && nextTarget !== lnk.targetId) {
              changed = true;
              return {...lnk, targetId: nextTarget};
            }
            return lnk;
          });
          const nextBirthCal = ch.birthCalendarDate
            ? remapExisting(ch.birthCalendarDate.calendarId, source.calendars, lookups.peerCalIdByKey)
            : undefined;
          const nextDeathCal = ch.deathCalendarDate
            ? remapExisting(ch.deathCalendarDate.calendarId, source.calendars, lookups.peerCalIdByKey)
            : undefined;
          if (
            nextBirthCal &&
            ch.birthCalendarDate &&
            nextBirthCal !== ch.birthCalendarDate.calendarId
          ) {
            changed = true;
          }
          if (
            nextDeathCal &&
            ch.deathCalendarDate &&
            nextDeathCal !== ch.deathCalendarDate.calendarId
          ) {
            changed = true;
          }
          if (!changed) return ch;
          charRefTouched = true;
          return {
            ...ch,
            ...(links ? {links} : {}),
            ...(ch.birthCalendarDate && nextBirthCal
              ? {birthCalendarDate: {...ch.birthCalendarDate, calendarId: nextBirthCal}}
              : {}),
            ...(ch.deathCalendarDate && nextDeathCal
              ? {deathCalendarDate: {...ch.deathCalendarDate, calendarId: nextDeathCal}}
              : {}),
          };
        });
        if (charRefTouched) {
          nextChars = patchedChars;
          touched = true;
        }
      }

      if (nextMaps?.length) {
        let mapRefTouched = false;
        const patchedMaps = nextMaps.map((mp) => {
          if (!mp.seriesSharedKey) return mp;
          let changed = false;
          const nextCal = remapExisting(mp.calendarId, source.calendars, lookups.peerCalIdByKey);
          if (nextCal !== mp.calendarId) changed = true;
          const locations = mp.locations.map((loc) => {
            const wId = remapExisting(loc.linkedWorldEntryId, source.worldEntries, lookups.peerWorldIdByKey);
            const smId = remapExisting(loc.linkedSubMapId, source.maps, lookups.peerMapIdByKey);
            if (wId !== loc.linkedWorldEntryId || smId !== loc.linkedSubMapId) {
              changed = true;
              return {...loc, linkedWorldEntryId: wId, linkedSubMapId: smId};
            }
            return loc;
          });
          const events = mp.events?.map((ev) => {
            const wId = remapExisting(ev.linkedWorldEntryId, source.worldEntries, lookups.peerWorldIdByKey);
            const tlId = remapExisting(ev.linkedTimelineId, source.timelines, lookups.peerTimelineIdByKey);
            const cId = ev.calendarDate
              ? remapExisting(ev.calendarDate.calendarId, source.calendars, lookups.peerCalIdByKey)
              : undefined;
            if (
              wId !== ev.linkedWorldEntryId ||
              tlId !== ev.linkedTimelineId ||
              (ev.calendarDate && cId !== ev.calendarDate.calendarId)
            ) {
              changed = true;
              return {
                ...ev,
                linkedWorldEntryId: wId,
                linkedTimelineId: tlId,
                ...(ev.calendarDate && cId ? {calendarDate: {...ev.calendarDate, calendarId: cId}} : {}),
              };
            }
            return ev;
          });
          const tokens = mp.tokens.map((tok) => {
            const cId = remapExisting(tok.characterId, source.characters, lookups.peerCharIdByKey);
            if (cId && cId !== tok.characterId) {
              changed = true;
              return {...tok, characterId: cId};
            }
            return tok;
          });
          if (!changed) return mp;
          mapRefTouched = true;
          return {...mp, calendarId: nextCal, locations, ...(events ? {events} : {}), tokens};
        });
        if (mapRefTouched) {
          nextMaps = patchedMaps;
          touched = true;
        }
      }

      if (nextTimelines?.length) {
        let tlRefTouched = false;
        const patchedTls = nextTimelines.map((tl) => {
          if (!tl.seriesSharedKey) return tl;
          let changed = false;
          const events = tl.events.map((ev) => {
            const cId = ev.calendarDate
              ? remapExisting(ev.calendarDate.calendarId, source.calendars, lookups.peerCalIdByKey)
              : undefined;
            const mId = remapExisting(ev.linkedMapId, source.maps, lookups.peerMapIdByKey);
            const charIds = ev.characterIds.map(
              (id) => remapExisting(id, source.characters, lookups.peerCharIdByKey) ?? id
            );
            const charChanged = charIds.some((id, idx) => id !== ev.characterIds[idx]);
            if (
              (ev.calendarDate && cId !== ev.calendarDate.calendarId) ||
              mId !== ev.linkedMapId ||
              charChanged
            ) {
              changed = true;
              return {
                ...ev,
                ...(ev.calendarDate && cId ? {calendarDate: {...ev.calendarDate, calendarId: cId}} : {}),
                linkedMapId: mId,
                characterIds: charIds,
              };
            }
            return ev;
          });
          if (!changed) return tl;
          tlRefTouched = true;
          return {...tl, events};
        });
        if (tlRefTouched) {
          nextTimelines = patchedTls;
          touched = true;
        }
      }
    }

    if (!touched) return peer;
    anyUpdated = true;
    return {
      ...peer,
      ...(nextCalendars !== peer.calendars ? {calendars: nextCalendars} : {}),
      ...(nextWorld !== peer.worldEntries ? {worldEntries: nextWorld} : {}),
      ...(nextCategories !== peer.worldCategories ? {worldCategories: nextCategories} : {}),
      ...(nextChars !== peer.characters ? {characters: nextChars} : {}),
      ...(nextMaps !== peer.maps ? {maps: nextMaps} : {}),
      ...(nextTimelines !== peer.timelines ? {timelines: nextTimelines} : {}),
      updatedAt: new Date().toISOString(),
    };
  });

  return anyUpdated ? result : nextProjects;
}

/**
 * Push a specific item from `sourceProjectId` into the shared Series Bible
 * across all linked books in that series cluster.
 */
export function shareItemAcrossSeries(
  projects: Project[],
  sourceProjectId: string,
  domain: SeriesDomain,
  itemId: string
): {projects: Project[]; sharedKey: string; syncedBooks: number} {
  const source = projects.find((p) => p.id === sourceProjectId);
  if (!source) return {projects, sharedKey: '', syncedBooks: 0};

  const peerIds = getSeriesPeerIds(projects, sourceProjectId);
  const now = new Date().toISOString();
  let sharedKey = '';

  const updatedWithKey = projects.map((p) => {
    if (p.id !== sourceProjectId) return p;
    if (domain === 'characters') {
      const list = (p.characters ?? []).map((item) => {
        if (item.id !== itemId) return item;
        sharedKey = item.seriesSharedKey || makeSeriesSharedKey('characters');
        return {...item, seriesSharedKey: sharedKey, updatedAt: now};
      });
      return {...p, characters: list, updatedAt: now};
    }
    if (domain === 'world') {
      const list = (p.worldEntries ?? []).map((item) => {
        if (item.id !== itemId) return item;
        sharedKey = item.seriesSharedKey || makeSeriesSharedKey('world');
        return {...item, seriesSharedKey: sharedKey, updatedAt: now};
      });
      return {...p, worldEntries: list, updatedAt: now};
    }
    if (domain === 'calendars') {
      const list = (p.calendars ?? []).map((item) => {
        if (item.id !== itemId) return item;
        sharedKey = item.seriesSharedKey || makeSeriesSharedKey('calendars');
        return {...item, seriesSharedKey: sharedKey, updatedAt: now};
      });
      return {...p, calendars: list, updatedAt: now};
    }
    if (domain === 'maps') {
      const list = (p.maps ?? []).map((item) => {
        if (item.id !== itemId) return item;
        sharedKey = item.seriesSharedKey || makeSeriesSharedKey('maps');
        return {...item, seriesSharedKey: sharedKey, updatedAt: now};
      });
      return {...p, maps: list, updatedAt: now};
    }
    const list = (p.timelines ?? []).map((item) => {
      if (item.id !== itemId) return item;
      sharedKey = item.seriesSharedKey || makeSeriesSharedKey('timelines');
      return {...item, seriesSharedKey: sharedKey, updatedAt: now};
    });
    return {...p, timelines: list, updatedAt: now};
  });

  if (!sharedKey) return {projects, sharedKey: '', syncedBooks: 0};
  const synced = syncSeriesChanges(projects, updatedWithKey);
  return {projects: synced, sharedKey, syncedBooks: peerIds.length + 1};
}

/**
 * Turn off live auto-sync for a shared item in every book in the series cluster
 * while keeping each book's copy completely intact as a book-only record.
 */
export function unshareItemInSeries(
  projects: Project[],
  seedProjectId: string,
  domain: SeriesDomain,
  sharedKey: string
): Project[] {
  const clusterIds = new Set([seedProjectId, ...getSeriesPeerIds(projects, seedProjectId)]);
  const stripKey = <T extends {seriesSharedKey?: string}>(item: T): T => {
    if (item.seriesSharedKey !== sharedKey) return item;
    const copy = {...item};
    delete copy.seriesSharedKey;
    return copy;
  };
  return projects.map((p) => {
    if (!clusterIds.has(p.id)) return p;
    if (domain === 'characters' && p.characters) {
      return {...p, characters: p.characters.map(stripKey)};
    }
    if (domain === 'world' && p.worldEntries) {
      return {...p, worldEntries: p.worldEntries.map(stripKey)};
    }
    if (domain === 'calendars' && p.calendars) {
      return {...p, calendars: p.calendars.map(stripKey)};
    }
    if (domain === 'maps' && p.maps) {
      return {...p, maps: p.maps.map(stripKey)};
    }
    if (domain === 'timelines' && p.timelines) {
      return {...p, timelines: p.timelines.map(stripKey)};
    }
    return p;
  });
}

/**
 * Remove a shared Series Bible item from every book in the series cluster.
 */
export function removeSharedItemFromSeries(
  projects: Project[],
  seedProjectId: string,
  domain: SeriesDomain,
  sharedKey: string
): Project[] {
  const clusterIds = new Set([seedProjectId, ...getSeriesPeerIds(projects, seedProjectId)]);
  const keep = <T extends {seriesSharedKey?: string}>(item: T) =>
    item.seriesSharedKey !== sharedKey;
  const now = new Date().toISOString();
  return projects.map((p) => {
    if (!clusterIds.has(p.id)) return p;
    if (domain === 'characters' && p.characters) {
      return {...p, characters: p.characters.filter(keep), updatedAt: now};
    }
    if (domain === 'world' && p.worldEntries) {
      return {...p, worldEntries: p.worldEntries.filter(keep), updatedAt: now};
    }
    if (domain === 'calendars' && p.calendars) {
      return {...p, calendars: p.calendars.filter(keep), updatedAt: now};
    }
    if (domain === 'maps' && p.maps) {
      return {...p, maps: p.maps.filter(keep), updatedAt: now};
    }
    if (domain === 'timelines' && p.timelines) {
      return {...p, timelines: p.timelines.filter(keep), updatedAt: now};
    }
    return p;
  });
}

/**
 * Ensure all shared items in every book of a series cluster exist and match across
 * all linked books in the cluster (used when linking a new book or clicking Sync All).
 */
export function reconcileSeriesCluster(
  projects: Project[],
  seedProjectId: string
): {projects: Project[]; syncedCount: number} {
  const clusterIds = [seedProjectId, ...getSeriesPeerIds(projects, seedProjectId)];
  if (clusterIds.length < 2) return {projects, syncedCount: 0};

  let working = projects;
  let totalSynced = 0;

  // For each book in the cluster, pick the newest copy of each shared item and push outward
  const pickNewest = <T extends {seriesSharedKey?: string; updatedAt: string}>(
    domain: SeriesDomain,
    getList: (p: Project) => T[] | undefined
  ): Array<{sourceId: string; item: T}> => {
    const winners = new Map<string, {sourceId: string; item: T; ms: number}>();
    const clusterSet = new Set(clusterIds);
    for (const p of working) {
      if (!clusterSet.has(p.id)) continue;
      for (const item of getList(p) ?? []) {
        if (!item.seriesSharedKey) continue;
        const ms = Date.parse(item.updatedAt) || 0;
        const existing = winners.get(item.seriesSharedKey);
        if (!existing || ms > existing.ms) {
          winners.set(item.seriesSharedKey, {sourceId: p.id, item, ms});
        }
      }
    }
    void domain;
    return Array.from(winners.values()).map(({sourceId, item}) => ({sourceId, item}));
  };

  // Sync in dependency order: calendars -> world -> characters -> maps -> timelines
  const stages: Array<{domain: SeriesDomain; getList: (p: Project) => Array<{id: string; seriesSharedKey?: string; updatedAt: string}> | undefined}> = [
    {domain: 'calendars', getList: (p) => p.calendars},
    {domain: 'world', getList: (p) => p.worldEntries},
    {domain: 'characters', getList: (p) => p.characters},
    {domain: 'maps', getList: (p) => p.maps},
    {domain: 'timelines', getList: (p) => p.timelines},
  ];

  for (const stage of stages) {
    const winners = pickNewest(stage.domain, stage.getList);
    for (const w of winners) {
      const res = shareItemAcrossSeries(working, w.sourceId, stage.domain, w.item.id);
      if (res.projects !== working) {
        working = res.projects;
        totalSynced += 1;
      }
    }
  }

  return {projects: working, syncedCount: totalSynced};
}

/**
 * Sync all custom World DB categories across every book in a series cluster.
 */
export function syncCustomCategoriesAcrossSeries(
  projects: Project[],
  seedProjectId: string
): Project[] {
  const clusterIds = new Set([seedProjectId, ...getSeriesPeerIds(projects, seedProjectId)]);
  if (clusterIds.size < 2) return projects;
  const merged: WorldEntryCategory[] = [];
  for (const p of projects) {
    if (!clusterIds.has(p.id)) continue;
    for (const cat of p.worldCategories ?? []) {
      const idx = merged.findIndex(
        (m) => m.id === cat.id || m.label.toLowerCase() === cat.label.toLowerCase()
      );
      if (idx < 0) {
        merged.push({...cat, ...(cat.subtypes ? {subtypes: [...cat.subtypes]} : {})});
      } else {
        const sub = Array.from(new Set([...(merged[idx].subtypes ?? []), ...(cat.subtypes ?? [])]));
        merged[idx] = {
          ...merged[idx],
          label: cat.label,
          color: cat.color,
          ...(sub.length > 0 ? {subtypes: sub} : {}),
        };
      }
    }
  }
  if (merged.length === 0) return projects;
  const now = new Date().toISOString();
  return projects.map((p) =>
    clusterIds.has(p.id)
      ? {
          ...p,
          worldCategories: merged.map((c) => ({
            ...c,
            ...(c.subtypes ? {subtypes: [...c.subtypes]} : {}),
          })),
          updatedAt: now,
        }
      : p
  );
}
