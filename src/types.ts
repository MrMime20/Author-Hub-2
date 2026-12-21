export type ThemeMode = 'dark' | 'light';

export type ProjectStatus = 'Outlining' | 'Drafting' | 'Revising' | 'Complete';

export type EditorSizeMode = 'fit' | 'auto';

export type WorkspaceSection =
  | 'notes'
  | 'characters'
  | 'timelines'
  | 'mindmaps'
  | 'maps'
  | 'generators'
  | 'codex'
  | 'stats';

export type CharacterRole =
  | 'Protagonist'
  | 'Deuteragonist'
  | 'Antagonist'
  | 'Supporting'
  | 'Mentor'
  | 'Minor'
  | 'Other';

/** Project-wide reusable custom metadata category with shared tags */
export interface CustomMetadataCategory {
  id: string;
  name: string;
  tags: string[];
  color?: string;
}

/** Foundation for linking characters to other characters, timelines, maps, and notes */
export interface CharacterLinkRef {
  id: string;
  targetType: 'character' | 'timeline' | 'map' | 'note';
  targetId: string;
  label: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  alias?: string;
  role: CharacterRole;
  age?: string;
  birthDate?: string;
  deathDate?: string;
  pronouns?: string;
  species?: string;
  occupation?: string;
  faction?: string;
  origin?: string;
  status?: string;
  height?: string;
  eyeColor?: string;
  hairColor?: string;
  alignment?: string;
  appearance?: string;
  personality?: string;
  abilities?: string;
  goals?: string;
  backstory?: string;
  voiceNotes?: string;
  relationshipsNote?: string;
  /** Custom free-text value keyed by CustomMetadataCategory.id */
  customFields?: Record<string, string>;
  /** Custom selected tags keyed by CustomMetadataCategory.id */
  customTags?: Record<string, string[]>;
  avatarUrl?: string;
  accentColor: string;
  pinned?: boolean;
  links?: CharacterLinkRef[];
  createdAt: string;
  updatedAt: string;
}

export interface TimelinePeriod {
  id: string;
  name: string;
  rangeLabel?: string;
  color: string;
  collapsed?: boolean;
}

export interface TimelineEvent {
  id: string;
  title: string;
  dateLabel?: string;
  summary?: string;
  notes?: string;
  periodId: string;
  labels: string[];
  color: string;
  characterIds: string[];
  connectedEventIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Timeline {
  id: string;
  name: string;
  description?: string;
  periods: TimelinePeriod[];
  events: TimelineEvent[];
  labels: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DocumentCommentReply {
  id: string;
  text: string;
  createdAt: string;
}

export interface DocumentComment {
  id: string;
  quote: string;
  text: string;
  resolved?: boolean;
  replies?: DocumentCommentReply[];
  createdAt: string;
}

export interface MindMapCategory {
  id: string;
  name: string;
  color: string;
}

export interface MindMapNode {
  id: string;
  label: string;
  notes?: string;
  categoryId: string;
  x: number;
  y: number;
  pinned?: boolean;
  linkedCharacterId?: string;
  linkedEventId?: string;
  linkedTimelineId?: string;
  linkedWorldEntryId?: string;
}

export type MindMapEdgeStyle = 'solid' | 'dashed' | 'dotted' | 'bold' | 'arrow';

export interface MindMapEdge {
  id: string;
  fromId: string;
  toId: string;
  style: MindMapEdgeStyle;
  color: string;
  label?: string;
}

export interface MindMap {
  id: string;
  name: string;
  categories: MindMapCategory[];
  nodes: MindMapNode[];
  edges: MindMapEdge[];
  createdAt: string;
  updatedAt: string;
}

export interface MapLocationPin {
  id: string;
  name: string;
  kind?: string;
  notes?: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  color: string;
  linkedWorldEntryId?: string;
}

export interface MapCharacterToken {
  id: string;
  characterId: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  note?: string;
}

export interface MapJourneyPoint {
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  /** Optional world year (signed integer, e.g. -400 to 300) */
  year?: number;
  /** Optional position inside that year [0..0.999] (0 = start of year, 0.5 = mid-year, 0.997 = year end) */
  yearOffset?: number;
  /** Optional milestone stop label */
  label?: string;
}

export interface MapJourneyPath {
  id: string;
  name: string;
  color: string;
  dashed?: boolean;
  /** @deprecated Legacy single-traveler field kept for backward compatibility */
  characterId?: string;
  /** Multiple character travelers moving along this path */
  travelerIds?: string[];
  /** Optional parent path/waypoint when split off as a branch */
  parentPathId?: string;
  parentPointIndex?: number;
  /** Optional target path/waypoint when this branch reconnects/merges back */
  rejoinPathId?: string;
  rejoinPointIndex?: number;
  points: MapJourneyPoint[];
  notes?: string;
}

export interface StoryMap {
  id: string;
  name: string;
  description?: string;
  imageUrl: string;
  /** Custom era labels for negative/positive years (e.g. "Before" / "After", "FA" / "SA") */
  eraBeforeLabel?: string;
  eraAfterLabel?: string;
  /** Display style for intra-year timestamps on the journey scrubber */
  subYearFormat?: 'percent' | 'custom' | 'months' | 'quarters';
  /** Number of equal parts/months in a year when using custom calendar format (e.g. 4, 8, 12) */
  subYearDivisions?: number;
  /** Optional custom names for each part/month of the year */
  subYearLabels?: string[];
  locations: MapLocationPin[];
  tokens: MapCharacterToken[];
  paths: MapJourneyPath[];
  createdAt: string;
  updatedAt: string;
}

export type MarkovListCategory = 'Character' | 'Place' | 'Other';

export interface MarkovList {
  id: string;
  name: string;
  category: MarkovListCategory;
  entries: string[];
}

export type WorldEntryKind = 'species' | 'material' | 'spell' | 'place';

export interface WritingSession {
  id: string;
  fileId: string;
  fileName: string;
  startedAt: string;
  endedAt: string;
  /** Active (non-paused) writing time in seconds */
  durationSec: number;
  startWords: number;
  endWords: number;
  /** Net words written during active time */
  wordsWritten: number;
  /** Net words per minute over active time */
  wpm: number;
}

export interface WorldEntry {
  id: string;
  kind: WorldEntryKind;
  name: string;
  /** e.g. Fauna/Flora/Humanoid, Metal/Herb/Relic, Evocation/Ritual/Hex */
  subtype?: string;
  rarity?: string;
  origin?: string;
  summary?: string;
  properties?: string;
  costOrDrawback?: string;
  notes?: string;
  tags: string[];
  color: string;
  pinned?: boolean;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteSnapshot {
  id: string;
  label: string;
  content: string;
  words: number;
  createdAt: string;
}

export interface FileNode {
  id: string;
  name: string;
  type: 'file';
  content: string;
  comments?: DocumentComment[];
  linkedNoteIds?: string[];
  linkedWorldEntryIds?: string[];
  snapshots?: NoteSnapshot[];
  updatedAt?: string;
}

export interface FolderNode {
  id: string;
  name: string;
  type: 'folder';
  isOpen: boolean;
  children: CodexNode[];
}

export type CodexNode = FileNode | FolderNode;

export type DropPosition = 'before' | 'inside' | 'after';

export interface Project {
  id: string;
  title: string;
  subtitle?: string;
  category: string;
  status: ProjectStatus;
  coverUrl?: string;
  accentColor: string;
  pinned?: boolean;
  activeFile: string | null;
  nodes: CodexNode[];
  characters?: CharacterProfile[];
  customMetadataCategories?: CustomMetadataCategory[];
  timelines?: Timeline[];
  mindMaps?: MindMap[];
  maps?: StoryMap[];
  markovLists?: MarkovList[];
  savedIdeas?: string[];
  worldEntries?: WorldEntry[];
  writingSessions?: WritingSession[];
  wordGoal?: number;
  dailyWordGoal?: number;
  createdAt: string;
  updatedAt: string;
}

export interface WallpaperPreferences {
  light: string;
  dark: string;
  customLight?: string;
  customDark?: string;
}

export interface CodexState {
  theme: ThemeMode;
  activeProjectId: string | null;
  /** Mirrored active file of the active project for legacy compatibility */
  activeFile: string | null;
  /** Mirrored nodes of the active project for legacy compatibility */
  nodes: CodexNode[];
  projects: Project[];
  wallpapers?: WallpaperPreferences;
}
