import type {
  CharacterProfile,
  CodexNode,
  CodexState,
  Corkboard,
  CustomMetadataCategory,
  DropPosition,
  FileNode,
  MarkovList,
  MindMap,
  Project,
  StoryMap,
  Timeline,
  WorldCalendar,
  WorldEntry,
  WorldEntryCategory,
  WritingSession,
} from '../types.ts';
import {COVER_PRESETS} from './coverPresets.ts';
import {normalizeImageFrame} from './imageFrame.ts';
import {sanitizeCoverUrl, sanitizeHtml} from './sanitize.ts';

export const STORAGE_KEY = 'lorecodex_state_v1';

const WELCOME_NODES: CodexNode[] = [
  {
    id: 'folder-world',
    name: 'Worldbuilding',
    type: 'folder',
    isOpen: true,
    children: [
      {
        id: 'welcome-note',
        name: 'Welcome to Author Hub 2',
        type: 'file',
        updatedAt: new Date().toISOString(),
        content: `<h2>Welcome to Author Hub 2</h2><p>Use the floating glass sidebar on the left to organize your <strong>characters</strong>, <strong>chapters</strong>, <strong>magic systems</strong>, <strong>kingdoms</strong>, and <strong>plot outlines</strong> into nested folders.</p><ul><li>Use the <strong>Library</strong> button at the top of the sidebar to return to your Bookshelf Dashboard and switch between projects.</li><li>All notes and books save automatically in your browser so you never lose work.</li><li>Toggle <strong>Fit</strong> or <strong>Auto</strong> in the header bar to switch between filling the editor box or auto-growing height as you type.</li></ul>`,
      },
    ],
  },
];

const DEFAULT_PROJECT: Project = {
  id: 'project-default',
  title: 'My First Book',
  subtitle: 'Worldbuilding notes, chapters, and outlines',
  category: 'Fantasy',
  status: 'Drafting',
  coverUrl: COVER_PRESETS[0].url,
  accentColor: COVER_PRESETS[0].accentColor,
  pinned: true,
  activeFile: 'welcome-note',
  nodes: WELCOME_NODES,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_STATE: CodexState = {
  theme: 'dark',
  activeProjectId: null,
  activeFile: DEFAULT_PROJECT.activeFile,
  nodes: DEFAULT_PROJECT.nodes,
  projects: [DEFAULT_PROJECT],
};

export function generateId(prefix = 'node'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeTree(nodes: CodexNode[]): CodexNode[] {
  return nodes.map((node) => {
    if (node.type === 'file') {
      return {...node, content: sanitizeHtml(node.content ?? '')};
    }
    return {...node, children: sanitizeTree(node.children ?? [])};
  });
}

function sanitizeProject(raw: Partial<Project>, index: number): Project {
  const now = new Date().toISOString();
  const preset = COVER_PRESETS[index % COVER_PRESETS.length];
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : generateId('project'),
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'Untitled Book',
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : '',
    category:
      typeof raw.category === 'string' && raw.category.trim() ? raw.category.trim() : 'General',
    status:
      raw.status === 'Outlining' ||
      raw.status === 'Drafting' ||
      raw.status === 'Revising' ||
      raw.status === 'Complete'
        ? raw.status
        : 'Drafting',
    coverUrl: sanitizeCoverUrl(raw.coverUrl),
    ...(normalizeImageFrame(raw.coverFrame) ? {coverFrame: normalizeImageFrame(raw.coverFrame)} : {}),
    accentColor:
      typeof raw.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.accentColor)
        ? raw.accentColor
        : preset.accentColor,
    pinned: Boolean(raw.pinned),
    activeFile: typeof raw.activeFile === 'string' ? raw.activeFile : null,
    nodes: Array.isArray(raw.nodes) ? sanitizeTree(raw.nodes) : [],
    characters: Array.isArray(raw.characters)
      ? (raw.characters as CharacterProfile[]).map((c) => ({
          ...c,
          avatarUrl: sanitizeCoverUrl(c.avatarUrl),
          ...(normalizeImageFrame(c.avatarFrame) ? {avatarFrame: normalizeImageFrame(c.avatarFrame)} : {}),
          links: Array.isArray(c.links) ? c.links : [],
          customFields: c.customFields && typeof c.customFields === 'object' ? c.customFields : {},
          customTags: c.customTags && typeof c.customTags === 'object' ? c.customTags : {},
        }))
      : [],
    customMetadataCategories: Array.isArray(raw.customMetadataCategories)
      ? (raw.customMetadataCategories as CustomMetadataCategory[])
      : [],
    timelines: Array.isArray(raw.timelines) ? (raw.timelines as Timeline[]) : [],
    ...(Array.isArray(raw.calendars) && raw.calendars.length > 0
      ? {calendars: raw.calendars as WorldCalendar[]}
      : {}),
    mindMaps: Array.isArray(raw.mindMaps) ? (raw.mindMaps as MindMap[]) : [],
    maps: Array.isArray(raw.maps) ? (raw.maps as StoryMap[]) : [],
    corkboards: Array.isArray(raw.corkboards) ? (raw.corkboards as Corkboard[]) : undefined,
    markovLists: Array.isArray(raw.markovLists) ? (raw.markovLists as MarkovList[]) : [],
    savedIdeas: Array.isArray(raw.savedIdeas) ? (raw.savedIdeas as string[]) : [],
    worldEntries: Array.isArray(raw.worldEntries) ? (raw.worldEntries as WorldEntry[]) : [],
    ...(Array.isArray(raw.worldCategories) && raw.worldCategories.length > 0
      ? {worldCategories: raw.worldCategories as WorldEntryCategory[]}
      : {}),
    writingSessions: Array.isArray(raw.writingSessions)
      ? (raw.writingSessions as WritingSession[])
      : [],
    ...(typeof raw.wordGoal === 'number' && Number.isFinite(raw.wordGoal) && raw.wordGoal > 0
      ? {wordGoal: Math.round(raw.wordGoal)}
      : {}),
    ...(typeof raw.dailyWordGoal === 'number' &&
    Number.isFinite(raw.dailyWordGoal) &&
    raw.dailyWordGoal > 0
      ? {dailyWordGoal: Math.round(raw.dailyWordGoal)}
      : {}),
    ...(typeof raw.seriesName === 'string' && raw.seriesName.trim()
      ? {seriesName: raw.seriesName.trim().slice(0, 80)}
      : {}),
    ...(Array.isArray(raw.linkedProjectIds)
      ? {
          linkedProjectIds: Array.from(
            new Set(
              raw.linkedProjectIds.filter(
                (id): id is string => typeof id === 'string' && Boolean(id) && id !== raw.id
              )
            )
          ),
        }
      : {}),
    ...(typeof raw.scratchpad === 'string' ? {scratchpad: raw.scratchpad} : {}),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
  };
}

export function hasStoredLocalState(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function sanitizeLoadedState(parsed: Partial<CodexState> | null | undefined): CodexState | null {
  if (!parsed || typeof parsed !== 'object') return null;

  if (Array.isArray(parsed.projects)) {
    const projects = parsed.projects.map((p, idx) => sanitizeProject(p, idx));
    const activeProjectId =
      typeof parsed.activeProjectId === 'string' &&
      projects.some((p) => p.id === parsed.activeProjectId)
        ? parsed.activeProjectId
        : null;
    const activeProj = projects.find((p) => p.id === activeProjectId) ?? null;
    let wallpapers: CodexState['wallpapers'] = undefined;
    if (parsed.wallpapers && typeof parsed.wallpapers === 'object') {
      const w = parsed.wallpapers;
      const light = sanitizeCoverUrl(w.light);
      const dark = sanitizeCoverUrl(w.dark);
      if (light || dark) {
        const opacityRaw =
          typeof w.panelOpacity === 'number' && Number.isFinite(w.panelOpacity)
            ? Math.max(20, Math.min(95, Math.round(w.panelOpacity)))
            : undefined;
        wallpapers = {
          light: light ?? '/src/assets/images/author_hub_daylight_waves_1797776130499.jpg',
          dark: dark ?? '/src/assets/images/author_hub_dark_mesh_1797773204191.jpg',
          customLight: sanitizeCoverUrl(w.customLight),
          customDark: sanitizeCoverUrl(w.customDark),
          ...(normalizeImageFrame(w.lightFrame) ? {lightFrame: normalizeImageFrame(w.lightFrame)} : {}),
          ...(normalizeImageFrame(w.darkFrame) ? {darkFrame: normalizeImageFrame(w.darkFrame)} : {}),
          ...(opacityRaw !== undefined ? {panelOpacity: opacityRaw} : {}),
          ...(typeof w.autoContrastText === 'boolean'
            ? {autoContrastText: w.autoContrastText}
            : {}),
        };
      }
    }
    return {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      activeProjectId,
      activeFile: activeProj?.activeFile ?? null,
      nodes: activeProj?.nodes ?? [],
      projects,
      wallpapers,
    };
  }

  // Migrate legacy single-workspace data into the first project without losing any notes
  if (Array.isArray(parsed.nodes)) {
    const nodes = sanitizeTree(parsed.nodes);
    const activeFile =
      typeof parsed.activeFile === 'string' ? parsed.activeFile : findFirstFileId(nodes);
    const now = new Date().toISOString();
    const migrated: Project = {
      id: 'project-migrated',
      title: 'My First Book',
      subtitle: 'Migrated from your existing Author Hub workspace',
      category: 'Fantasy',
      status: 'Drafting',
      coverUrl: COVER_PRESETS[0].url,
      accentColor: COVER_PRESETS[0].accentColor,
      pinned: true,
      activeFile,
      nodes,
      createdAt: now,
      updatedAt: now,
    };
    return {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      activeProjectId: null,
      activeFile: migrated.activeFile,
      nodes: migrated.nodes,
      projects: [migrated],
    };
  }

  return null;
}

export function loadLocalState(): CodexState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CodexState>;
      const sanitized = sanitizeLoadedState(parsed);
      if (sanitized) return sanitized;
    }
  } catch (err) {
    console.warn('Failed to read local state:', err);
  }
  return structuredClone(DEFAULT_STATE);
}

export function buildPersistPayload(state: CodexState): CodexState {
  const activeProj =
    state.projects.find((p) => p.id === state.activeProjectId) ?? state.projects[0] ?? null;
  // Active project nodes already live inside state.projects; don't duplicate them at top level
  return {
    ...state,
    activeFile: activeProj?.activeFile ?? null,
    nodes: [],
  };
}

export function persistLocalState(state: CodexState, prebuiltPayload?: CodexState): boolean {
  try {
    const payload = prebuiltPayload ?? buildPersistPayload(state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.warn('Failed to save local state:', err);
    return false;
  }
}

export function createStarterProjectNodes(title: string): {nodes: CodexNode[]; activeFile: string} {
  const noteId = generateId('note');
  const folderId = generateId('folder');
  const nodes: CodexNode[] = [
    {
      id: folderId,
      name: 'Chapters',
      type: 'folder',
      isOpen: true,
      children: [
        {
          id: noteId,
          name: 'Chapter 1',
          type: 'file',
          updatedAt: new Date().toISOString(),
          content: `<h2>${title.replace(/[<>]/g, '')}</h2><p>Begin your story here...</p>`,
        },
      ],
    },
  ];
  return {nodes, activeFile: noteId};
}

export function createDefaultTimeline(name = 'Main Story'): Timeline {
  const now = new Date().toISOString();
  return {
    id: generateId('tl'),
    name,
    description: '',
    periods: [
      {
        id: generateId('per'),
        name: 'Act I',
        rangeLabel: 'Beginning',
        color: '#2E62C6',
        collapsed: false,
      },
      {
        id: generateId('per'),
        name: 'Act II',
        rangeLabel: 'Rising Action',
        color: '#7C4DFF',
        collapsed: false,
      },
      {
        id: generateId('per'),
        name: 'Act III',
        rangeLabel: 'Resolution',
        color: '#C74B7B',
        collapsed: false,
      },
    ],
    events: [],
    labels: ['Plot Twist', 'Turning Point', 'Backstory', 'World Event'],
    createdAt: now,
    updatedAt: now,
  };
}

export const STARTER_MAP_URL = '/src/assets/images/starter_world_map_1797778500425.jpg';

export function createDefaultMindMap(name = 'Story Web'): MindMap {
  const now = new Date().toISOString();
  return {
    id: generateId('mm'),
    name,
    categories: [
      {id: 'cat-character', name: 'Character', color: '#0071e3'},
      {id: 'cat-event', name: 'Event', color: '#c74b7b'},
      {id: 'cat-place', name: 'Place', color: '#2e6a50'},
      {id: 'cat-faction', name: 'Faction', color: '#7c4a9c'},
      {id: 'cat-idea', name: 'Idea', color: '#b8761b'},
    ],
    nodes: [],
    edges: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function createStarterMap(name = 'World Map'): StoryMap {
  const now = new Date().toISOString();
  return {
    id: generateId('map'),
    name,
    description: 'Sample parchment world map — upload your own anytime.',
    imageUrl: STARTER_MAP_URL,
    locations: [],
    tokens: [],
    paths: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function findFileById(nodes: CodexNode[], id: string | null): FileNode | null {
  if (!id) return null;
  for (const node of nodes) {
    if (node.id === id && node.type === 'file') return node;
    if (node.type === 'folder') {
      const found = findFileById(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

export function findFirstFileId(nodes: CodexNode[]): string | null {
  for (const node of nodes) {
    if (node.type === 'file') return node.id;
    const found = findFirstFileId(node.children);
    if (found) return found;
  }
  return null;
}

export function findNodeById(nodes: CodexNode[], id: string): CodexNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.type === 'folder') {
      const found = findNodeById(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

export function updateNodeById(
  nodes: CodexNode[],
  id: string,
  updater: (node: CodexNode) => CodexNode
): CodexNode[] {
  let changed = false;
  const next = nodes.map((node) => {
    if (node.id === id) {
      const updated = updater(node);
      if (updated !== node) changed = true;
      return updated;
    }
    if (node.type === 'folder') {
      const nextChildren = updateNodeById(node.children, id, updater);
      if (nextChildren !== node.children) {
        changed = true;
        return {...node, children: nextChildren};
      }
      return node;
    }
    return node;
  });
  return changed ? next : nodes;
}

export function insertChildNode(
  nodes: CodexNode[],
  parentFolderId: string | null,
  newNode: CodexNode
): CodexNode[] {
  if (!parentFolderId) {
    return [...nodes, newNode];
  }
  return nodes.map((node) => {
    if (node.id === parentFolderId && node.type === 'folder') {
      return {...node, isOpen: true, children: [...node.children, newNode]};
    }
    if (node.type === 'folder') {
      return {...node, children: insertChildNode(node.children, parentFolderId, newNode)};
    }
    return node;
  });
}

export function deleteNodeById(nodes: CodexNode[], id: string): CodexNode[] {
  return nodes
    .filter((node) => node.id !== id)
    .map((node) =>
      node.type === 'folder' ? {...node, children: deleteNodeById(node.children, id)} : node
    );
}

export function isNodeDescendant(nodes: CodexNode[], parentId: string, candidateChildId: string): boolean {
  const parent = findNodeById(nodes, parentId);
  if (!parent || parent.type !== 'folder') return false;
  for (const child of parent.children) {
    if (child.id === candidateChildId) return true;
    if (child.type === 'folder' && isNodeDescendant(parent.children, child.id, candidateChildId)) {
      return true;
    }
  }
  return false;
}

function insertRelativeToTarget(
  nodes: CodexNode[],
  targetId: string,
  nodeToInsert: CodexNode,
  position: DropPosition
): {nodes: CodexNode[]; inserted: boolean} {
  let inserted = false;
  const next: CodexNode[] = [];

  for (const item of nodes) {
    if (item.id === targetId) {
      if (position === 'before') {
        next.push(nodeToInsert, item);
        inserted = true;
      } else if (position === 'after') {
        next.push(item, nodeToInsert);
        inserted = true;
      } else if (position === 'inside' && item.type === 'folder') {
        next.push({
          ...item,
          isOpen: true,
          children: [...item.children, nodeToInsert],
        });
        inserted = true;
      } else {
        next.push(item);
      }
      continue;
    }

    if (item.type === 'folder') {
      const childRes = insertRelativeToTarget(item.children, targetId, nodeToInsert, position);
      if (childRes.inserted) {
        inserted = true;
        next.push({...item, children: childRes.nodes});
        continue;
      }
    }
    next.push(item);
  }

  return {nodes: next, inserted};
}

/**
 * Reorder or reparent a file or folder smoothly in the tree.
 * Returns the original tree if the move is invalid (e.g., dropping a folder into itself).
 */
export function moveNodeInTree(
  nodes: CodexNode[],
  dragId: string,
  targetId: string,
  position: DropPosition
): CodexNode[] {
  if (dragId === targetId) return nodes;
  if (isNodeDescendant(nodes, dragId, targetId)) return nodes;

  const moving = findNodeById(nodes, dragId);
  if (!moving) return nodes;

  const target = findNodeById(nodes, targetId);
  if (!target) return nodes;
  if (position === 'inside' && target.type !== 'folder') return nodes;

  const withoutMoving = deleteNodeById(nodes, dragId);
  const {nodes: reordered, inserted} = insertRelativeToTarget(
    withoutMoving,
    targetId,
    moving,
    position
  );
  return inserted ? reordered : nodes;
}

export function moveNodeToRootEnd(nodes: CodexNode[], dragId: string): CodexNode[] {
  const moving = findNodeById(nodes, dragId);
  if (!moving) return nodes;
  const withoutMoving = deleteNodeById(nodes, dragId);
  return [...withoutMoving, moving];
}

const TEXT_CACHE_MAX = 300;
const stripHtmlCache = new Map<string, string>();
const wordStatsCache = new Map<string, {words: number; chars: number}>();
const inlineLinksCache = new Map<string, Array<{type: string; id: string; subId?: string}>>();
let entityDecoderEl: HTMLTextAreaElement | null = null;

function decodeEntities(text: string): string {
  if (!text.includes('&')) return text;
  if (typeof document === 'undefined') {
    return text
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'");
  }
  if (!entityDecoderEl) {
    entityDecoderEl = document.createElement('textarea');
  }
  entityDecoderEl.innerHTML = text;
  return entityDecoderEl.value;
}

function lruGet<V>(cache: Map<string, V>, key: string): V | undefined {
  const hit = cache.get(key);
  if (hit !== undefined) {
    cache.delete(key);
    cache.set(key, hit);
  }
  return hit;
}

function lruSet<V>(cache: Map<string, V>, key: string, value: V): void {
  if (cache.size >= TEXT_CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, value);
}

export function stripHtml(html: string): string {
  if (!html) return '';
  if (!html.includes('<') && !html.includes('&')) return html;
  const cached = html.length <= 200_000 ? lruGet(stripHtmlCache, html) : undefined;
  if (cached !== undefined) return cached;
  const stripped = html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr|td|th|pre|section|article)>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '');
  const decoded = decodeEntities(stripped);
  if (html.length <= 200_000) lruSet(stripHtmlCache, html, decoded);
  return decoded;
}

export function countPlainTextWords(text: string): number {
  if (!text) return 0;
  const matches = text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu);
  return matches ? matches.length : 0;
}

export function filterNodes(nodes: CodexNode[], query: string): CodexNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;

  const result: CodexNode[] = [];
  for (const node of nodes) {
    if (node.type === 'file') {
      const nameMatch = node.name.toLowerCase().includes(q);
      const bodyMatch = stripHtml(node.content).toLowerCase().includes(q);
      if (nameMatch || bodyMatch) result.push(node);
    } else {
      const filteredChildren = filterNodes(node.children, q);
      if (filteredChildren.length > 0 || node.name.toLowerCase().includes(q)) {
        result.push({...node, isOpen: true, children: filteredChildren});
      }
    }
  }
  return result;
}

export function countWordStats(html: string): {words: number; chars: number} {
  if (!html) return {words: 0, chars: 0};
  const cached = html.length <= 200_000 ? lruGet(wordStatsCache, html) : undefined;
  if (cached !== undefined) return cached;
  const text = stripHtml(html).replace(/\s+/g, ' ').trim();
  const res = text ? {words: countPlainTextWords(text), chars: text.length} : {words: 0, chars: 0};
  if (html.length <= 200_000) lruSet(wordStatsCache, html, res);
  return res;
}

export function countCodexTotals(nodes: CodexNode[]): {notes: number; folders: number} {
  let notes = 0;
  let folders = 0;
  for (const node of nodes) {
    if (node.type === 'file') {
      notes += 1;
    } else {
      folders += 1;
      const sub = countCodexTotals(node.children);
      notes += sub.notes;
      folders += sub.folders;
    }
  }
  return {notes, folders};
}

const fileNodeWordCountCache = new WeakMap<FileNode, number>();

export function countProjectWords(nodes: CodexNode[]): number {
  let total = 0;
  for (const node of nodes) {
    if (node.type === 'file') {
      let cached = fileNodeWordCountCache.get(node);
      if (cached === undefined) {
        cached = countWordStats(node.content).words;
        fileNodeWordCountCache.set(node, cached);
      }
      total += cached;
    } else {
      total += countProjectWords(node.children);
    }
  }
  return total;
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString([], {month: 'short', day: 'numeric'});
}

export interface FlatNoteRef {
  id: string;
  name: string;
  folderPath: string;
  node: FileNode;
}

export function collectNotesWithPath(nodes: CodexNode[], parentPath = ''): FlatNoteRef[] {
  const out: FlatNoteRef[] = [];
  for (const node of nodes) {
    if (node.type === 'file') {
      out.push({id: node.id, name: node.name, folderPath: parentPath, node});
    } else {
      const nextPath = parentPath ? `${parentPath} / ${node.name}` : node.name;
      out.push(...collectNotesWithPath(node.children, nextPath));
    }
  }
  return out;
}

/** Extract all inline lore entity references from note HTML. */
export function extractInlineLoreLinks(
  html: string
): Array<{type: string; id: string; subId?: string}> {
  if (!html || (!html.includes('lore-note') && !html.includes('data-lore-type') && !html.includes('#lore:'))) {
    return [];
  }
  const cached = html.length <= 200_000 ? lruGet(inlineLinksCache, html) : undefined;
  if (cached !== undefined) return cached;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const seen = new Set<string>();
  const out: Array<{type: string; id: string; subId?: string}> = [];
  const push = (type: string, id: string, subId?: string) => {
    if (!type || !id) return;
    const key = `${type}:${id}:${subId ?? ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(subId ? {type, id, subId} : {type, id});
  };
  doc
    .querySelectorAll('a[data-lore-type], a[href^="#lore:"], a[data-note-link], a[href^="#lore-note:"]')
    .forEach((el) => {
      const loreType = el.getAttribute('data-lore-type');
      const loreId = el.getAttribute('data-lore-id');
      if (loreType && loreId) {
        push(loreType, loreId, el.getAttribute('data-lore-sub-id') || undefined);
        return;
      }
      const href = el.getAttribute('href') ?? '';
      if (href.startsWith('#lore:')) {
        const parts = href.slice('#lore:'.length).split(':');
        if (parts.length >= 2 && parts[0] && parts[1]) {
          push(parts[0], parts[1], parts[2] || undefined);
          return;
        }
      }
      const attrId = el.getAttribute('data-note-link');
      if (attrId) {
        push('note', attrId);
        return;
      }
      if (href.startsWith('#lore-note:')) {
        const parsed = href.slice('#lore-note:'.length).trim();
        if (parsed) push('note', parsed);
      }
    });
  if (html.length <= 200_000) lruSet(inlineLinksCache, html, out);
  return out;
}

/** Extract all note IDs referenced inline via data-note-link, #lore-note:<id>, or data-lore-type="note". */
export function extractInlineNoteLinkIds(html: string): string[] {
  return extractInlineLoreLinks(html)
    .filter((l) => l.type === 'note')
    .map((l) => l.id);
}

/** All outgoing note IDs from a note (union of inline links and manual related links). */
export function getNoteOutgoingLinkIds(note: FileNode): string[] {
  const ids = new Set<string>(extractInlineNoteLinkIds(note.content));
  for (const id of note.linkedNoteIds ?? []) {
    if (id) ids.add(id);
  }
  ids.delete(note.id);
  return Array.from(ids);
}


