export type ThemeMode = 'dark' | 'light';

export type ProjectStatus = 'Outlining' | 'Drafting' | 'Revising' | 'Complete';

export type EditorSizeMode = 'fit' | 'auto';

export type WorkspaceSection =
  | 'notes'
  | 'characters'
  | 'timelines'
  | 'calendar'
  | 'mindmaps'
  | 'maps'
  | 'generators'
  | 'codex'
  | 'stats';

export type LoreLinkType =
  | 'note'
  | 'character'
  | 'world'
  | 'map'
  | 'pin'
  | 'timeline'
  | 'event'
  | 'mindmap';

export interface LoreLinkTarget {
  type: LoreLinkType;
  /** Primary entity ID (for pin: mapId, for event: timelineId) */
  id: string;
  /** Secondary ID (for pin: pinId, for event: eventId) */
  subId?: string;
  /** Human-readable label shown in titles and inserted when no text is selected */
  label: string;
  /** Optional in-memory hover preview metadata (never stored in saved files) */
  previewSubtitle?: string;
  previewSummary?: string;
  previewMeta?: string;
  previewImageUrl?: string;
  previewColor?: string;
}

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
  /** Optional structured custom calendar link for birthday */
  birthCalendarDate?: CalendarDateRef;
  /** Optional structured custom calendar link for deathday */
  deathCalendarDate?: CalendarDateRef;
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
  /** Optional non-destructive focal point & zoom for rendering the portrait */
  avatarFrame?: ImageFrame;
  accentColor: string;
  pinned?: boolean;
  links?: CharacterLinkRef[];
  /** Optional shared canon key linking this character across books in a series */
  seriesSharedKey?: string;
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
  /** Optional structured custom calendar date linked to this event */
  calendarDate?: CalendarDateRef;
  summary?: string;
  notes?: string;
  periodId: string;
  labels: string[];
  color: string;
  characterIds: string[];
  connectedEventIds: string[];
  linkedNoteId?: string;
  linkedMapId?: string;
  linkedPinId?: string;
  linkedMapEventId?: string;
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
  /** Optional shared canon key linking this timeline across books in a series */
  seriesSharedKey?: string;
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

export type MapPinIcon =
  | 'pin'
  | 'city'
  | 'castle'
  | 'mountain'
  | 'forest'
  | 'port'
  | 'temple'
  | 'camp'
  | 'danger'
  | 'star'
  | 'swords'
  | 'shield'
  | 'crown'
  | 'flag'
  | 'scroll'
  | 'compass'
  | 'eye'
  | 'moon'
  | 'sun'
  | 'lightning'
  | 'waves'
  | 'gem'
  | 'book'
  | 'tent'
  | 'wheat'
  | 'tower'
  | 'coins'
  | 'sparkles'
  | 'heart'
  | 'ghost'
  | 'feather'
  | 'leaf'
  | 'bug'
  | 'droplet'
  | 'snowflake'
  | 'globe'
  | 'key'
  | 'scale'
  | 'crosshair';

export interface MapRegion {
  id: string;
  name: string;
  color: string;
  opacity?: number;
  points: {x: number; y: number}[];
  notes?: string;
  showLabel?: boolean;
  linkedWorldEntryId?: string;
}

export interface MapLocationPin {
  id: string;
  name: string;
  kind?: string;
  icon?: MapPinIcon;
  customEmoji?: string;
  customImageUrl?: string;
  customImageFrame?: ImageFrame;
  notes?: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  color: string;
  showLabel?: boolean;
  linkedWorldEntryId?: string;
  /** Optional manually linked chapter/note IDs */
  linkedNoteIds?: string[];
  /** Optional linked nested sub-map (city map, building, or floor plan) */
  linkedSubMapId?: string;
}

export interface MapEvent {
  id: string;
  title: string;
  kind?: string;
  /** Signed integer world year (e.g. -400 to 300) */
  year: number;
  /** Optional intra-year offset [0..0.999] */
  yearOffset?: number;
  /** Optional structured custom calendar date synced with year/yearOffset */
  calendarDate?: CalendarDateRef;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  color: string;
  icon?: MapPinIcon;
  customEmoji?: string;
  customImageUrl?: string;
  customImageFrame?: ImageFrame;
  notes?: string;
  /** Whether playback should briefly pause on this event when pause-on-events is enabled */
  pauseOnEvent?: boolean;
  showLabel?: boolean;
  linkedWorldEntryId?: string;
  /** Optional manually linked chapter/note IDs */
  linkedNoteIds?: string[];
  linkedTimelineId?: string;
  linkedTimelineEventId?: string;
}

export interface MapCharacterToken {
  id: string;
  characterId: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  note?: string;
  showLabel?: boolean;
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
  showLabel?: boolean;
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
  showLabel?: boolean;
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
  /** Optional linked custom WorldCalendar ID for eras, months, days, and seasons */
  calendarId?: string;
  /** Optional physical width represented by the full map image (for travel ruler) */
  scaleWidth?: number;
  scaleUnit?: 'mi' | 'km';
  locations: MapLocationPin[];
  events?: MapEvent[];
  regions?: MapRegion[];
  tokens: MapCharacterToken[];
  paths: MapJourneyPath[];
  /** Optional shared canon key linking this map across books in a series */
  seriesSharedKey?: string;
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

export type BuiltInWorldEntryKind =
  | 'species'
  | 'material'
  | 'spell'
  | 'place'
  | 'faction'
  | 'item'
  | 'culture';

export type WorldEntryKind = BuiltInWorldEntryKind | (string & {});

/** Optional user-defined custom category for the World Database */
export interface WorldEntryCategory {
  id: string;
  label: string;
  color: string;
  subtypes?: string[];
}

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
  imageFrame?: ImageFrame;
  /** Optional shared canon key linking this World DB entry across books in a series */
  seriesSharedKey?: string;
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

export type ChapterStatus = 'Outline' | 'Draft' | 'Revised' | 'Final';

export interface FileNode {
  id: string;
  name: string;
  type: 'file';
  content: string;
  status?: ChapterStatus;
  wordTarget?: number;
  synopsis?: string;
  povCharacterId?: string;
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

export type StickyNoteColor = 'cream' | 'butter' | 'mint' | 'sky' | 'blush' | 'lavender';

export interface CorkboardCard {
  id: string;
  /** Optional linked book note ID; omitted for standalone freeform sticky notes */
  noteId?: string;
  /** Standalone sticky note title (ignored when linked to a note) */
  title?: string;
  /** Standalone sticky note body (when linked to a note, edits note synopsis) */
  body?: string;
  color: StickyNoteColor;
  x: number;
  y: number;
  rotation?: number;
}

export interface CorkboardGroup {
  id: string;
  label: string;
  color: StickyNoteColor;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CorkboardLink {
  id: string;
  fromCardId: string;
  toCardId: string;
  color?: string;
  label?: string;
}

export interface Corkboard {
  id: string;
  name: string;
  cards: CorkboardCard[];
  groups: CorkboardGroup[];
  links?: CorkboardLink[];
  texture?: 'cork' | 'linen' | 'dots';
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  title: string;
  subtitle?: string;
  category: string;
  status: ProjectStatus;
  coverUrl?: string;
  coverFrame?: ImageFrame;
  accentColor: string;
  pinned?: boolean;
  activeFile: string | null;
  nodes: CodexNode[];
  characters?: CharacterProfile[];
  customMetadataCategories?: CustomMetadataCategory[];
  timelines?: Timeline[];
  calendars?: WorldCalendar[];
  mindMaps?: MindMap[];
  maps?: StoryMap[];
  corkboards?: Corkboard[];
  markovLists?: MarkovList[];
  savedIdeas?: string[];
  worldEntries?: WorldEntry[];
  worldCategories?: WorldEntryCategory[];
  writingSessions?: WritingSession[];
  wordGoal?: number;
  dailyWordGoal?: number;
  seriesName?: string;
  linkedProjectIds?: string[];
  scratchpad?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WallpaperPreferences {
  light: string;
  dark: string;
  customLight?: string;
  customDark?: string;
  lightFrame?: ImageFrame;
  darkFrame?: ImageFrame;
  /** Panel opacity percentage (20..95) so busy custom backgrounds stay readable */
  panelOpacity?: number;
  /** Optional auto-contrast text mode that flips readable text colors from background brightness */
  autoContrastText?: boolean;
}

export interface ImageFrame {
  /** Horizontal focal point in percent (0 = left, 50 = center, 100 = right) */
  x: number;
  /** Vertical focal point in percent (0 = top, 50 = center, 100 = bottom) */
  y: number;
  /** Zoom multiplier (>= 1) centered on the focal point */
  zoom: number;
}

/** A single month definition inside a calendar era/ruleset */
export interface CalendarMonth {
  id: string;
  name: string;
  shortName?: string;
  days: number;
  seasonId?: string;
}

/** A season definition inside a calendar era/ruleset */
export interface CalendarSeason {
  id: string;
  name: string;
  color: string;
  notes?: string;
}

/** Optional leap-year rule for an era */
export interface CalendarLeapRule {
  enabled: boolean;
  everyYears: number;
  monthId: string;
  extraDays: number;
}

/** Optional recurring holiday or notable festival on a calendar date */
export interface CalendarHoliday {
  id: string;
  name: string;
  monthId: string;
  day: number;
  color: string;
  description?: string;
}

/**
 * An era spans a continuous range of signed world years (e.g. -6000000..0 for 6000000 BC - 0 BC,
 * or 1..2026 for 1 AD - 2026 AD). Each era can define its OWN months, day counts, seasons, weekdays,
 * leap rule, holidays, and year-counting direction.
 */
export interface CalendarEra {
  id: string;
  name: string;
  abbrev: string;
  startYear: number;
  endYear?: number;
  displayMode: 'ascending' | 'descending' | 'world';
  displayStartNumber?: number;
  color: string;
  description?: string;
  months: CalendarMonth[];
  seasons: CalendarSeason[];
  weekdays: string[];
  leapRule?: CalendarLeapRule;
  holidays?: CalendarHoliday[];
}

/** Structured reference to a specific custom calendar date */
export interface CalendarDateRef {
  calendarId: string;
  eraId: string;
  eraYear: number;
  /** 1-based month index inside era.months */
  monthIndex: number;
  /** 1-based day inside that month */
  day: number;
  /** Cached canonical signed world year for sorting, map scrubber sync, and age math */
  worldYear: number;
}

/** A customizable world calendar system attached to a project */
export interface WorldCalendar {
  id: string;
  name: string;
  description?: string;
  eras: CalendarEra[];
  isDefault?: boolean;
  currentDate?: CalendarDateRef;
  /** Optional shared canon key linking this calendar across books in a series */
  seriesSharedKey?: string;
  createdAt: string;
  updatedAt: string;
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
