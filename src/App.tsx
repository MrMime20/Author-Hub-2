import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {LiquidGlass} from 'apple-liquid-glass-webgl';
import {
  ArrowLeft,
  BookA,
  BookMarked,
  BookOpen,
  BookOpenCheck,
  ChevronDown,
  Columns2,
  Dices,
  Download,
  FilePlus,
  FileText,
  FlaskConical,
  FolderPlus,
  Footprints,
  Gauge,
  CalendarDays,
  GitBranch,
  HelpCircle,
  History,
  Image as ImageIcon,
  LayoutGrid,
  LayoutTemplate,
  Link2,
  Map as MapIcon,
  Maximize2,
  MessageSquare,
  Minimize2,
  Moon,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Replace,
  Rows3,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Sun,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {BackupsModal} from './components/BackupsModal.tsx';
import {BookSearchReplaceModal} from './components/BookSearchReplaceModal.tsx';
import {
  BreakLockOverlay,
  BreakTimerModal,
  formatMmSs,
  loadBreakRuntime,
  loadBreakSettings,
  playAlarmTone,
  saveBreakRuntime,
  saveBreakSettings,
  speakBreakAlert,
  todayStamp,
  type BreakTimerRuntime,
  type BreakTimerSettings,
} from './components/BreakTimerModal.tsx';
import {CharacterAvatar} from './components/CharacterAvatar.tsx';
import {CharacterDirectory} from './components/CharacterDirectory.tsx';
import {CharacterModal, type CharacterDraft} from './components/CharacterModal.tsx';
import {CommentsPanel} from './components/CommentsPanel.tsx';
import {CompileManuscriptModal} from './components/CompileManuscriptModal.tsx';
import {CalendarWorkspace} from './components/CalendarWorkspace.tsx';
import {ConfirmDialog} from './components/ConfirmDialog.tsx';
import {
  CHAPTER_STATUS_OPTIONS,
  CHAPTER_STATUS_STYLE,
} from './constants/chapterStatus.ts';
import {CustomMetadataModal} from './components/CustomMetadataModal.tsx';
import {Dashboard} from './components/Dashboard.tsx';
import {DiagnosticsModal} from './components/DiagnosticsModal.tsx';
import {DriveSyncConflictModal} from './components/DriveSyncConflictModal.tsx';
import {DriveSyncStatusPopover} from './components/DriveSyncStatusPopover.tsx';
import {FileTree} from './components/FileTree.tsx';
import {TemplatesModal} from './components/TemplatesModal.tsx';
import type {TemplateScope, UnifiedTemplate} from './utils/templates.ts';
import {GeneratorsWorkspace, type GeneratorTab} from './components/GeneratorsWorkspace.tsx';
import {InlineLookupPanel} from './components/InlineLookupPanel.tsx';
import {KeyboardShortcutsModal} from './components/KeyboardShortcutsModal.tsx';
import {LinkNoteModal} from './components/LinkNoteModal.tsx';
import {MapLibraryWorkspace} from './components/MapLibraryWorkspace.tsx';
import {MindMapWorkspace} from './components/MindMapWorkspace.tsx';
import {NoteSnapshotsPanel} from './components/NoteSnapshotsPanel.tsx';
import {ScratchpadDrawer} from './components/ScratchpadDrawer.tsx';
import {ProjectCover} from './components/ProjectCover.tsx';
import {ProjectModal, type ProjectDraft} from './components/ProjectModal.tsx';
import {
  QuickSwitcherModal,
  type QuickCommand,
  type QuickJumpTarget,
} from './components/QuickSwitcherModal.tsx';
import {ReaderModeModal} from './components/ReaderModeModal.tsx';
import {ShareBookModal} from './components/ShareBookModal.tsx';
import {
  decodeReaderShareHash,
  parseReaderSnapshotJson,
  parseSingleBookBundle,
  payloadToFlatNoteRefs,
  type ReaderSharePayload,
} from './utils/bookShare.ts';
import {
  loadDictionaryStore,
  mergeImportedDictionariesForProject,
  replaceDictionaryStoreFromBackup,
} from './utils/dictionaries.ts';
import {
  RichTextEditor,
  type RichTextEditorActions,
  type TypingActivityEvent,
} from './components/RichTextEditor.tsx';
import {
  SeriesBibleModal,
  type SeriesBibleQuickEditPayload,
} from './components/SeriesBibleModal.tsx';
import {
  SeriesLinkModal,
  type CarryOverResult,
} from './components/SeriesLinkModal.tsx';
import {
  reconcileSeriesCluster,
  removeSharedItemFromSeries,
  shareItemAcrossSeries,
  syncCustomCategoriesAcrossSeries,
  syncSeriesChanges,
  unshareItemInSeries,
  type SeriesDomain,
} from './utils/seriesBible.ts';
import {TimelineMetaModal} from './components/TimelineModal.tsx';
import {TimelineWorkspace} from './components/TimelineWorkspace.tsx';
import {WallpaperModal} from './components/WallpaperModal.tsx';
import {WorldCodexWorkspace} from './components/WorldCodexWorkspace.tsx';
import {
  WritingStatsWorkspace,
  formatClockTimer,
  formatDurationCompact,
} from './components/WritingStatsWorkspace.tsx';
import type {
  CalendarDateRef,
  ChapterStatus,
  CharacterProfile,
  CodexNode,
  CodexState,
  CustomMetadataCategory,
  DocumentComment,
  DropPosition,
  EditorSizeMode,
  FileNode,
  FolderNode,
  LoreLinkTarget,
  LoreLinkType,
  MarkovList,
  MindMap,
  NoteSnapshot,
  Project,
  StoryMap,
  ThemeMode,
  Timeline,
  TimelineEvent,
  WallpaperPreferences,
  WorldCalendar,
  WorldEntry,
  WorldEntryCategory,
  WorkspaceSection,
  WritingSession,
} from './types.ts';
import {
  connectGoogleDrive,
  disconnectGoogleDrive,
  getLastDriveSyncTime,
  isDriveConfigured,
  isDriveSessionRemembered,
  pullBackupFromDrive,
  pushStateToDrive,
  recordDriveSyncTime,
  restoreDriveSnapshot,
  saveDriveSnapshot,
  trySilentDriveReconnect,
  type DriveBackupPayload,
  type DriveSnapshotInfo,
} from './utils/driveSync.ts';
import {
  getLatestProjectTimestamp,
  loadStateFromIndexedDB,
  maybeAutoBackup,
  readIdbMeta,
  saveStateToIndexedDB,
} from './utils/idbStorage.ts';
import {formatMapEventDateLabel, parseYearFromDateLabel} from './utils/mapTimelineSync.ts';
import {parseImportedState, sanitizeHtml} from './utils/sanitize.ts';
import {
  buildPersistPayload,
  collectNotesWithPath,
  countCodexTotals,
  countPlainTextWords,
  countProjectWords,
  countWordStats,
  createDefaultMindMap,
  createDefaultTimeline,
  createStarterMap,
  createStarterProjectNodes,
  deleteNodeById,
  filterNodes,
  findFileById,
  findFirstFileId,
  generateId,
  getNoteOutgoingLinkIds,
  hasStoredLocalState,
  insertChildNode,
  loadLocalState,
  moveNodeInTree,
  moveNodeToRootEnd,
  persistLocalState,
  stripHtml,
  updateNodeById,
} from './utils/storage.ts';
import {
  DEFAULT_DARK_PANEL_OPACITY,
  DEFAULT_DARK_WALLPAPER,
  DEFAULT_LIGHT_PANEL_OPACITY,
  DEFAULT_LIGHT_WALLPAPER,
  measureImageLuminance,
} from './utils/wallpapers.ts';
import {getImageFrameStyle} from './utils/imageFrame.ts';

const EDITOR_SIZE_MODE_KEY = 'author_hub_editor_size_mode';
const WPM_IDLE_PAUSE_MS = 3000;
const WPM_MIN_ACTIVE_MS_FOR_DISPLAY = 2000;
const WPM_MIN_SAVE_ACTIVE_MS = 1000;
const WPM_CURRENT_WINDOW_MS = 10000;
const WPM_MIN_CURRENT_MS_FOR_DISPLAY = 1500;

const EMPTY_CHARACTERS: CharacterProfile[] = [];
const EMPTY_CUSTOM_CATEGORIES: CustomMetadataCategory[] = [];
const EMPTY_TIMELINES: Timeline[] = [];
const EMPTY_CALENDARS: WorldCalendar[] = [];
const EMPTY_MIND_MAPS: MindMap[] = [];
const EMPTY_MAPS: StoryMap[] = [];
const EMPTY_MARKOV_LISTS: MarkovList[] = [];
const EMPTY_SAVED_IDEAS: string[] = [];
const EMPTY_WORLD_ENTRIES: WorldEntry[] = [];
const EMPTY_WORLD_CATEGORIES: WorldEntryCategory[] = [];
const EMPTY_WRITING_SESSIONS: WritingSession[] = [];

const GLASS_MATERIAL = {
  refraction: 78,
  dispersion: 2.2,
  edgeReach: 0.14,
  edgeWidth: 0.22,
  rim: 0.28,
  reflection: 0.34,
  highlight: 0.38,
  hairline: 0.85,
  hairWidth: 0.55,
};

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

interface ProjectModalState {
  open: boolean;
  mode: 'create' | 'edit';
  target: Project | null;
}

interface CharacterModalState {
  open: boolean;
  mode: 'create' | 'edit';
  target: CharacterProfile | null;
}

function loadEditorSizeMode(): EditorSizeMode {
  try {
    return localStorage.getItem(EDITOR_SIZE_MODE_KEY) === 'auto' ? 'auto' : 'fit';
  } catch {
    return 'fit';
  }
}

export default function App() {
  const [state, setState] = useState<CodexState>(() => loadLocalState());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [workspaceSection, setWorkspaceSection] = useState<WorkspaceSection>('notes');
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  const [activeTimelineId, setActiveTimelineId] = useState<string | null>(null);
  const [activeCalendarId, setActiveCalendarId] = useState<string | null>(null);
  const [activeMindMapId, setActiveMindMapId] = useState<string | null>(null);
  const [activeMapId, setActiveMapId] = useState<string | null>(null);
  const [generatorTab, setGeneratorTab] = useState<GeneratorTab>('markov');
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);
  const [compileModalOpen, setCompileModalOpen] = useState(false);
  const [readerModeOpen, setReaderModeOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [searchReplaceOpen, setSearchReplaceOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const [splitRefOpen, setSplitRefOpen] = useState(false);
  const [splitRefKey, setSplitRefKey] = useState<string>('');
  const [editorToolsPos, setEditorToolsPos] = useState<{top: number; right: number} | null>(null);
  const [chapterMetaOpen, setChapterMetaOpen] = useState(false);
  const [seriesModalProjectId, setSeriesModalProjectId] = useState<string | null>(null);
  const [seriesBibleOpen, setSeriesBibleOpen] = useState(false);
  const [seriesBibleProjectId, setSeriesBibleProjectId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [focusWorldEntryId, setFocusWorldEntryId] = useState<string | null>(null);
  const [codexInitialTab, setCodexInitialTab] = useState<'codex' | 'dictionaries' | null>(null);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [pendingCommentQuote, setPendingCommentQuote] = useState<string | null>(null);
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(null);
  const [focusedMapEventId, setFocusedMapEventId] = useState<string | null>(null);
  const [customMetaOpen, setCustomMetaOpen] = useState(false);
  const [newTimelineModalOpen, setNewTimelineModalOpen] = useState(false);
  const [wallpaperModalOpen, setWallpaperModalOpen] = useState(false);
  const [backupsOpen, setBackupsOpen] = useState(false);
  const [templatesModal, setTemplatesModal] = useState<{open: boolean; scope: TemplateScope}>({
    open: false,
    scope: 'book',
  });
  const [breakTimerOpen, setBreakTimerOpen] = useState(false);
  const [readerTtsSpeaking, setReaderTtsSpeaking] = useState(false);
  const [shareBookProjectId, setShareBookProjectId] = useState<string | null>(null);
  const [sharedReaderPayload, setSharedReaderPayload] = useState<ReaderSharePayload | null>(null);
  const [breakSettings, setBreakSettings] = useState<BreakTimerSettings>(() =>
    loadBreakSettings()
  );
  const [breakRuntime, setBreakRuntime] = useState<BreakTimerRuntime>(() =>
    loadBreakRuntime(0)
  );
  const lastActivityRef = useRef<number>(Date.now());
  const breakWordProjectRef = useRef<string | null>(null);
  const [linkNoteModalOpen, setLinkNoteModalOpen] = useState(false);
  const [selectedLinkText, setSelectedLinkText] = useState('');
  const [inlineLookupOpen, setInlineLookupOpen] = useState(false);
  const [inlineLookupSeed, setInlineLookupSeed] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [wpmSession, setWpmSession] = useState<{
    fileId: string;
    fileName: string;
    status: 'waiting' | 'typing' | 'idle' | 'paused';
    activeMs: number;
    wordsWritten: number;
    wpm: number;
    currentWpm: number;
    currentReady: boolean;
    noteHint: string | null;
  } | null>(null);
  const wpmTrackerRef = useRef<{
    fileId: string;
    fileName: string;
    startedAt: string | null;
    baselineWords: number;
    currentWords: number;
    currentChars: number;
    activeMs: number;
    burstStartActiveMs: number;
    recentSamples: {activeMs: number; charDelta: number}[];
    lastTypingAt: number | null;
    status: 'waiting' | 'typing' | 'idle' | 'paused';
    manualPaused: boolean;
    noteHint: string | null;
    noteHintTimer: number | null;
  } | null>(null);
  const [saveLabel, setSaveLabel] = useState('Saved locally');
  const [editorSizeMode, setEditorSizeMode] = useState<EditorSizeMode>(() => loadEditorSizeMode());
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [driveConflict, setDriveConflict] = useState<{
    localState: CodexState;
    localDictionaries: unknown[];
    remoteBackup: DriveBackupPayload;
    localMs: number;
    remoteMs: number;
    remoteModifiedMs: number;
    remoteIsNewer: boolean;
    announceUpToDate?: boolean;
  } | null>(null);
  const [notice, setNotice] = useState<{text: string; tone: 'info' | 'error'} | null>(null);
  const [projectModal, setProjectModal] = useState<ProjectModalState>({
    open: false,
    mode: 'create',
    target: null,
  });
  const [characterModal, setCharacterModal] = useState<CharacterModalState>({
    open: false,
    mode: 'create',
    target: null,
  });

  const driveConfigured = isDriveConfigured();
  const [driveSignedIn, setDriveSignedIn] = useState(false);
  const [driveNeedsResume, setDriveNeedsResume] = useState(() =>
    driveConfigured ? isDriveSessionRemembered() : false
  );
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveStatus, setDriveStatus] = useState(() => {
    if (!driveConfigured) return 'Local only (Drive not configured here)';
    if (isDriveSessionRemembered()) {
      const last = getLastDriveSyncTime();
      if (last) {
        const label = new Date(last).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
        return `Reconnecting to Drive (last sync ${label})...`;
      }
      return 'Reconnecting to Google Drive...';
    }
    return 'Not connected to Google Drive';
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const driveTimeoutRef = useRef<number | null>(null);
  const driveReadyRef = useRef(false);
  const skipNextDrivePushRef = useRef(false);

  const glassRootRef = useRef<HTMLDivElement>(null);
  const glassInstanceRef = useRef<LiquidGlass | null>(null);
  const sidebarMountedRef = useRef(false);
  const editorActionsRef = useRef<RichTextEditorActions | null>(null);
  const editorToolsBtnRef = useRef<HTMLButtonElement>(null);
  const editorToolsMenuRef = useRef<HTMLDivElement>(null);
  const pendingFindWordRef = useRef<{word: string; noteId: string | null} | null>(null);

  const [detectedContrast, setDetectedContrast] = useState<'light' | 'dark' | null>(null);

  const isDark = state.theme === 'dark';
  const wallpapers: WallpaperPreferences = useMemo(
    () => ({
      light: state.wallpapers?.light || DEFAULT_LIGHT_WALLPAPER,
      dark: state.wallpapers?.dark || DEFAULT_DARK_WALLPAPER,
      customLight: state.wallpapers?.customLight,
      customDark: state.wallpapers?.customDark,
      lightFrame: state.wallpapers?.lightFrame,
      darkFrame: state.wallpapers?.darkFrame,
      panelOpacity: state.wallpapers?.panelOpacity,
      autoContrastText: Boolean(state.wallpapers?.autoContrastText),
    }),
    [state.wallpapers]
  );
  const wallpaperUrl = isDark ? wallpapers.dark : wallpapers.light;
  const panelOpacityPct =
    wallpapers.panelOpacity ??
    (isDark ? DEFAULT_DARK_PANEL_OPACITY : DEFAULT_LIGHT_PANEL_OPACITY);

  const activeProject = useMemo(
    () => state.projects.find((p) => p.id === state.activeProjectId) ?? null,
    [state.projects, state.activeProjectId]
  );

  const activeCharacters = activeProject?.characters ?? EMPTY_CHARACTERS;
  const activeCustomCategories = activeProject?.customMetadataCategories ?? EMPTY_CUSTOM_CATEGORIES;
  const activeTimelines = activeProject?.timelines ?? EMPTY_TIMELINES;
  const activeCalendars = activeProject?.calendars ?? EMPTY_CALENDARS;
  const activeMindMaps = activeProject?.mindMaps ?? EMPTY_MIND_MAPS;
  const activeMaps = activeProject?.maps ?? EMPTY_MAPS;
  const activeMarkovLists = activeProject?.markovLists ?? EMPTY_MARKOV_LISTS;
  const activeSavedIdeas = activeProject?.savedIdeas ?? EMPTY_SAVED_IDEAS;
  const activeWorldEntries = activeProject?.worldEntries ?? EMPTY_WORLD_ENTRIES;
  const activeWorldCategories = activeProject?.worldCategories ?? EMPTY_WORLD_CATEGORIES;
  const activeWritingSessions = activeProject?.writingSessions ?? EMPTY_WRITING_SESSIONS;

  const activeTimeline = useMemo(
    () => activeTimelines.find((t) => t.id === activeTimelineId) ?? activeTimelines[0] ?? null,
    [activeTimelines, activeTimelineId]
  );

  const activeMindMap = useMemo(
    () => activeMindMaps.find((m) => m.id === activeMindMapId) ?? activeMindMaps[0] ?? null,
    [activeMindMaps, activeMindMapId]
  );

  const activeMap = useMemo(
    () => (activeMapId ? activeMaps.find((m) => m.id === activeMapId) ?? null : null),
    [activeMaps, activeMapId]
  );

  const filteredSidebarCharacters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? activeCharacters.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            (c.alias ?? '').toLowerCase().includes(q) ||
            c.role.toLowerCase().includes(q)
        )
      : activeCharacters;
    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }, [activeCharacters, searchQuery]);

  const filteredSidebarTimelines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeTimelines;
    return activeTimelines.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.description ?? '').toLowerCase().includes(q)
    );
  }, [activeTimelines, searchQuery]);

  const filteredSidebarMindMaps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeMindMaps;
    return activeMindMaps.filter((m) => m.name.toLowerCase().includes(q));
  }, [activeMindMaps, searchQuery]);

  const filteredSidebarMaps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeMaps;
    return activeMaps.filter(
      (m) => m.name.toLowerCase().includes(q) || (m.description ?? '').toLowerCase().includes(q)
    );
  }, [activeMaps, searchQuery]);

  const filteredSidebarWorldEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? activeWorldEntries.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.kind.toLowerCase().includes(q) ||
            (e.subtype ?? '').toLowerCase().includes(q) ||
            (e.summary ?? '').toLowerCase().includes(q)
        )
      : activeWorldEntries;
    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }, [activeWorldEntries, searchQuery]);

  const overallWritingStats = useMemo(() => {
    const totalSec = activeWritingSessions.reduce((acc, s) => acc + Math.max(0, s.durationSec), 0);
    const totalWords = activeWritingSessions.reduce((acc, s) => acc + s.wordsWritten, 0);
    const avgWpm =
      totalSec > 0 ? Math.max(0, Number(((totalWords / totalSec) * 60).toFixed(1))) : 0;
    const bestWpm = activeWritingSessions.reduce((best, s) => Math.max(best, s.wpm), 0);
    return {totalSec, totalWords, avgWpm, bestWpm, count: activeWritingSessions.length};
  }, [activeWritingSessions]);

  const syncWpmUi = () => {
    const t = wpmTrackerRef.current;
    if (!t) {
      setWpmSession(null);
      return;
    }
    const wordsWritten = t.currentWords - t.baselineWords;
    const wpm =
      t.activeMs >= WPM_MIN_ACTIVE_MS_FOR_DISPLAY
        ? Math.max(0, Number((wordsWritten / (t.activeMs / 60000)).toFixed(1)))
        : 0;
    const windowStart = Math.max(t.burstStartActiveMs, t.activeMs - WPM_CURRENT_WINDOW_MS);
    const windowActiveMs = t.activeMs - windowStart;
    const currentReady =
      t.status === 'typing' && windowActiveMs >= WPM_MIN_CURRENT_MS_FOR_DISPLAY;
    let currentWpm = 0;
    if (currentReady) {
      let sumChars = 0;
      for (const sample of t.recentSamples) {
        if (sample.activeMs >= windowStart) {
          sumChars += sample.charDelta;
        }
      }
      currentWpm = Math.max(0, Number(((sumChars / 5) / (windowActiveMs / 60000)).toFixed(1)));
    }
    setWpmSession({
      fileId: t.fileId,
      fileName: t.fileName,
      status: t.status,
      activeMs: t.activeMs,
      wordsWritten,
      wpm,
      currentWpm,
      currentReady,
      noteHint: t.noteHint,
    });
  };

  const wpmLiveSummary = useMemo(() => {
    if (!wpmSession) return null;
    return {
      fileName: wpmSession.fileName,
      elapsedSec: wpmSession.activeMs / 1000,
      wordsWritten: wpmSession.wordsWritten,
      wpm: wpmSession.wpm,
      currentWpm: wpmSession.currentWpm,
      currentReady: wpmSession.currentReady,
      paused: wpmSession.status === 'paused' || wpmSession.status === 'idle',
      status: wpmSession.status,
    };
  }, [wpmSession]);

  // Auto-pause WPM timer when the user stops typing for > WPM_IDLE_PAUSE_MS (without counting the idle tail)
  useEffect(() => {
    if (!wpmSession || wpmSession.status !== 'typing') return;
    const timer = window.setInterval(() => {
      const t = wpmTrackerRef.current;
      if (!t || t.status !== 'typing' || t.lastTypingAt === null) return;
      if (performance.now() - t.lastTypingAt >= WPM_IDLE_PAUSE_MS) {
        t.status = 'idle';
        t.lastTypingAt = null;
        t.recentSamples = [];
        t.burstStartActiveMs = t.activeMs;
        syncWpmUi();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [wpmSession?.status]);

  // Reset active WPM tracker when switching books so sessions never save to the wrong project
  useEffect(() => {
    if (wpmTrackerRef.current?.noteHintTimer) {
      window.clearTimeout(wpmTrackerRef.current.noteHintTimer);
    }
    wpmTrackerRef.current = null;
    setWpmSession(null);
  }, [activeProject?.id]);

  const existingCategories = useMemo(
    () => Array.from(new Set(state.projects.map((p) => p.category).filter(Boolean))),
    [state.projects]
  );

  // Sync Tailwind dark class with state.theme
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Persist editor sizing preference
  useEffect(() => {
    try {
      localStorage.setItem(EDITOR_SIZE_MODE_KEY, editorSizeMode);
    } catch {
      // ignore quota/privacy errors
    }
  }, [editorSizeMode]);

  // Mount one shared apple-liquid-glass-webgl instance across all top-level panels
  useEffect(() => {
    const rootEl = glassRootRef.current;
    if (!rootEl) return;

    const t = Math.max(0, Math.min(1, (panelOpacityPct - 20) / 75));
    const glass = new LiquidGlass(rootEl, {
      targets: '[data-lg-surface]',
      backdrop: wallpaperUrl,
      tint: isDark ? 0.28 + t * 0.64 : 0.16 + t * 0.72,
      tintTone: isDark ? 'dark' : 'light',
      frost: isDark ? 0.14 + t * 0.34 : 0.1 + t * 0.3,
      material: GLASS_MATERIAL,
      fallback: 'css',
    });
    glassInstanceRef.current = glass;

    return () => {
      glass.destroy();
      glassInstanceRef.current = null;
    };
  }, []);

  // Live-update glass surface optics, backdrop, and CSS panel backing when theme/opacity/wallpaper changes
  useEffect(() => {
    const t = Math.max(0, Math.min(1, (panelOpacityPct - 20) / 75));
    const glass = glassInstanceRef.current;
    if (glass) {
      glass.update({
        backdrop: wallpaperUrl,
        tint: isDark ? 0.28 + t * 0.64 : 0.16 + t * 0.72,
        tintTone: isDark ? 'dark' : 'light',
        frost: isDark ? 0.14 + t * 0.34 : 0.1 + t * 0.3,
      });
    }
    const root = document.documentElement;
    // Only add extra CSS backing when user raises opacity above default glass range for busy backgrounds
    const extraLight = wallpapers.panelOpacity !== undefined ? Math.max(0, (panelOpacityPct - 35) / 60) * 0.82 : 0;
    const extraDark = wallpapers.panelOpacity !== undefined ? Math.max(0, (panelOpacityPct - 35) / 60) * 0.86 : 0;
    root.style.setProperty('--panel-bg-light', extraLight > 0 ? `rgba(255, 255, 255, ${extraLight.toFixed(3)})` : 'transparent');
    root.style.setProperty('--panel-bg-dark', extraDark > 0 ? `rgba(15, 20, 34, ${extraDark.toFixed(3)})` : 'transparent');
    root.style.setProperty('--panel-bg-fallback-light', `rgba(255, 255, 255, ${(0.24 + t * 0.72).toFixed(3)})`);
    root.style.setProperty('--panel-bg-fallback-dark', `rgba(18, 24, 42, ${(0.26 + t * 0.7).toFixed(3)})`);
  }, [isDark, wallpaperUrl, panelOpacityPct, wallpapers.panelOpacity]);

  // Opt-in auto-contrast text mode: sample wallpaper brightness and flip text contrast when enabled
  useEffect(() => {
    const root = document.documentElement;
    if (!wallpapers.autoContrastText) {
      root.removeAttribute('data-auto-contrast');
      setDetectedContrast(null);
      return;
    }
    let cancelled = false;
    void measureImageLuminance(wallpaperUrl).then((lum) => {
      if (cancelled) return;
      if (lum === null) {
        const fallbackContrast: 'light' | 'dark' = isDark ? 'light' : 'dark';
        setDetectedContrast(fallbackContrast);
        root.setAttribute('data-auto-contrast', fallbackContrast);
        return;
      }
      const nextContrast: 'light' | 'dark' = lum > 0.52 ? 'dark' : 'light';
      setDetectedContrast(nextContrast);
      root.setAttribute('data-auto-contrast', nextContrast);
    });
    return () => {
      cancelled = true;
    };
  }, [wallpapers.autoContrastText, wallpaperUrl, isDark]);

  // Keep WebGL glass locked when switching between Dashboard / Notes / Characters
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      glassInstanceRef.current?.refresh();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeProject?.id, workspaceSection]);

  // Keep WebGL glass locked to the animated sidebar & expanding editor frame by frame
  useEffect(() => {
    if (!sidebarMountedRef.current) {
      sidebarMountedRef.current = true;
      return;
    }
    if (!activeProject) return;
    const durationMs = 460;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      glassInstanceRef.current?.refresh();
      if (now - start < durationMs) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [sidebarOpen, focusMode, Boolean(activeProject)]);

  // Persist to IndexedDB (large capacity for books & images) with a safe localStorage mirror
  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  const persistTimerRef = useRef<number | null>(null);
  const persistDirtyRef = useRef(false);
  const firstPersistRef = useRef(true);
  const idbHydratedRef = useRef(false);
  const skipNextLocalPersistRef = useRef(false);
  const [storageReady, setStorageReady] = useState(false);

  // Live auto-sync shared Series Bible items across linked books on any edit
  const prevProjectsRef = useRef<Project[]>(state.projects);
  const skipNextSeriesSyncRef = useRef(false);
  useEffect(() => {
    const prev = prevProjectsRef.current;
    const next = state.projects;
    if (prev === next) return;
    if (skipNextSeriesSyncRef.current) {
      skipNextSeriesSyncRef.current = false;
      prevProjectsRef.current = next;
      return;
    }
    const synced = syncSeriesChanges(prev, next);
    prevProjectsRef.current = synced;
    if (synced !== next) {
      skipNextSeriesSyncRef.current = true;
      setState((cur) => (cur.projects === next ? {...cur, projects: synced} : cur));
    }
  }, [state.projects]);

  // On startup, check IndexedDB safely without ever clobbering newer localStorage data
  useEffect(() => {
    let cancelled = false;
    const localHadData = hasStoredLocalState();
    const localLatestIso = getLatestProjectTimestamp(latestStateRef.current);
    const localLatestMs = localLatestIso ? Date.parse(localLatestIso) : -1;
    const idbMeta = readIdbMeta();

    const hydrate = async () => {
      const idbResult = await loadStateFromIndexedDB();
      if (cancelled) return;

      if (idbResult) {
        const idbSavedMs = Date.parse(idbResult.savedAt);
        const idbLatestIso = getLatestProjectTimestamp(idbResult.state);
        const idbLatestMs = idbLatestIso ? Date.parse(idbLatestIso) : -1;
        const idbAheadOfLocal =
          !localHadData ||
          (idbMeta !== null && !idbMeta.localMirrorOk) ||
          (Number.isFinite(idbLatestMs) && idbLatestMs > localLatestMs) ||
          (!localHadData && Number.isFinite(idbSavedMs));

        if (idbAheadOfLocal) {
          skipNextLocalPersistRef.current = true;
          skipNextDrivePushRef.current = true;
          setState(idbResult.state);
          setSaveLabel('Saved locally (IDB)');
        } else if (localHadData) {
          // Keep existing localStorage save backed up in IndexedDB immediately
          void saveStateToIndexedDB(latestStateRef.current, {localMirrorOk: true});
        }
      } else if (localHadData) {
        // First-time seamless mirror of existing localStorage library into IndexedDB
        void saveStateToIndexedDB(latestStateRef.current, {localMirrorOk: true});
      }

      idbHydratedRef.current = true;
      setStorageReady(true);
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (firstPersistRef.current) {
      firstPersistRef.current = false;
      return;
    }
    if (skipNextLocalPersistRef.current) {
      skipNextLocalPersistRef.current = false;
      return;
    }
    if (!idbHydratedRef.current) {
      return;
    }
    persistDirtyRef.current = true;
    if (persistTimerRef.current !== null) {
      window.clearTimeout(persistTimerRef.current);
    }
    persistTimerRef.current = window.setTimeout(() => {
      persistTimerRef.current = null;
      persistDirtyRef.current = false;
      const snapshot = latestStateRef.current;
      const payload = buildPersistPayload(snapshot);
      const localOk = persistLocalState(snapshot, payload);
      void saveStateToIndexedDB(snapshot, {localMirrorOk: localOk, prebuiltPayload: payload}).then((idbOk) => {
        if (!idbOk && !localOk) {
          setSaveLabel('Storage full');
          setNotice({
            text: 'Browser storage is full. Export a JSON backup or remove large images.',
            tone: 'error',
          });
        } else if (!driveSignedIn) {
          setSaveLabel(localOk ? 'Saved locally' : 'Saved locally (IDB)');
        }
      });
      maybeAutoBackup(snapshot, payload);
    }, 1400);
  }, [state, driveSignedIn]);

  useEffect(() => {
    const flushPersist = () => {
      if (persistTimerRef.current !== null) {
        window.clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
      }
      if (persistDirtyRef.current && idbHydratedRef.current) {
        persistDirtyRef.current = false;
        const snapshot = latestStateRef.current;
        const payload = buildPersistPayload(snapshot);
        const localOk = persistLocalState(snapshot, payload);
        void saveStateToIndexedDB(snapshot, {localMirrorOk: localOk, prebuiltPayload: payload});
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushPersist();
    };
    window.addEventListener('beforeunload', flushPersist);
    window.addEventListener('pagehide', flushPersist);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flushPersist);
      window.removeEventListener('pagehide', flushPersist);
      document.removeEventListener('visibilitychange', onVisibility);
      flushPersist();
    };
  }, []);

  // Reconcile local vs Google Drive before enabling auto-push so an older device never overwrites newer iPad/desktop edits
  const reconcileWithDrive = async (opts?: {
    announceUpToDate?: boolean;
    alwaysPromptIfRemoteExists?: boolean;
  }): Promise<void> => {
    driveReadyRef.current = false;
    const localSnapshot = latestStateRef.current;
    const localIso = getLatestProjectTimestamp(localSnapshot);
    const localMs = localIso ? Date.parse(localIso) || 0 : 0;
    const remoteBackup = await pullBackupFromDrive();

    if (!remoteBackup) {
      await pushStateToDrive(localSnapshot, loadDictionaryStore().dictionaries);
      driveReadyRef.current = true;
      const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
      setDriveStatus(`Synced · ${time}`);
      setSaveLabel('Saved to Drive');
      if (opts?.announceUpToDate) {
        setNotice({text: 'Uploaded library to Google Drive.', tone: 'info'});
      }
      return;
    }

    const remoteIso = getLatestProjectTimestamp(remoteBackup.state);
    const remoteMs = remoteIso ? Date.parse(remoteIso) || 0 : 0;
    const remoteModifiedMs = remoteBackup.modifiedTime
      ? Date.parse(remoteBackup.modifiedTime) || 0
      : 0;
    const lastSyncStr = getLastDriveSyncTime();
    const lastSyncMs = lastSyncStr ? Date.parse(lastSyncStr) || 0 : 0;

    const remoteIsNewer =
      remoteMs > localMs + 2000 ||
      (remoteModifiedMs > 0 && lastSyncMs > 0 && remoteModifiedMs > lastSyncMs + 5000 && localMs <= lastSyncMs + 5000);
    const localIsNewer = localMs > remoteMs + 2000 && !remoteIsNewer;

    const localDicts = loadDictionaryStore().dictionaries;
    const localIds = new Set(localSnapshot.projects.map((p) => p.id));
    const remoteIds = new Set(remoteBackup.state.projects.map((p) => p.id));
    const localOnlyBook = [...localIds].some((id) => !remoteIds.has(id));
    const remoteOnlyBook = [...remoteIds].some((id) => !localIds.has(id));
    const bothDiverged =
      (localOnlyBook && remoteOnlyBook) ||
      (remoteModifiedMs > 0 && lastSyncMs > 0 && remoteModifiedMs > lastSyncMs + 5000 && localMs > lastSyncMs + 5000);

    if (remoteIsNewer || bothDiverged || opts?.alwaysPromptIfRemoteExists) {
      setDriveStatus(
        bothDiverged
          ? 'Sync conflict · Review changes'
          : remoteIsNewer
            ? 'Newer save found in Drive'
            : 'Review Drive save'
      );
      setDriveConflict({
        localState: localSnapshot,
        localDictionaries: localDicts,
        remoteBackup,
        localMs,
        remoteMs,
        remoteModifiedMs,
        remoteIsNewer,
        announceUpToDate: opts?.announceUpToDate,
      });
      return;
    }

    if (localIsNewer) {
      driveReadyRef.current = true;
      try {
        await pushStateToDrive(latestStateRef.current, localDicts);
        recordDriveSyncTime();
        const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
        setDriveStatus(`Synced · ${time}`);
        setSaveLabel('Saved to Drive');
        if (opts?.announceUpToDate) {
          setNotice({text: 'Uploaded newer local changes to Google Drive.', tone: 'info'});
        }
      } catch (err) {
        console.error('[DriveSync] Failed to upload newer local changes during reconcile:', err);
        driveReadyRef.current = false;
        setDriveStatus('Drive sync failed');
        setNotice({
          text: err instanceof Error ? err.message : 'Failed to upload local changes to Google Drive.',
          tone: 'error',
        });
      }
      return;
    }

    // In sync
    driveReadyRef.current = true;
    recordDriveSyncTime();
    const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    setDriveStatus(`Synced · ${time}`);
    setSaveLabel('Saved to Drive');
    if (opts?.announceUpToDate) {
      setNotice({text: 'Already up to date with Google Drive.', tone: 'info'});
    }
  };

  // Restore remembered Google Drive connection silently on page reload AND check if another device saved newer edits
  useEffect(() => {
    if (!driveConfigured || !isDriveSessionRemembered()) return;
    let cancelled = false;

    const restore = async () => {
      setDriveBusy(true);
      const ok = await trySilentDriveReconnect();
      if (cancelled) return;
      if (ok) {
        setDriveSignedIn(true);
        setDriveNeedsResume(false);
        try {
          await reconcileWithDrive({announceUpToDate: false});
        } catch (err) {
          console.error('[DriveSync] Silent startup reconcile failed:', err);
          // Keep user connected even if offline check fails temporarily
          driveReadyRef.current = false;
          setDriveStatus('Connected to Drive (check failed)');
          setNotice({
            text:
              err instanceof Error
                ? err.message
                : 'Could not check Google Drive right now. Local edits remain safe.',
            tone: 'error',
          });
        }
      } else {
        setDriveSignedIn(false);
        setDriveNeedsResume(true);
        driveReadyRef.current = false;
        const last = getLastDriveSyncTime();
        if (last) {
          const time = new Date(last).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
          setDriveStatus(`Drive paused · Last sync ${time}`);
        } else {
          setDriveStatus('Drive paused · Click Resume to sync');
        }
      }
      setDriveBusy(false);
    };

    restore();
    return () => {
      cancelled = true;
    };
  }, [driveConfigured]);

  // Debounced sync to Drive only after initial Drive sync decision & IndexedDB check complete
  useEffect(() => {
    if (!driveSignedIn || !driveReadyRef.current || !storageReady) return;
    if (skipNextDrivePushRef.current) {
      skipNextDrivePushRef.current = false;
      return;
    }
    if (driveTimeoutRef.current !== null) {
      window.clearTimeout(driveTimeoutRef.current);
    }
    driveTimeoutRef.current = window.setTimeout(async () => {
      setSaveLabel('Syncing to Drive...');
      try {
        await pushStateToDrive(state, loadDictionaryStore().dictionaries);
        const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
        setDriveStatus(`Synced · ${time}`);
        setSaveLabel('Saved to Drive');
      } catch (err) {
        console.error('[DriveSync] Auto-push failed:', err);
        const message = err instanceof Error ? err.message : 'Drive sync failed.';
        setDriveStatus('Drive sync paused');
        setSaveLabel('Saved locally');
        setNotice({text: message, tone: 'error'});
        if (message.includes('session expired')) {
          driveReadyRef.current = false;
          setDriveSignedIn(false);
          setDriveNeedsResume(isDriveSessionRemembered());
        }
      }
    }, 4000);

    return () => {
      if (driveTimeoutRef.current !== null) {
        window.clearTimeout(driveTimeoutRef.current);
      }
    };
  }, [state, driveSignedIn, storageReady]);

  // Auto-dismiss transient notices
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Close the editor Tools dropdown on outside click, Escape, or window resize
  useEffect(() => {
    if (!editorToolsPos) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (editorToolsMenuRef.current?.contains(target)) return;
      if (editorToolsBtnRef.current?.contains(target)) return;
      setEditorToolsPos(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditorToolsPos(null);
    };
    const onResize = () => setEditorToolsPos(null);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [editorToolsPos]);

  const activeProjectNodes = activeProject?.nodes;
  const activeProjectFileId = activeProject?.activeFile ?? null;

  const activeFile = useMemo(
    () => (activeProjectNodes ? findFileById(activeProjectNodes, activeProjectFileId) : null),
    [activeProjectNodes, activeProjectFileId]
  );

  const visibleNodes = useMemo(
    () => (activeProjectNodes ? filterNodes(activeProjectNodes, searchQuery) : []),
    [activeProjectNodes, searchQuery]
  );

  const totals = useMemo(
    () => (activeProjectNodes ? countCodexTotals(activeProjectNodes) : {notes: 0, folders: 0}),
    [activeProjectNodes]
  );

  const totalBookWords = useMemo(
    () => (activeProjectNodes ? countProjectWords(activeProjectNodes) : 0),
    [activeProjectNodes]
  );

  const isFocusActive = focusMode && workspaceSection === 'notes' && Boolean(activeFile);

  const activeFileContent = activeFile?.content ?? '';
  const activeFileWords = useMemo(
    () => (activeFile ? countWordStats(activeFileContent).words : 0),
    [activeFile, activeFileContent]
  );

  // Persist sedentary break timer settings & reload-proof lock state separately from book saves
  useEffect(() => {
    saveBreakSettings(breakSettings);
  }, [breakSettings]);

  useEffect(() => {
    saveBreakRuntime(breakRuntime);
  }, [breakRuntime]);

  // Reset word-trigger baseline when switching books so opening a novel never fires immediately
  useEffect(() => {
    const pid = activeProject?.id ?? null;
    if (pid === breakWordProjectRef.current) return;
    breakWordProjectRef.current = pid;
    setBreakRuntime((prev) =>
      prev.wordsAtCycleStart === totalBookWords
        ? prev
        : {...prev, wordsAtCycleStart: totalBookWords}
    );
  }, [activeProject?.id, totalBookWords]);

  const handleChangeBreakSettings = useCallback(
    (next: BreakTimerSettings) => {
      const enablingWords = !breakSettings.useWordTrigger && next.useWordTrigger;
      const enablingTimer = !breakSettings.enabled && next.enabled;
      setBreakSettings(next);
      if (enablingWords || enablingTimer) {
        setBreakRuntime((prev) => ({
          ...prev,
          wordsAtCycleStart: totalBookWords,
          paused: false,
        }));
      }
    },
    [breakSettings.enabled, breakSettings.useWordTrigger, totalBookWords]
  );

  const triggerBreak = useCallback(
    (reason = 'Time to Move') => {
      const until = Date.now() + breakSettings.breakMinutes * 60 * 1000;
      setBreakRuntime((prev) => ({
        ...prev,
        lockedUntil: until,
        lockReason: reason,
        breakActive: true,
      }));
      if (breakSettings.soundEnabled) {
        playAlarmTone(breakSettings.alarmSound, breakSettings.alarmVolume);
      }
      if (breakSettings.spokenAlert) {
        speakBreakAlert(breakSettings.spokenMessage);
      }
      if (
        breakSettings.browserNotification &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification('Time to take a break!', {
            body: breakSettings.customMessage || 'Stand up, stretch, and rest your eyes.',
          });
        } catch {
          // ignore notification blocks
        }
      }
    },
    [breakSettings]
  );

  const handleFinishBreak = useCallback(() => {
    if (breakSettings.breakEndChime) {
      playAlarmTone('chime', breakSettings.alarmVolume);
    }
    const today = todayStamp();
    setBreakRuntime((prev) => ({
      ...prev,
      lockedUntil: null,
      lockReason: '',
      breakActive: false,
      elapsedSec: 0,
      wordsAtCycleStart: totalBookWords,
      snoozesUsed: 0,
      paused: !breakSettings.autoRestartAfterBreak,
      breaksToday: prev.breaksDate === today ? prev.breaksToday + 1 : 1,
      breaksTotal: (prev.breaksTotal ?? 0) + 1,
      breaksDate: today,
      warningPlayed: false,
    }));
  }, [
    breakSettings.breakEndChime,
    breakSettings.alarmVolume,
    breakSettings.autoRestartAfterBreak,
    totalBookWords,
  ]);

  const handleSnoozeBreak = useCallback(() => {
    const targetElapsed = Math.max(
      0,
      breakSettings.intervalMinutes * 60 - breakSettings.snoozeMinutes * 60
    );
    setBreakRuntime((prev) => ({
      ...prev,
      lockedUntil: null,
      lockReason: '',
      breakActive: false,
      snoozesUsed: prev.snoozesUsed + 1,
      elapsedSec: breakSettings.useTimeTrigger ? targetElapsed : 0,
      wordsAtCycleStart: totalBookWords,
      paused: false,
      warningPlayed: false,
    }));
  }, [
    breakSettings.intervalMinutes,
    breakSettings.snoozeMinutes,
    breakSettings.useTimeTrigger,
    totalBookWords,
  ]);

  // Passive user activity tracking (only active when idle pause is enabled)
  useEffect(() => {
    if (!breakSettings.enabled || !breakSettings.pauseWhenIdle) return;
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', bump, {passive: true});
    window.addEventListener('keydown', bump, {passive: true});
    window.addEventListener('input', bump, {passive: true});
    window.addEventListener('scroll', bump, {passive: true});
    return () => {
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
      window.removeEventListener('input', bump);
      window.removeEventListener('scroll', bump);
    };
  }, [breakSettings.enabled, breakSettings.pauseWhenIdle]);

  // 1-second break timer loop (zero cost when disabled or locked)
  const totalBookWordsRef = useRef(totalBookWords);
  totalBookWordsRef.current = totalBookWords;
  const readerTtsSpeakingRef = useRef(readerTtsSpeaking);
  readerTtsSpeakingRef.current = readerTtsSpeaking;
  useEffect(() => {
    if (!breakSettings.enabled || breakRuntime.paused || breakRuntime.lockedUntil) return;
    const intervalSec = Math.max(1, breakSettings.intervalMinutes) * 60;
    const warnLeadSec = Math.max(0, breakSettings.warningMinutes) * 60;
    const idleLimitMs = Math.max(1, breakSettings.idleMinutes) * 60 * 1000;
    const id = window.setInterval(() => {
      if (breakSettings.pauseWhenHidden && document.hidden) return;
      if (breakSettings.pauseDuringReadAloud && readerTtsSpeakingRef.current) return;
      if (breakSettings.pauseWhenIdle && Date.now() - lastActivityRef.current > idleLimitMs) {
        return;
      }
      setBreakRuntime((prev) => {
        if (prev.lockedUntil) return prev;
        const wordsDelta = Math.max(0, totalBookWordsRef.current - prev.wordsAtCycleStart);
        if (breakSettings.useWordTrigger && wordsDelta >= breakSettings.wordThreshold) {
          window.setTimeout(
            () => triggerBreak(`${breakSettings.wordThreshold} Words Reached`),
            0
          );
          return prev;
        }
        const nextElapsed = breakSettings.useTimeTrigger ? prev.elapsedSec + 1 : prev.elapsedSec;
        if (breakSettings.useTimeTrigger && nextElapsed >= intervalSec) {
          window.setTimeout(
            () => triggerBreak(`${breakSettings.intervalMinutes} Minutes Elapsed`),
            0
          );
          return {...prev, elapsedSec: nextElapsed, warningPlayed: false};
        }
        const nextRemaining = intervalSec - nextElapsed;
        const shouldWarnChime =
          breakSettings.useTimeTrigger &&
          breakSettings.warningChime &&
          warnLeadSec > 0 &&
          !prev.warningPlayed &&
          nextRemaining <= warnLeadSec &&
          nextRemaining > 0;
        if (shouldWarnChime) {
          window.setTimeout(
            () => playAlarmTone('pulse', Math.max(0.15, breakSettings.alarmVolume * 0.6)),
            0
          );
        }
        if (nextElapsed === prev.elapsedSec && !shouldWarnChime) return prev;
        return {
          ...prev,
          elapsedSec: nextElapsed,
          warningPlayed: shouldWarnChime ? true : prev.warningPlayed,
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    breakSettings.enabled,
    breakSettings.useTimeTrigger,
    breakSettings.intervalMinutes,
    breakSettings.useWordTrigger,
    breakSettings.wordThreshold,
    breakSettings.pauseWhenHidden,
    breakSettings.pauseDuringReadAloud,
    breakSettings.pauseWhenIdle,
    breakSettings.idleMinutes,
    breakSettings.warningMinutes,
    breakSettings.warningChime,
    breakSettings.alarmVolume,
    breakRuntime.paused,
    breakRuntime.lockedUntil,
    triggerBreak,
  ]);

  const breakRemainingSec = Math.max(0, breakSettings.intervalMinutes * 60 - breakRuntime.elapsedSec);
  const breakWordsDelta = Math.max(0, totalBookWords - breakRuntime.wordsAtCycleStart);
  const isBreakLocked =
    typeof breakRuntime.lockedUntil === 'number' && breakRuntime.lockedUntil > Date.now();
  const breakWarnLeadSec = Math.max(0, breakSettings.warningMinutes) * 60;
  const showBreakEdgeCue =
    breakSettings.enabled &&
    breakSettings.visualBorderCue &&
    breakWarnLeadSec > 0 &&
    !isBreakLocked &&
    !breakRuntime.paused &&
    breakSettings.useTimeTrigger &&
    breakRemainingSec <= breakWarnLeadSec;

  // Detect shared Reader-Only links (#read=...) automatically on load or hash change
  useEffect(() => {
    const checkHash = () => {
      if (!window.location.hash.startsWith('#read=')) return;
      void decodeReaderShareHash(window.location.hash).then((payload) => {
        if (payload) {
          setSharedReaderPayload(payload);
        } else {
          setNotice({
            text: 'Could not open that shared reader link — it may be incomplete or corrupted.',
            tone: 'error',
          });
        }
      });
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  // Flush a queued repeated-word Find & Replace once the target note editor is ready
  useEffect(() => {
    const pending = pendingFindWordRef.current;
    if (!pending || workspaceSection !== 'notes' || !activeFile) {
      return;
    }
    if (pending.noteId && activeFile.id !== pending.noteId) return;
    const word = pending.word;
    pendingFindWordRef.current = null;
    const timer = window.setTimeout(() => {
      editorActionsRef.current?.openSearchReplace(word);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [workspaceSection, activeFile?.id]);

  const handleEditorShortcut = (action: 'focus' | 'escape' | 'wpm-toggle' | 'wpm-stop') => {
    if (!activeProject) return;
    if (action === 'wpm-toggle') {
      if (wpmTrackerRef.current) handleTogglePauseWpm();
      else handleStartWpm();
      return;
    }
    if (action === 'wpm-stop') {
      if (wpmTrackerRef.current) handleStopWpm();
      return;
    }
    if (action === 'focus') {
      if (workspaceSection === 'notes' && activeFile) {
        setFocusMode((prev) => !prev);
      }
      return;
    }
    if (
      action === 'escape' &&
      focusMode &&
      !quickSwitcherOpen &&
      !compileModalOpen &&
      !readerModeOpen &&
      !shortcutsOpen &&
      !breakTimerOpen &&
      !linkNoteModalOpen &&
      !wallpaperModalOpen &&
      !customMetaOpen &&
      !newTimelineModalOpen &&
      !projectModal.open &&
      !characterModal.open &&
      !pendingConfirm
    ) {
      setFocusMode(false);
    }
  };

  // Global keyboard shortcuts: Cmd/Ctrl+K quick switcher, Cmd/Ctrl+Shift+F focus mode, Alt+Shift+W/S WPM tracker, Shift+? shortcuts, Escape exits focus mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!activeProject) return;
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      if (!mod && e.altKey && e.shiftKey && (e.code === 'KeyW' || key === 'w')) {
        e.preventDefault();
        if (wpmTrackerRef.current) handleTogglePauseWpm();
        else handleStartWpm();
        return;
      }
      if (!mod && e.altKey && e.shiftKey && (e.code === 'KeyB' || key === 'b')) {
        e.preventDefault();
        setBreakTimerOpen((prev) => !prev);
        return;
      }
      if (!mod && e.altKey && e.shiftKey && (e.code === 'KeyS' || key === 's')) {
        if (wpmTrackerRef.current) {
          e.preventDefault();
          handleStopWpm();
        }
        return;
      }
      // Quick workspace jump shortcuts (Alt+1..8, Alt+D dictionaries, Alt+R reader mode)
      if (!mod && e.altKey && !e.shiftKey) {
        const jumpMap: Record<string, WorkspaceSection> = {
          Digit1: 'notes',
          Digit2: 'characters',
          Digit3: 'timelines',
          Digit4: 'mindmaps',
          Digit5: 'maps',
          Digit6: 'generators',
          Digit7: 'codex',
          Digit8: 'stats',
        };
        const nextSection = jumpMap[e.code];
        if (nextSection) {
          e.preventDefault();
          if (nextSection === 'codex') setCodexInitialTab('codex');
          setWorkspaceSection(nextSection);
          setSearchQuery('');
          return;
        }
        if (e.code === 'KeyD' || key === 'd') {
          e.preventDefault();
          setCodexInitialTab('dictionaries');
          setWorkspaceSection('codex');
          setSearchQuery('');
          return;
        }
        if (e.code === 'KeyR' || key === 'r') {
          if (activeFile || allBookNotes.length > 0) {
            e.preventDefault();
            setReaderModeOpen((prev) => !prev);
          }
          return;
        }
        if (e.code === 'KeyL' || key === 'l') {
          if (activeProject) {
            e.preventDefault();
            const sel = editorActionsRef.current?.captureNoteLinkSelection?.() ?? '';
            if (sel) setInlineLookupSeed(sel);
            setInlineLookupOpen((prev) => !prev);
          }
          return;
        }
      }
      if (mod && !e.shiftKey && (e.code === 'KeyK' || key === 'k')) {
        e.preventDefault();
        setQuickSwitcherOpen((prev) => !prev);
        return;
      }
      if (mod && e.shiftKey && (e.code === 'KeyF' || key === 'f')) {
        if (workspaceSection === 'notes' && activeFile) {
          e.preventDefault();
          setFocusMode((prev) => !prev);
        }
        return;
      }
      if (mod && e.shiftKey && (e.code === 'KeyH' || key === 'h')) {
        e.preventDefault();
        setSearchReplaceOpen((prev) => !prev);
        return;
      }
      if (mod && e.shiftKey && (e.code === 'KeyJ' || key === 'j')) {
        e.preventDefault();
        setScratchpadOpen((prev) => !prev);
        return;
      }
      const target = e.target as HTMLElement | null;
      const typingInField =
        Boolean(target) &&
        (target!.tagName === 'INPUT' ||
          target!.tagName === 'TEXTAREA' ||
          target!.tagName === 'SELECT' ||
          target!.isContentEditable);
      if (!mod && e.key === '?' && !typingInField) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }
      if (
        e.key === 'Escape' &&
        focusMode &&
        !quickSwitcherOpen &&
        !compileModalOpen &&
        !readerModeOpen &&
        !shortcutsOpen &&
        !breakTimerOpen &&
        !linkNoteModalOpen &&
        !wallpaperModalOpen &&
        !customMetaOpen &&
        !newTimelineModalOpen &&
        !projectModal.open &&
        !characterModal.open &&
        !pendingConfirm
      ) {
        setFocusMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeProject,
    workspaceSection,
    activeFile,
    focusMode,
    quickSwitcherOpen,
    compileModalOpen,
    readerModeOpen,
    shortcutsOpen,
    breakTimerOpen,
    linkNoteModalOpen,
    wallpaperModalOpen,
    customMetaOpen,
    newTimelineModalOpen,
    projectModal.open,
    characterModal.open,
    pendingConfirm,
  ]);

  const selectedCharacter = useMemo(
    () => activeCharacters.find((c) => c.id === selectedCharacterId) ?? null,
    [activeCharacters, selectedCharacterId]
  );

  const updateActiveProject = (updater: (project: Project) => Project) => {
    setState((prev) => {
      if (!prev.activeProjectId) return prev;
      const projects = prev.projects.map((p) =>
        p.id === prev.activeProjectId ? updater(p) : p
      );
      const updated = projects.find((p) => p.id === prev.activeProjectId) ?? null;
      return {
        ...prev,
        projects,
        activeFile: updated?.activeFile ?? null,
        nodes: updated?.nodes ?? [],
      };
    });
  };

  // --- Project / Bookshelf actions ---
  const handleOpenProject = (id: string) => {
    setSearchQuery('');
    setSidebarOpen(true);
    setWorkspaceSection('notes');
    setSelectedCharacterId(null);
    setHighlightedEventId(null);
    setCommentsOpen(false);
    setSnapshotsOpen(false);
    setFocusMode(false);
    setFocusWorldEntryId(null);
    setActiveCommentId(null);
    setPendingCommentQuote(null);
    const targetProj = state.projects.find((p) => p.id === id);
    setActiveTimelineId(targetProj?.timelines?.[0]?.id ?? null);
    setActiveMindMapId(targetProj?.mindMaps?.[0]?.id ?? null);
    setActiveMapId(null);
    setState((prev) => {
      const target = prev.projects.find((p) => p.id === id);
      if (!target) return prev;
      const fallbackActive = findFileById(target.nodes, target.activeFile)
        ? target.activeFile
        : findFirstFileId(target.nodes);
      return {
        ...prev,
        activeProjectId: id,
        activeFile: fallbackActive,
        nodes: target.nodes,
        projects: prev.projects.map((p) =>
          p.id === id ? {...p, activeFile: fallbackActive} : p
        ),
      };
    });
  };

  const handleBackToDashboard = () => {
    setSearchQuery('');
    setSelectedCharacterId(null);
    setHighlightedEventId(null);
    setActiveTimelineId(null);
    setActiveMindMapId(null);
    setActiveMapId(null);
    setCommentsOpen(false);
    setSnapshotsOpen(false);
    setFocusMode(false);
    setFocusWorldEntryId(null);
    setQuickSwitcherOpen(false);
    setCompileModalOpen(false);
    setActiveCommentId(null);
    setPendingCommentQuote(null);
    setState((prev) => ({
      ...prev,
      activeProjectId: null,
    }));
  };

  const handleSaveProjectModal = (draft: ProjectDraft) => {
    const now = new Date().toISOString();
    if (projectModal.mode === 'edit' && projectModal.target) {
      const editId = projectModal.target.id;
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === editId
            ? {
                ...p,
                title: draft.title,
                subtitle: draft.subtitle,
                category: draft.category,
                status: draft.status,
                coverUrl: draft.coverUrl,
                coverFrame: draft.coverFrame,
                accentColor: draft.accentColor,
                pinned: draft.pinned,
                updatedAt: now,
              }
            : p
        ),
      }));
      setNotice({text: 'Book details updated.', tone: 'info'});
    } else {
      const starter = createStarterProjectNodes(draft.title);
      const newProject: Project = {
        id: generateId('project'),
        title: draft.title,
        subtitle: draft.subtitle,
        category: draft.category,
        status: draft.status,
        coverUrl: draft.coverUrl,
        coverFrame: draft.coverFrame,
        accentColor: draft.accentColor,
        pinned: draft.pinned,
        activeFile: starter.activeFile,
        nodes: starter.nodes,
        characters: [],
        customMetadataCategories: [],
        timelines: [createDefaultTimeline('Main Story')],
        mindMaps: [createDefaultMindMap('Story Web')],
        maps: [createStarterMap('World Map')],
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        projects: [newProject, ...prev.projects],
      }));
      setNotice({text: `Created "${draft.title}".`, tone: 'info'});
    }
    setProjectModal({open: false, mode: 'create', target: null});
  };

  const handleApplyUnifiedTemplate = (tpl: UnifiedTemplate) => {
    const now = new Date().toISOString();
    if (tpl.scope === 'book' && tpl.book) {
      const b = tpl.book;
      const nodes = b.starterFolders.map((folder) => ({
        id: generateId('folder'),
        name: folder.name,
        type: 'folder' as const,
        isOpen: true,
        children: folder.notes.map((n) => ({
          id: generateId('file'),
          name: n.name,
          type: 'file' as const,
          content: n.content,
          updatedAt: now,
        })),
      }));
      const firstFileId = nodes[0]?.children?.[0]?.id ?? null;
      const newProject: Project = {
        id: generateId('project'),
        title: tpl.name,
        subtitle: b.subtitle,
        category: b.category,
        status: b.status,
        accentColor: b.accentColor,
        activeFile: firstFileId,
        nodes,
        characters: [],
        customMetadataCategories: [],
        timelines: [createDefaultTimeline('Main Story')],
        mindMaps: [createDefaultMindMap('Story Web')],
        maps: [createStarterMap('World Map')],
        wordGoal: b.wordGoal,
        dailyWordGoal: b.dailyWordGoal,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        activeProjectId: newProject.id,
        activeFile: newProject.activeFile,
        nodes: newProject.nodes,
        projects: [newProject, ...prev.projects],
      }));
      setNotice({text: `Created book from "${tpl.name}".`, tone: 'info'});
      return;
    }

    if (tpl.scope === 'character' && tpl.character && activeProject) {
      const c = tpl.character;
      const newChar: CharacterProfile = {
        id: generateId('char'),
        name: `New ${c.role}`,
        role: c.role,
        species: c.species,
        occupation: c.occupation,
        alignment: c.alignment,
        appearance: c.appearance,
        personality: c.personality,
        goals: c.goals,
        backstory: c.backstory,
        abilities: c.abilities,
        voiceNotes: c.voiceNotes,
        accentColor: c.accentColor,
        pinned: false,
        links: [],
        createdAt: now,
        updatedAt: now,
      };
      updateActiveProject((p) => ({
        ...p,
        characters: [newChar, ...(p.characters ?? [])],
        updatedAt: now,
      }));
      setWorkspaceSection('characters');
      setSelectedCharacterId(newChar.id);
      setCharacterModal({open: true, mode: 'edit', target: newChar});
      setNotice({text: `Created character from "${tpl.name}".`, tone: 'info'});
      return;
    }

    if (tpl.scope === 'world' && tpl.world && activeProject) {
      const w = tpl.world;
      const entryId = generateId('we');
      const newEntry = {
        id: entryId,
        kind: w.kind,
        name: `New ${tpl.name}`,
        subtype: w.subtype,
        rarity: w.rarity ?? 'Common',
        origin: w.origin,
        summary: w.summary,
        properties: w.properties,
        costOrDrawback: w.costOrDrawback,
        notes: w.notes,
        tags: [...w.tags],
        color: w.color,
        pinned: false,
        createdAt: now,
        updatedAt: now,
      };
      updateActiveProject((p) => ({
        ...p,
        worldEntries: [newEntry, ...(p.worldEntries ?? [])],
        updatedAt: now,
      }));
      setWorkspaceSection('codex');
      setCodexInitialTab('codex');
      setFocusWorldEntryId(entryId);
      setNotice({text: `Created entry from "${tpl.name}".`, tone: 'info'});
    }
  };

  const handleDuplicateProject = (project: Project) => {
    const now = new Date().toISOString();
    const duplicate: Project = {
      ...project,
      id: generateId('project'),
      title: `${project.title} (Copy)`,
      pinned: false,
      nodes: structuredClone(project.nodes),
      characters: structuredClone(project.characters ?? []),
      customMetadataCategories: structuredClone(project.customMetadataCategories ?? []),
      timelines: structuredClone(project.timelines ?? []),
      ...(project.calendars ? {calendars: structuredClone(project.calendars)} : {}),
      mindMaps: structuredClone(project.mindMaps ?? []),
      maps: structuredClone(project.maps ?? []),
      markovLists: structuredClone(project.markovLists ?? []),
      savedIdeas: structuredClone(project.savedIdeas ?? []),
      worldEntries: structuredClone(project.worldEntries ?? []),
      ...(project.worldCategories
        ? {worldCategories: structuredClone(project.worldCategories)}
        : {}),
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({
      ...prev,
      projects: [duplicate, ...prev.projects],
    }));
    setNotice({text: `Duplicated "${project.title}".`, tone: 'info'});
  };

  const handleTogglePinProject = (id: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === id ? {...p, pinned: !p.pinned} : p)),
    }));
  };

  const handleRequestDeleteProject = (project: Project) => {
    const counts = countCodexTotals(project.nodes);
    setPendingConfirm({
      title: `Delete "${project.title}"?`,
      description: `This removes the entire book and its ${counts.notes} ${counts.notes === 1 ? 'note' : 'notes'} from Author Hub 2.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        setState((prev) => {
          const remaining = prev.projects.filter((p) => p.id !== project.id);
          const stillActive = prev.activeProjectId !== project.id ? prev.activeProjectId : null;
          return {
            ...prev,
            projects: remaining,
            activeProjectId: stillActive,
          };
        });
        setPendingConfirm(null);
        setNotice({text: `Deleted "${project.title}".`, tone: 'info'});
      },
    });
  };

  // --- Character Directory actions ---
  const handleSaveCharacterModal = (draft: CharacterDraft) => {
    const now = new Date().toISOString();
    if (characterModal.mode === 'edit' && characterModal.target) {
      const targetId = characterModal.target.id;
      updateActiveProject((proj) => ({
        ...proj,
        updatedAt: now,
        characters: (proj.characters ?? []).map((c) =>
          c.id === targetId
            ? {
                ...c,
                ...draft,
                updatedAt: now,
              }
            : c
        ),
      }));
      setNotice({text: `Updated "${draft.name}".`, tone: 'info'});
    } else {
      const newChar: CharacterProfile = {
        id: generateId('char'),
        ...draft,
        createdAt: now,
        updatedAt: now,
      };
      updateActiveProject((proj) => ({
        ...proj,
        updatedAt: now,
        characters: [newChar, ...(proj.characters ?? [])],
      }));
      setSelectedCharacterId(newChar.id);
      setWorkspaceSection('characters');
      setNotice({text: `Added "${draft.name}".`, tone: 'info'});
    }
    setCharacterModal({open: false, mode: 'create', target: null});
  };

  const handleDuplicateCharacter = (character: CharacterProfile) => {
    const now = new Date().toISOString();
    const copy: CharacterProfile = {
      ...character,
      id: generateId('char'),
      name: `${character.name} (Copy)`,
      pinned: false,
      links: structuredClone(character.links ?? []),
      customFields: structuredClone(character.customFields ?? {}),
      customTags: structuredClone(character.customTags ?? {}),
      createdAt: now,
      updatedAt: now,
    };
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      characters: [copy, ...(proj.characters ?? [])],
    }));
    setNotice({text: `Duplicated "${character.name}".`, tone: 'info'});
  };

  const handleTogglePinCharacter = (id: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      characters: (proj.characters ?? []).map((c) =>
        c.id === id ? {...c, pinned: !c.pinned} : c
      ),
    }));
  };

  const handleRequestDeleteCharacter = (character: CharacterProfile) => {
    setPendingConfirm({
      title: `Delete "${character.name}"?`,
      description: 'This character profile and any links pointing to it will be removed from this book.',
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        const now = new Date().toISOString();
        updateActiveProject((proj) => ({
          ...proj,
          updatedAt: now,
          characters: (proj.characters ?? [])
            .filter((c) => c.id !== character.id)
            .map((c) => ({
              ...c,
              links: (c.links ?? []).filter(
                (l) => !(l.targetType === 'character' && l.targetId === character.id)
              ),
            })),
          timelines: (proj.timelines ?? []).map((tl) => ({
            ...tl,
            events: tl.events.map((ev) => ({
              ...ev,
              characterIds: ev.characterIds.filter((cid) => cid !== character.id),
            })),
          })),
        }));
        if (selectedCharacterId === character.id) {
          setSelectedCharacterId(null);
        }
        setPendingConfirm(null);
        setNotice({text: `Deleted "${character.name}".`, tone: 'info'});
      },
    });
  };

  // --- Custom metadata & Timeline actions ---
  const handleChangeCustomCategories = (next: CustomMetadataCategory[]) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      customMetadataCategories: next,
    }));
  };

  const handleChangeTimelines = (next: Timeline[]) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => {
      const prevTimelines = proj.timelines ?? [];
      const prevEvByKey = new Map<string, TimelineEvent>();
      for (const tl of prevTimelines) {
        for (const ev of tl.events) {
          prevEvByKey.set(`${tl.id}:${ev.id}`, ev);
        }
      }
      // Collect updates for linked map events whose source timeline event changed
      const mapEventPatches = new Map<
        string,
        {title?: string; year?: number; color?: string; notes?: string}
      >();
      for (const tl of next) {
        for (const ev of tl.events) {
          if (!ev.linkedMapId || !ev.linkedMapEventId) continue;
          const prevEv = prevEvByKey.get(`${tl.id}:${ev.id}`);
          if (!prevEv) continue;
          const patch: {title?: string; year?: number; color?: string; notes?: string} = {};
          if (ev.title !== prevEv.title) patch.title = ev.title;
          if (ev.color !== prevEv.color) patch.color = ev.color;
          if (ev.dateLabel !== prevEv.dateLabel) {
            const parsed = parseYearFromDateLabel(ev.dateLabel);
            if (parsed !== null) patch.year = parsed;
          }
          if ((ev.summary ?? '') !== (prevEv.summary ?? '')) patch.notes = ev.summary ?? '';
          if (Object.keys(patch).length > 0) {
            mapEventPatches.set(`${ev.linkedMapId}:${ev.linkedMapEventId}`, patch);
          }
        }
      }

      const nextMaps =
        mapEventPatches.size > 0 && (proj.maps ?? []).length > 0
          ? (proj.maps ?? []).map((mp) => {
              let touched = false;
              const events = (mp.events ?? []).map((me) => {
                const patch = mapEventPatches.get(`${mp.id}:${me.id}`);
                if (!patch) return me;
                touched = true;
                return {...me, ...patch};
              });
              return touched ? {...mp, events, updatedAt: now} : mp;
            })
          : proj.maps;

      return {
        ...proj,
        updatedAt: now,
        timelines: next,
        maps: nextMaps,
      };
    });
  };

  const handleSaveNewTimeline = (name: string, description: string) => {
    const created = createDefaultTimeline(name);
    created.description = description;
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      timelines: [...(proj.timelines ?? []), created],
    }));
    setActiveTimelineId(created.id);
    setWorkspaceSection('timelines');
    setNewTimelineModalOpen(false);
    setNotice({text: `Created timeline "${name}".`, tone: 'info'});
  };

  const handleDuplicateTimeline = (timeline: Timeline) => {
    const now = new Date().toISOString();
    const copy: Timeline = {
      ...structuredClone(timeline),
      id: generateId('tl'),
      name: `${timeline.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      timelines: [...(proj.timelines ?? []), copy],
    }));
    setActiveTimelineId(copy.id);
    setNotice({text: `Duplicated "${timeline.name}".`, tone: 'info'});
  };

  const handleRequestDeleteTimeline = (timeline: Timeline) => {
    setPendingConfirm({
      title: `Delete "${timeline.name}"?`,
      description: `This removes the timeline and all ${timeline.events.length} ${timeline.events.length === 1 ? 'event' : 'events'} inside it from this book.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        const now = new Date().toISOString();
        const remaining = activeTimelines.filter((t) => t.id !== timeline.id);
        updateActiveProject((proj) => ({
          ...proj,
          updatedAt: now,
          timelines: (proj.timelines ?? []).filter((t) => t.id !== timeline.id),
        }));
        setActiveTimelineId(remaining[0]?.id ?? null);
        setPendingConfirm(null);
        setNotice({text: `Deleted "${timeline.name}".`, tone: 'info'});
      },
    });
  };

  const handleOpenTimelineEvent = (timelineId: string, eventId: string) => {
    setActiveTimelineId(timelineId);
    setHighlightedEventId(eventId);
    setWorkspaceSection('timelines');
  };

  const handleOpenCharacterFromTimeline = (characterId: string) => {
    setSelectedCharacterId(characterId);
    setWorkspaceSection('characters');
  };

  // --- Mind Map actions ---
  const handleChangeMindMaps = (next: MindMap[]) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({...proj, updatedAt: now, mindMaps: next}));
  };

  const handleCreateMindMap = (name: string) => {
    const created = createDefaultMindMap(name);
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      mindMaps: [...(proj.mindMaps ?? []), created],
    }));
    setActiveMindMapId(created.id);
    setWorkspaceSection('mindmaps');
    setNotice({text: `Created mind map "${name}".`, tone: 'info'});
  };

  const handleRequestDeleteMindMap = (map: MindMap) => {
    setPendingConfirm({
      title: `Delete "${map.name}"?`,
      description: 'This removes the mind map and all its nodes and connections.',
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        const remaining = activeMindMaps.filter((m) => m.id !== map.id);
        updateActiveProject((proj) => ({
          ...proj,
          updatedAt: new Date().toISOString(),
          mindMaps: (proj.mindMaps ?? []).filter((m) => m.id !== map.id),
        }));
        setActiveMindMapId(remaining[0]?.id ?? null);
        setPendingConfirm(null);
        setNotice({text: `Deleted "${map.name}".`, tone: 'info'});
      },
    });
  };

  const handleOpenMapEvent = (mapId: string, eventId: string) => {
    setActiveMapId(mapId);
    setFocusedMapEventId(eventId);
    setWorkspaceSection('maps');
    closeSidebarOnMobile();
  };

  // --- Interactive Map Library actions ---
  const handleChangeMaps = (next: StoryMap[]) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => {
      const prevMaps = proj.maps ?? [];
      const prevEvByKey = new Map<string, import('./types.ts').MapEvent>();
      for (const mp of prevMaps) {
        for (const ev of mp.events ?? []) {
          prevEvByKey.set(`${mp.id}:${ev.id}`, ev);
        }
      }

      const tlEventPatches = new Map<
        string,
        {
          title?: string;
          dateLabel?: string;
          color?: string;
          summary?: string;
          linkedMapId?: string;
          linkedMapEventId?: string;
        }
      >();
      for (const mp of next) {
        for (const ev of mp.events ?? []) {
          if (!ev.linkedTimelineId || !ev.linkedTimelineEventId) continue;
          const prevEv = prevEvByKey.get(`${mp.id}:${ev.id}`);
          const tlKey = `${ev.linkedTimelineId}:${ev.linkedTimelineEventId}`;
          if (!prevEv) {
            // Newly placed map event linked from a timeline: ensure reverse pointer exists
            tlEventPatches.set(tlKey, {
              linkedMapId: mp.id,
              linkedMapEventId: ev.id,
            });
            continue;
          }
          const patch: {
            title?: string;
            dateLabel?: string;
            color?: string;
            summary?: string;
            linkedMapId?: string;
            linkedMapEventId?: string;
          } = {};
          if (ev.title !== prevEv.title) patch.title = ev.title;
          if (ev.color !== prevEv.color) patch.color = ev.color;
          if (ev.year !== prevEv.year || (ev.yearOffset ?? 0) !== (prevEv.yearOffset ?? 0)) {
            patch.dateLabel = formatMapEventDateLabel(ev, mp);
          }
          if ((ev.notes ?? '') !== (prevEv.notes ?? '')) patch.summary = ev.notes ?? '';
          if (
            ev.linkedTimelineId !== prevEv.linkedTimelineId ||
            ev.linkedTimelineEventId !== prevEv.linkedTimelineEventId
          ) {
            patch.linkedMapId = mp.id;
            patch.linkedMapEventId = ev.id;
          }
          if (Object.keys(patch).length > 0) {
            tlEventPatches.set(tlKey, patch);
          }
        }
      }

      const nextTimelines =
        tlEventPatches.size > 0 && (proj.timelines ?? []).length > 0
          ? (proj.timelines ?? []).map((tl) => {
              let touched = false;
              const events = tl.events.map((te) => {
                const patch = tlEventPatches.get(`${tl.id}:${te.id}`);
                if (!patch) return te;
                touched = true;
                return {...te, ...patch, updatedAt: now};
              });
              return touched ? {...tl, events, updatedAt: now} : tl;
            })
          : proj.timelines;

      return {...proj, updatedAt: now, maps: next, timelines: nextTimelines};
    });
  };

  const handleRequestDeleteMap = (map: StoryMap) => {
    setPendingConfirm({
      title: `Delete "${map.name}"?`,
      description: 'This removes this map along with all pins, character tokens, and journey paths.',
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        updateActiveProject((proj) => ({
          ...proj,
          updatedAt: new Date().toISOString(),
          maps: (proj.maps ?? []).filter((m) => m.id !== map.id),
        }));
        if (activeMapId === map.id) setActiveMapId(null);
        setPendingConfirm(null);
        setNotice({text: `Deleted "${map.name}".`, tone: 'info'});
      },
    });
  };

  const handleChangeCalendars = (next: WorldCalendar[]) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      calendars: next,
    }));
  };

  const handleLogTimelineEventFromCalendar = (payload: {
    timelineId?: string;
    title: string;
    summary: string;
    color: string;
    calendarDate: CalendarDateRef;
    dateLabel: string;
  }) => {
    const now = new Date().toISOString();
    const targetTimeline =
      (payload.timelineId ? activeTimelines.find((t) => t.id === payload.timelineId) : undefined) ??
      activeTimeline ??
      activeTimelines[0] ??
      createDefaultTimeline('Main Story');
    const newEvent: TimelineEvent = {
      id: generateId('ev'),
      title: payload.title,
      dateLabel: payload.dateLabel,
      calendarDate: payload.calendarDate,
      summary: payload.summary,
      notes: '',
      color: payload.color,
      characterIds: [],
      periodId: targetTimeline.periods[0]?.id ?? 'default',
      labels: [],
      connectedEventIds: [],
      createdAt: now,
      updatedAt: now,
    };
    updateActiveProject((proj) => {
      const existing = proj.timelines ?? [];
      const nextTimelines =
        existing.length === 0
          ? [{...targetTimeline, events: [newEvent], updatedAt: now}]
          : existing.map((tl) =>
              tl.id === targetTimeline.id
                ? {...tl, events: [...tl.events, newEvent], updatedAt: now}
                : tl
            );
      return {...proj, updatedAt: now, timelines: nextTimelines};
    });
    setNotice({
      text: `Logged "${payload.title}" on ${payload.dateLabel} in "${targetTimeline.name}".`,
      tone: 'info',
    });
  };

  const handleAddEventFromMap = (draft: {
    title: string;
    dateLabel?: string;
    calendarDate?: CalendarDateRef;
    summary?: string;
    color: string;
    characterIds: string[];
    sourceMapId?: string;
    sourceMapEventId?: string;
  }) => {
    const now = new Date().toISOString();
    const targetTimeline = activeTimeline ?? activeTimelines[0] ?? createDefaultTimeline('Main Story');
    const newEvent: TimelineEvent = {
      id: generateId('ev'),
      title: draft.title,
      dateLabel: draft.dateLabel ?? '',
      ...(draft.calendarDate ? {calendarDate: draft.calendarDate} : {}),
      summary: draft.summary ?? '',
      notes: '',
      color: draft.color,
      characterIds: draft.characterIds,
      periodId: targetTimeline.periods[0]?.id ?? 'default',
      labels: [],
      connectedEventIds: [],
      ...(draft.sourceMapId ? {linkedMapId: draft.sourceMapId} : {}),
      ...(draft.sourceMapEventId ? {linkedMapEventId: draft.sourceMapEventId} : {}),
      createdAt: now,
      updatedAt: now,
    };
    updateActiveProject((proj) => {
      const existing = proj.timelines ?? [];
      const nextTimelines =
        existing.length === 0
          ? [{...targetTimeline, events: [newEvent], updatedAt: now}]
          : existing.map((tl) =>
              tl.id === targetTimeline.id
                ? {...tl, events: [...tl.events, newEvent], updatedAt: now}
                : tl
            );
      const nextMaps =
        draft.sourceMapId && draft.sourceMapEventId
          ? (proj.maps ?? []).map((mp) =>
              mp.id === draft.sourceMapId
                ? {
                    ...mp,
                    updatedAt: now,
                    events: (mp.events ?? []).map((me) =>
                      me.id === draft.sourceMapEventId
                        ? {
                            ...me,
                            linkedTimelineId: targetTimeline.id,
                            linkedTimelineEventId: newEvent.id,
                          }
                        : me
                    ),
                  }
                : mp
            )
          : proj.maps;
      return {
        ...proj,
        updatedAt: now,
        timelines: nextTimelines,
        maps: nextMaps,
      };
    });
    setNotice({
      text: draft.sourceMapEventId
        ? `Linked "${draft.title}" to timeline "${targetTimeline.name}".`
        : `Added "${draft.title}" to timeline "${targetTimeline.name}".`,
      tone: 'info',
    });
  };

  // --- Generators & World Codex actions ---
  const handleChangeMarkovLists = (next: MarkovList[]) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({...proj, updatedAt: now, markovLists: next}));
  };

  const handleChangeSavedIdeas = (next: string[]) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({...proj, updatedAt: now, savedIdeas: next}));
  };

  const handleChangeWorldEntries = (next: WorldEntry[]) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({...proj, updatedAt: now, worldEntries: next}));
  };

  const handleChangeWorldCategories = (next: WorldEntryCategory[]) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      ...(next.length > 0 ? {worldCategories: next} : {worldCategories: undefined}),
    }));
  };

  const setWpmHint = (hint: string | null) => {
    const t = wpmTrackerRef.current;
    if (!t) return;
    if (t.noteHintTimer) {
      window.clearTimeout(t.noteHintTimer);
      t.noteHintTimer = null;
    }
    t.noteHint = hint;
    if (hint) {
      t.noteHintTimer = window.setTimeout(() => {
        if (wpmTrackerRef.current === t) {
          t.noteHint = null;
          t.noteHintTimer = null;
          syncWpmUi();
        }
      }, 2200);
    }
  };

  const handleStartWpm = () => {
    if (!activeFile) {
      setNotice({text: 'Open a note first to track your writing speed.', tone: 'error'});
      return;
    }
    const plain = editorActionsRef.current?.getPlainText() || stripHtml(activeFile.content);
    const words = countPlainTextWords(plain);
    if (wpmTrackerRef.current?.noteHintTimer) {
      window.clearTimeout(wpmTrackerRef.current.noteHintTimer);
    }
    wpmTrackerRef.current = {
      fileId: activeFile.id,
      fileName: activeFile.name || 'Untitled Note',
      startedAt: null,
      baselineWords: words,
      currentWords: words,
      currentChars: plain.length,
      activeMs: 0,
      burstStartActiveMs: 0,
      recentSamples: [],
      lastTypingAt: null,
      status: 'waiting',
      manualPaused: false,
      noteHint: null,
      noteHintTimer: null,
    };
    syncWpmUi();
  };

  const handleTypingActivity = (event: TypingActivityEvent) => {
    const t = wpmTrackerRef.current;
    if (!t || t.fileId !== event.noteId) return;

    const words = countPlainTextWords(event.text);
    const chars = event.text.length;
    const wordDelta = words - t.currentWords;
    const charDelta = chars - t.currentChars;
    t.currentWords = words;
    t.currentChars = chars;

    // Never count edits made while manually paused
    if (t.manualPaused) {
      t.baselineWords += wordDelta;
      syncWpmUi();
      return;
    }

    // Never count paste, cut, or undo/redo toward active typing speed
    if (event.kind === 'paste' || event.kind === 'cut' || event.kind === 'undo') {
      t.baselineWords += wordDelta;
      if (event.kind === 'paste' && Math.abs(wordDelta) > 0) {
        setWpmHint('Paste ignored');
      }
      syncWpmUi();
      return;
    }

    // Guard against non-paste bulk inserts/deletes (drag-drop text, find & replace, deleting a whole paragraph)
    if (Math.abs(charDelta) > 25 || Math.abs(wordDelta) > 4) {
      t.baselineWords += wordDelta;
      if (charDelta > 25) {
        setWpmHint('Bulk edit ignored');
      }
      syncWpmUi();
      return;
    }

    // Ignore events that didn't change the text
    if (charDelta === 0 && wordDelta === 0) return;

    if (t.startedAt === null) {
      t.startedAt = new Date().toISOString();
      t.burstStartActiveMs = 0;
      t.recentSamples = [{activeMs: 0, charDelta}];
      t.lastTypingAt = event.timestamp;
      t.status = 'typing';
      setWpmHint(null);
    } else {
      if (t.lastTypingAt !== null) {
        const gap = event.timestamp - t.lastTypingAt;
        if (gap > 0 && gap <= WPM_IDLE_PAUSE_MS) {
          t.activeMs += gap;
        } else if (gap > WPM_IDLE_PAUSE_MS) {
          t.recentSamples = [];
          t.burstStartActiveMs = t.activeMs;
        }
      }
      t.recentSamples.push({activeMs: t.activeMs, charDelta});
      const cutoff = t.activeMs - WPM_CURRENT_WINDOW_MS;
      if (t.recentSamples.length > 0 && t.recentSamples[0].activeMs < cutoff) {
        t.recentSamples = t.recentSamples.filter((sample) => sample.activeMs >= cutoff);
      }
      t.lastTypingAt = event.timestamp;
      t.status = 'typing';
    }
    syncWpmUi();
  };

  const handleTogglePauseWpm = () => {
    const t = wpmTrackerRef.current;
    if (!t) return;
    if (!t.manualPaused) {
      t.manualPaused = true;
      t.status = 'paused';
      t.lastTypingAt = null;
      t.recentSamples = [];
      t.burstStartActiveMs = t.activeMs;
    } else {
      t.manualPaused = false;
      t.status = t.startedAt ? 'idle' : 'waiting';
      t.lastTypingAt = null;
      t.recentSamples = [];
      t.burstStartActiveMs = t.activeMs;
    }
    syncWpmUi();
  };

  const handleStopWpm = () => {
    const t = wpmTrackerRef.current;
    if (!t) return;
    if (t.noteHintTimer) {
      window.clearTimeout(t.noteHintTimer);
    }
    const activeMs = t.activeMs;
    const wordsWritten = t.currentWords - t.baselineWords;
    if (!t.startedAt || activeMs < WPM_MIN_SAVE_ACTIVE_MS) {
      wpmTrackerRef.current = null;
      setWpmSession(null);
      setNotice({text: 'No typing detected — session discarded.', tone: 'info'});
      return;
    }
    const durationSec = Number((activeMs / 1000).toFixed(1));
    const wpm = Math.max(0, Number((wordsWritten / (activeMs / 60000)).toFixed(1)));
    const currentFile = activeProject ? findFileById(activeProject.nodes, t.fileId) : null;
    const session: WritingSession = {
      id: generateId('wpm'),
      fileId: t.fileId,
      fileName: currentFile?.name || t.fileName || 'Untitled Note',
      startedAt: t.startedAt,
      endedAt: new Date().toISOString(),
      durationSec,
      startWords: t.baselineWords,
      endWords: t.currentWords,
      wordsWritten,
      wpm,
    };
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      writingSessions: [...(proj.writingSessions ?? []), session],
    }));
    wpmTrackerRef.current = null;
    setWpmSession(null);
    setNotice({
      text: `Saved session: ${wordsWritten >= 0 ? '+' : ''}${wordsWritten} words at ${wpm.toFixed(1)} WPM (${formatDurationCompact(durationSec)} typing).`,
      tone: 'info',
    });
  };

  const handleDeleteWritingSession = (sessionId: string) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      writingSessions: (proj.writingSessions ?? []).filter((s) => s.id !== sessionId),
    }));
  };

  const handleClearWritingSessions = () => {
    setPendingConfirm({
      title: 'Clear Writing History?',
      description: 'This will remove all saved WPM sessions for this book. This cannot be undone.',
      confirmLabel: 'Clear History',
      destructive: true,
      onConfirm: () => {
        const now = new Date().toISOString();
        updateActiveProject((proj) => ({
          ...proj,
          updatedAt: now,
          writingSessions: [],
        }));
        setPendingConfirm(null);
        setNotice({text: 'Writing session history cleared.', tone: 'info'});
      },
    });
  };

  const handleOpenNoteFromStats = (fileId: string) => {
    if (!activeProject || !findFileById(activeProject.nodes, fileId)) {
      setNotice({text: 'That note is no longer in this book.', tone: 'error'});
      return;
    }
    handleSelectFile(fileId);
  };

  const handleCreateCharacterFromSpark = (draft: {
    name: string;
    goals?: string;
    personality?: string;
    backstory?: string;
  }) => {
    const now = new Date().toISOString();
    const newChar: CharacterProfile = {
      id: generateId('char'),
      name: draft.name.trim() || 'Untitled Character',
      role: 'Supporting',
      status: 'Alive',
      goals: draft.goals ?? '',
      personality: draft.personality ?? '',
      backstory: draft.backstory ?? '',
      accentColor: '#3b6ea5',
      links: [],
      customFields: {},
      customTags: {},
      createdAt: now,
      updatedAt: now,
    };
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      characters: [newChar, ...(proj.characters ?? [])],
    }));
    setSelectedCharacterId(newChar.id);
    setWorkspaceSection('characters');
    setNotice({text: `Created character "${newChar.name}" from spark.`, tone: 'info'});
  };

  const handleCreateWorldEntryFromGenerator = (
    draft: Omit<WorldEntry, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    const now = new Date().toISOString();
    const entry: WorldEntry = {
      ...draft,
      id: generateId('we'),
      createdAt: now,
      updatedAt: now,
    };
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      worldEntries: [entry, ...(proj.worldEntries ?? [])],
    }));
    setNotice({
      text: `Saved "${entry.name}" to World DB (${entry.kind}).`,
      tone: 'info',
    });
  };

  const handleCreateNoteFromGenerator = (title: string, htmlContent: string) => {
    const now = new Date().toISOString();
    const newNote: FileNode = {
      id: generateId('note'),
      name: title.trim() || 'Generated Idea',
      type: 'file',
      content: htmlContent,
      status: 'Outline',
      updatedAt: now,
    };
    updateActiveProject((proj) => ({
      ...proj,
      activeFile: newNote.id,
      updatedAt: now,
      nodes: insertChildNode(proj.nodes, null, newNote),
    }));
    setWorkspaceSection('notes');
    setNotice({text: `Created note "${newNote.name}".`, tone: 'info'});
  };

  // --- Google Docs-style Inline Comment actions ---
  const activeFileComments: DocumentComment[] = activeFile?.comments ?? [];
  const openCommentCount = useMemo(
    () => activeFileComments.reduce((acc, c) => acc + (c.resolved ? 0 : 1), 0),
    [activeFileComments]
  );

  // --- Note-to-Note Linking & Backlinks (WeakMap-cached per note node for fast typing) ---
  const outgoingIdsCacheRef = useRef(new WeakMap<object, string[]>());
  const notePreviewCacheRef = useRef(new WeakMap<object, {words: number; summary?: string}>());

  const allBookNotes = useMemo(
    () => (activeProjectNodes ? collectNotesWithPath(activeProjectNodes) : []),
    [activeProjectNodes]
  );

  const noteRefById = useMemo(
    () => new Map(allBookNotes.map((n) => [n.id, n])),
    [allBookNotes]
  );

  const activeFileId = activeFile?.id ?? null;
  const activeFileLinkedNoteIds = activeFile?.linkedNoteIds;

  const getCachedOutgoingIds = (node: FileNode): string[] => {
    const hit = outgoingIdsCacheRef.current.get(node);
    if (hit) return hit;
    const ids = getNoteOutgoingLinkIds(node);
    outgoingIdsCacheRef.current.set(node, ids);
    return ids;
  };

  const activeOutgoingNoteLinks = useMemo(() => {
    if (!activeFile) return [];
    const manualSet = new Set(activeFileLinkedNoteIds ?? []);
    return getCachedOutgoingIds(activeFile)
      .map((id) => {
        const ref = noteRefById.get(id);
        return ref ? {ref, isManual: manualSet.has(id)} : null;
      })
      .filter((x): x is {ref: (typeof allBookNotes)[number]; isManual: boolean} => x !== null);
  }, [activeFileId, activeFile, activeFileLinkedNoteIds, noteRefById]);

  const activeBacklinks = useMemo(() => {
    if (!activeFileId) return [];
    return allBookNotes.filter(
      (n) => n.id !== activeFileId && getCachedOutgoingIds(n.node).includes(activeFileId)
    );
  }, [activeFileId, allBookNotes]);

  const handleOpenLinkedNote = (targetNoteId: string) => {
    const exists = noteRefById.get(targetNoteId);
    if (!exists) {
      setNotice({text: 'That linked note no longer exists in this book.', tone: 'error'});
      return;
    }
    handleSelectFile(targetNoteId);
  };

  const handleInsertInlineNoteLink = (target: (typeof allBookNotes)[number]) => {
    if (!activeFile) return;
    editorActionsRef.current?.insertNoteLink(target.id, target.name);
    setNotice({text: `Linked to "${target.name}".`, tone: 'info'});
  };

  const handleInsertLoreInline = (target: LoreLinkTarget) => {
    if (!activeFile) return;
    editorActionsRef.current?.insertLoreLink(target);
    setNotice({text: `Linked text to "${target.label}".`, tone: 'info'});
  };

  const loreLinkTargets = useMemo<LoreLinkTarget[]>(() => {
    const snippet = (raw?: string, max = 160) => {
      if (!raw) return undefined;
      const clean = stripHtml(raw).replace(/\s+/g, ' ').trim();
      if (!clean) return undefined;
      return clean.length > max ? `${clean.slice(0, max).trimEnd()}…` : clean;
    };

    const out: LoreLinkTarget[] = [];
    for (const n of allBookNotes) {
      let cached = notePreviewCacheRef.current.get(n.node);
      if (!cached) {
        cached = {
          words: countWordStats(n.node.content).words,
          summary: snippet(n.node.synopsis || n.node.content),
        };
        notePreviewCacheRef.current.set(n.node, cached);
      }
      out.push({
        type: 'note',
        id: n.id,
        label: n.name,
        previewSubtitle: n.folderPath || 'Note',
        previewMeta: `${cached.words.toLocaleString()} words${n.node.status ? ` · ${n.node.status}` : ''}`,
        previewSummary: cached.summary,
      });
    }
    for (const c of activeCharacters) {
      out.push({
        type: 'character',
        id: c.id,
        label: c.name,
        previewSubtitle: c.alias ? `aka "${c.alias}"` : c.role,
        previewMeta: c.role,
        previewSummary: snippet(c.backstory || c.personality || c.appearance),
        previewImageUrl: c.avatarUrl,
        previewColor: c.accentColor,
      });
    }
    for (const w of activeWorldEntries) {
      out.push({
        type: 'world',
        id: w.id,
        label: w.name,
        previewSubtitle: [w.kind, w.subtype].filter(Boolean).join(' · '),
        previewMeta: w.rarity || w.origin || undefined,
        previewSummary: snippet(w.summary || w.properties || w.notes),
        previewImageUrl: w.imageUrl,
        previewColor: w.color,
      });
    }
    for (const mp of activeMaps) {
      out.push({
        type: 'map',
        id: mp.id,
        label: mp.name,
        previewSubtitle: `${mp.locations.length} location${mp.locations.length === 1 ? '' : 's'}`,
        previewMeta: mp.events?.length ? `${mp.events.length} event${mp.events.length === 1 ? '' : 's'}` : undefined,
        previewSummary: snippet(mp.description),
        previewImageUrl: mp.imageUrl,
      });
      for (const loc of mp.locations) {
        out.push({
          type: 'pin',
          id: mp.id,
          subId: loc.id,
          label: loc.name,
          previewSubtitle: mp.name,
          previewMeta: loc.kind || undefined,
          previewSummary: snippet(loc.notes),
          previewImageUrl: loc.customImageUrl,
          previewColor: loc.color,
        });
      }
    }
    for (const tl of activeTimelines) {
      out.push({
        type: 'timeline',
        id: tl.id,
        label: tl.name,
        previewSubtitle: `${tl.events.length} event${tl.events.length === 1 ? '' : 's'}`,
        previewSummary: snippet(tl.description),
      });
      for (const ev of tl.events) {
        out.push({
          type: 'event',
          id: tl.id,
          subId: ev.id,
          label: ev.title,
          previewSubtitle: tl.name,
          previewMeta: ev.dateLabel || undefined,
          previewSummary: snippet(ev.summary),
          previewColor: ev.color,
        });
      }
    }
    for (const mm of activeMindMaps) {
      out.push({
        type: 'mindmap',
        id: mm.id,
        label: mm.name,
        previewSubtitle: `${mm.nodes.length} node${mm.nodes.length === 1 ? '' : 's'}`,
        previewMeta: `${mm.edges.length} link${mm.edges.length === 1 ? '' : 's'}`,
      });
    }
    return out;
  }, [allBookNotes, activeCharacters, activeWorldEntries, activeMaps, activeTimelines, activeMindMaps]);

  const handleBookReplace = (
    updates: Array<{fileId: string; newContent: string; count: number}>,
    findTerm: string,
    replaceTerm: string
  ) => {
    if (!activeProject || updates.length === 0) return;
    const now = new Date().toISOString();
    const total = updates.reduce((acc, u) => acc + u.count, 0);
    updateActiveProject((project) => {
      let nodes = project.nodes;
      for (const u of updates) {
        nodes = updateNodeById(nodes, u.fileId, (node) => {
          if (node.type !== 'file') return node;
          const prevSnaps = node.snapshots ?? [];
          const backupSnap = {
            id: generateId('snap'),
            label: `Before replace "${findTerm.slice(0, 20)}"`,
            content: node.content,
            words: countWordStats(node.content).words,
            createdAt: now,
          };
          return {
            ...node,
            content: u.newContent,
            snapshots: [...prevSnaps, backupSnap].slice(-30),
            updatedAt: now,
          };
        });
      }
      return {...project, nodes, updatedAt: now};
    });
    const activeUpdate = updates.find((u) => u.fileId === activeFile?.id);
    if (activeUpdate) {
      editorActionsRef.current?.setContent(activeUpdate.newContent);
    }
    setNotice({
      text: `Replaced ${total} match${total === 1 ? '' : 'es'} across ${updates.length} note${updates.length === 1 ? '' : 's'} (snapshots saved).`,
      tone: 'info',
    });
  };

  const handleOpenLoreLink = (target: {type: LoreLinkType; id: string; subId?: string}) => {
    setFocusMode(false);
    if (target.type === 'note') {
      handleOpenLinkedNote(target.id);
      return;
    }
    if (target.type === 'character') {
      const exists = activeCharacters.some((c) => c.id === target.id);
      if (!exists) {
        setNotice({text: 'That linked character no longer exists in this book.', tone: 'error'});
        return;
      }
      setSelectedCharacterId(target.id);
      setWorkspaceSection('characters');
      return;
    }
    if (target.type === 'world') {
      const exists = activeWorldEntries.some((w) => w.id === target.id);
      if (!exists) {
        setNotice({text: 'That linked World DB entry no longer exists in this book.', tone: 'error'});
        return;
      }
      handleOpenWorldEntry(target.id);
      return;
    }
    if (target.type === 'map' || target.type === 'pin') {
      const exists = activeMaps.some((m) => m.id === target.id);
      if (!exists) {
        setNotice({text: 'That linked map no longer exists in this book.', tone: 'error'});
        return;
      }
      setActiveMapId(target.id);
      setWorkspaceSection('maps');
      return;
    }
    if (target.type === 'timeline') {
      const exists = activeTimelines.some((t) => t.id === target.id);
      if (!exists) {
        setNotice({text: 'That linked timeline no longer exists in this book.', tone: 'error'});
        return;
      }
      setActiveTimelineId(target.id);
      setWorkspaceSection('timelines');
      return;
    }
    if (target.type === 'event') {
      const tl = activeTimelines.find((t) => t.id === target.id);
      if (!tl) {
        setNotice({text: 'That linked event timeline no longer exists in this book.', tone: 'error'});
        return;
      }
      if (target.subId && tl.events.some((ev) => ev.id === target.subId)) {
        handleOpenTimelineEvent(target.id, target.subId);
      } else {
        setActiveTimelineId(target.id);
        setWorkspaceSection('timelines');
      }
      return;
    }
    if (target.type === 'mindmap') {
      const exists = activeMindMaps.some((mm) => mm.id === target.id);
      if (!exists) {
        setNotice({text: 'That linked mind map no longer exists in this book.', tone: 'error'});
        return;
      }
      setActiveMindMapId(target.id);
      setWorkspaceSection('mindmaps');
    }
  };

  const handleAddRelatedNoteLink = (target: (typeof allBookNotes)[number]) => {
    if (!activeFile || target.id === activeFile.id) return;
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: updateNodeById(proj.nodes, activeFile.id, (node) => {
        if (node.type !== 'file') return node;
        const existing = node.linkedNoteIds ?? [];
        if (existing.includes(target.id)) return node;
        return {...node, linkedNoteIds: [...existing, target.id], updatedAt: now};
      }),
    }));
    setNotice({text: `Connected "${target.name}" to this note.`, tone: 'info'});
  };

  const handleRemoveRelatedNoteLink = (targetId: string) => {
    if (!activeFile) return;
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: updateNodeById(proj.nodes, activeFile.id, (node) => {
        if (node.type !== 'file') return node;
        return {
          ...node,
          linkedNoteIds: (node.linkedNoteIds ?? []).filter((id) => id !== targetId),
          updatedAt: now,
        };
      }),
    }));
  };

  const handleOpenWorldEntry = (entryId: string) => {
    setFocusWorldEntryId(entryId);
    setWorkspaceSection('codex');
  };

  const handleAddNoteWorldEntry = (entry: WorldEntry) => {
    if (!activeFile) return;
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: updateNodeById(proj.nodes, activeFile.id, (node) => {
        if (node.type !== 'file') return node;
        const existing = node.linkedWorldEntryIds ?? [];
        if (existing.includes(entry.id)) return node;
        return {...node, linkedWorldEntryIds: [...existing, entry.id], updatedAt: now};
      }),
    }));
    setNotice({text: `Linked "${entry.name}" to this note.`, tone: 'info'});
  };

  const handleRemoveNoteWorldEntry = (entryId: string) => {
    if (!activeFile) return;
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: updateNodeById(proj.nodes, activeFile.id, (node) => {
        if (node.type !== 'file') return node;
        return {
          ...node,
          linkedWorldEntryIds: (node.linkedWorldEntryIds ?? []).filter((id) => id !== entryId),
          updatedAt: now,
        };
      }),
    }));
  };

  const handleCreateSnapshot = (customLabel: string) => {
    if (!activeFile) return;
    const now = new Date().toISOString();
    const content = activeFile.content;
    const words = countWordStats(content).words;
    const snapshot: NoteSnapshot = {
      id: generateId('snap'),
      label: customLabel || `Draft ${new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`,
      content,
      words,
      createdAt: now,
    };
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: updateNodeById(proj.nodes, activeFile.id, (node) => {
        if (node.type !== 'file') return node;
        const prev = node.snapshots ?? [];
        return {...node, snapshots: [snapshot, ...prev].slice(0, 30)};
      }),
    }));
    setNotice({text: `Saved snapshot "${snapshot.label}".`, tone: 'info'});
  };

  const handleRestoreSnapshot = (snapshot: NoteSnapshot) => {
    if (!activeFile) return;
    const now = new Date().toISOString();
    const currentContent = activeFile.content;
    const safetySnap: NoteSnapshot = {
      id: generateId('snap'),
      label: 'Before restore',
      content: currentContent,
      words: countWordStats(currentContent).words,
      createdAt: now,
    };
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: updateNodeById(proj.nodes, activeFile.id, (node) => {
        if (node.type !== 'file') return node;
        const prev = node.snapshots ?? [];
        const nextSnaps =
          currentContent !== snapshot.content ? [safetySnap, ...prev].slice(0, 30) : prev;
        return {...node, content: snapshot.content, snapshots: nextSnaps, updatedAt: now};
      }),
    }));
    editorActionsRef.current?.setContent(snapshot.content);
    setNotice({text: `Restored snapshot "${snapshot.label}".`, tone: 'info'});
  };

  const handleDeleteSnapshot = (snapshotId: string) => {
    if (!activeFile) return;
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: updateNodeById(proj.nodes, activeFile.id, (node) => {
        if (node.type !== 'file') return node;
        return {
          ...node,
          snapshots: (node.snapshots ?? []).filter((s) => s.id !== snapshotId),
        };
      }),
    }));
  };

  const handleChangeWordGoals = (goals: {wordGoal?: number; dailyWordGoal?: number}) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      wordGoal: goals.wordGoal,
      dailyWordGoal: goals.dailyWordGoal,
    }));
    setNotice({text: 'Word-count goals updated.', tone: 'info'});
  };

  const closeSidebarOnMobile = () => {
    if (window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const handleQuickJump = (target: QuickJumpTarget) => {
    if (target.type === 'command') return;
    setFocusMode(false);
    if (target.type === 'note') {
      handleSelectFile(target.id);
    } else if (target.type === 'character') {
      setSelectedCharacterId(target.id);
      setWorkspaceSection('characters');
    } else if (target.type === 'world') {
      handleOpenWorldEntry(target.id);
    } else if (target.type === 'timeline') {
      setActiveTimelineId(target.id);
      setWorkspaceSection('timelines');
    } else if (target.type === 'event') {
      handleOpenTimelineEvent(target.timelineId, target.eventId);
    } else if (target.type === 'mindmap') {
      setActiveMindMapId(target.id);
      setWorkspaceSection('mindmaps');
    } else if (target.type === 'map') {
      setActiveMapId(target.id);
      setWorkspaceSection('maps');
    }
    closeSidebarOnMobile();
  };

  const activeLinkedWorldEntries = useMemo(() => {
    if (!activeFile) return [];
    const byId = new Map(activeWorldEntries.map((e) => [e.id, e]));
    return (activeFile.linkedWorldEntryIds ?? [])
      .map((id) => byId.get(id))
      .filter((e): e is WorldEntry => Boolean(e));
  }, [activeFile, activeWorldEntries]);

  const updateActiveFileComments = (updater: (comments: DocumentComment[]) => DocumentComment[]) => {
    if (!activeFile) return;
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: updateNodeById(proj.nodes, activeFile.id, (node) =>
        node.type === 'file'
          ? {...node, comments: updater(node.comments ?? []), updatedAt: now}
          : node
      ),
    }));
  };

  const handleStartComment = () => {
    if (!activeFile) return;
    const quote = editorActionsRef.current?.captureSelectionQuote();
    if (!quote) {
      setCommentsOpen(true);
      setNotice({
        text: 'Select a line or place your cursor inside a paragraph first to comment.',
        tone: 'info',
      });
      return;
    }
    setPendingCommentQuote(quote);
    setCommentsOpen(true);
  };

  const handleSubmitComment = (text: string) => {
    if (!activeFile || pendingCommentQuote === null) return;
    const commentId = generateId('cmt');
    const newComment: DocumentComment = {
      id: commentId,
      quote: pendingCommentQuote,
      text,
      resolved: false,
      replies: [],
      createdAt: new Date().toISOString(),
    };
    editorActionsRef.current?.wrapSelectionWithComment(commentId);
    updateActiveFileComments((prev) => [newComment, ...prev]);
    setPendingCommentQuote(null);
    setActiveCommentId(commentId);
  };

  const handleSelectComment = (commentId: string) => {
    setActiveCommentId(commentId);
    setCommentsOpen(true);
    editorActionsRef.current?.scrollToComment(commentId);
  };

  const handleReplyComment = (commentId: string, text: string) => {
    updateActiveFileComments((prev) =>
      prev.map((c) =>
        c.id === commentId
          ? {
              ...c,
              replies: [
                ...(c.replies ?? []),
                {id: generateId('rep'), text, createdAt: new Date().toISOString()},
              ],
            }
          : c
      )
    );
  };

  const handleToggleResolveComment = (commentId: string) => {
    updateActiveFileComments((prev) =>
      prev.map((c) => (c.id === commentId ? {...c, resolved: !c.resolved} : c))
    );
  };

  const handleDeleteComment = (commentId: string) => {
    editorActionsRef.current?.unwrapComment(commentId);
    updateActiveFileComments((prev) => prev.filter((c) => c.id !== commentId));
    if (activeCommentId === commentId) setActiveCommentId(null);
  };

  // --- Note / Folder actions inside the active book ---
  const handleSelectFile = (id: string) => {
    setWorkspaceSection('notes');
    setActiveCommentId(null);
    setPendingCommentQuote(null);
    updateActiveProject((proj) => ({...proj, activeFile: id}));
    closeSidebarOnMobile();
  };

  const handleUpdateNoteMeta = (
    fileId: string,
    patch: Partial<Pick<FileNode, 'status' | 'wordTarget' | 'synopsis' | 'povCharacterId'>>
  ) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: updateNodeById(proj.nodes, fileId, (node) =>
        node.type === 'file' ? {...node, ...patch, updatedAt: now} : node
      ),
    }));
  };

  const handleReorderNote = (
    draggedId: string,
    targetId: string,
    position: 'before' | 'after' = 'before'
  ) => {
    if (draggedId === targetId) return;
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: moveNodeInTree(proj.nodes, draggedId, targetId, position),
    }));
  };

  const handleUpdateSeriesName = (projectId: string, seriesName: string) => {
    const trimmed = seriesName.slice(0, 80);
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? {...p, seriesName: trimmed || undefined, updatedAt: now}
          : p
      ),
    }));
  };

  const handleToggleLinkProject = (projectAId: string, projectBId: string) => {
    if (projectAId === projectBId) return;
    const now = new Date().toISOString();
    setState((prev) => {
      const projA = prev.projects.find((p) => p.id === projectAId);
      const projB = prev.projects.find((p) => p.id === projectBId);
      if (!projA || !projB) return prev;
      const alreadyLinked = (projA.linkedProjectIds ?? []).includes(projectBId);
      const sharedSeries = projA.seriesName || projB.seriesName;
      const updatedProjects = prev.projects.map((p) => {
        if (p.id === projectAId) {
          const nextIds = alreadyLinked
            ? (p.linkedProjectIds ?? []).filter((id) => id !== projectBId)
            : Array.from(new Set([...(p.linkedProjectIds ?? []), projectBId]));
          return {
            ...p,
            linkedProjectIds: nextIds,
            seriesName: !alreadyLinked && !p.seriesName && sharedSeries ? sharedSeries : p.seriesName,
            updatedAt: now,
          };
        }
        if (p.id === projectBId) {
          const nextIds = alreadyLinked
            ? (p.linkedProjectIds ?? []).filter((id) => id !== projectAId)
            : Array.from(new Set([...(p.linkedProjectIds ?? []), projectAId]));
          return {
            ...p,
            linkedProjectIds: nextIds,
            seriesName: !alreadyLinked && !p.seriesName && sharedSeries ? sharedSeries : p.seriesName,
            updatedAt: now,
          };
        }
        return p;
      });
      if (!alreadyLinked) {
        const reconciled = reconcileSeriesCluster(updatedProjects, projectAId);
        skipNextSeriesSyncRef.current = true;
        return {...prev, projects: reconciled.projects};
      }
      return {...prev, projects: updatedProjects};
    });
  };

  const handleOpenSeriesBible = (projectId?: string) => {
    setSeriesBibleProjectId(projectId ?? activeProject?.id ?? null);
    setSeriesBibleOpen(true);
  };

  const handleShareSeriesItem = (sourceProjectId: string, domain: SeriesDomain, itemId: string) => {
    setState((prev) => {
      const res = shareItemAcrossSeries(prev.projects, sourceProjectId, domain, itemId);
      if (res.projects === prev.projects) return prev;
      skipNextSeriesSyncRef.current = true;
      return {...prev, projects: res.projects};
    });
    setNotice({text: 'Shared to Series Bible — edits now auto-sync across linked books.', tone: 'info'});
  };

  const handleShareAllSeriesInTab = (
    sourceProjectId: string,
    domain: SeriesDomain,
    itemIds: string[]
  ) => {
    if (itemIds.length === 0) return;
    setState((prev) => {
      let working = prev.projects;
      for (const id of itemIds) {
        const res = shareItemAcrossSeries(working, sourceProjectId, domain, id);
        working = res.projects;
      }
      if (working === prev.projects) return prev;
      skipNextSeriesSyncRef.current = true;
      return {...prev, projects: working};
    });
    setNotice({
      text: `Shared ${itemIds.length} item${itemIds.length === 1 ? '' : 's'} to Series Bible.`,
      tone: 'info',
    });
  };

  const handleUnshareSeriesItem = (
    seedProjectId: string,
    domain: SeriesDomain,
    sharedKey: string
  ) => {
    setState((prev) => {
      skipNextSeriesSyncRef.current = true;
      return {
        ...prev,
        projects: unshareItemInSeries(prev.projects, seedProjectId, domain, sharedKey),
      };
    });
    setNotice({
      text: 'Stopped auto-syncing. Each book kept its own independent copy.',
      tone: 'info',
    });
  };

  const handleRemoveSharedSeriesItem = (
    seedProjectId: string,
    domain: SeriesDomain,
    sharedKey: string
  ) => {
    setState((prev) => {
      skipNextSeriesSyncRef.current = true;
      return {
        ...prev,
        projects: removeSharedItemFromSeries(prev.projects, seedProjectId, domain, sharedKey),
      };
    });
    setNotice({text: 'Removed shared item from all linked books in this series.', tone: 'info'});
  };

  const handleQuickEditSeriesItem = (
    sourceProjectId: string,
    domain: SeriesDomain,
    itemId: string,
    patch: SeriesBibleQuickEditPayload
  ) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== sourceProjectId) return p;
        if (domain === 'characters') {
          return {
            ...p,
            characters: (p.characters ?? []).map((c) =>
              c.id === itemId
                ? {
                    ...c,
                    name: patch.name,
                    role: (patch.secondary as CharacterProfile['role']) || c.role,
                    faction: patch.tertiary ?? c.faction,
                    status: patch.extra ?? c.status,
                    updatedAt: now,
                  }
                : c
            ),
            updatedAt: now,
          };
        }
        if (domain === 'world') {
          return {
            ...p,
            worldEntries: (p.worldEntries ?? []).map((w) =>
              w.id === itemId
                ? {
                    ...w,
                    name: patch.name,
                    subtype: patch.secondary ?? w.subtype,
                    summary: patch.tertiary ?? w.summary,
                    origin: patch.extra ?? w.origin,
                    updatedAt: now,
                  }
                : w
            ),
            updatedAt: now,
          };
        }
        if (domain === 'calendars') {
          return {
            ...p,
            calendars: (p.calendars ?? []).map((cal) =>
              cal.id === itemId
                ? {...cal, name: patch.name, description: patch.secondary ?? cal.description, updatedAt: now}
                : cal
            ),
            updatedAt: now,
          };
        }
        if (domain === 'maps') {
          return {
            ...p,
            maps: (p.maps ?? []).map((m) =>
              m.id === itemId
                ? {...m, name: patch.name, description: patch.secondary ?? m.description, updatedAt: now}
                : m
            ),
            updatedAt: now,
          };
        }
        return {
          ...p,
          timelines: (p.timelines ?? []).map((tl) =>
            tl.id === itemId
              ? {...tl, name: patch.name, description: patch.secondary ?? tl.description, updatedAt: now}
              : tl
          ),
          updatedAt: now,
        };
      }),
    }));
  };

  const handleReconcileSeries = (seedProjectId: string) => {
    let count = 0;
    setState((prev) => {
      const res = reconcileSeriesCluster(prev.projects, seedProjectId);
      count = res.syncedCount;
      if (res.projects === prev.projects) return prev;
      skipNextSeriesSyncRef.current = true;
      return {...prev, projects: res.projects};
    });
    setNotice({
      text:
        count > 0
          ? `Synced ${count} shared item${count === 1 ? '' : 's'} across all linked books.`
          : 'All linked books are already in sync.',
      tone: 'info',
    });
  };

  const handleSyncSeriesCustomCategories = (seedProjectId: string) => {
    setState((prev) => {
      const next = syncCustomCategoriesAcrossSeries(prev.projects, seedProjectId);
      if (next === prev.projects) return prev;
      skipNextSeriesSyncRef.current = true;
      return {...prev, projects: next};
    });
    setNotice({text: 'Synced custom World DB categories across all linked books.', tone: 'info'});
  };

  const handleCarryOverItems = (sourceProject: Project, payload: CarryOverResult) => {
    const targetId = seriesModalProjectId;
    if (!targetId || payload.totalCount === 0) return;
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((proj) => {
        if (proj.id !== targetId) return proj;
        let nextNodes = proj.nodes;
        if (payload.notes.length > 0) {
          const folderName = `From ${sourceProject.title}`;
          const existingFolder = nextNodes.find(
            (n): n is FolderNode => n.type === 'folder' && n.name === folderName
          );
          if (existingFolder) {
            nextNodes = nextNodes.map((n) =>
              n.id === existingFolder.id && n.type === 'folder'
                ? {...n, isOpen: true, children: [...n.children, ...payload.notes]}
                : n
            );
          } else if (payload.notes.length === 1) {
            nextNodes = [...nextNodes, payload.notes[0]];
          } else {
            const folder: FolderNode = {
              id: generateId('folder'),
              name: folderName,
              type: 'folder',
              isOpen: true,
              children: payload.notes,
            };
            nextNodes = [...nextNodes, folder];
          }
        }
        const existingIdeas = new Set(proj.savedIdeas ?? []);
        const mergedIdeas = [...(proj.savedIdeas ?? [])];
        for (const idea of payload.savedIdeas) {
          if (!existingIdeas.has(idea)) {
            existingIdeas.add(idea);
            mergedIdeas.push(idea);
          }
        }
        return {
          ...proj,
          nodes: nextNodes,
          characters: [...(proj.characters ?? []), ...payload.characters],
          worldEntries: [...(proj.worldEntries ?? []), ...payload.worldEntries],
          timelines: [...(proj.timelines ?? []), ...payload.timelines],
          mindMaps: [...(proj.mindMaps ?? []), ...payload.mindMaps],
          maps: [...(proj.maps ?? []), ...payload.maps],
          savedIdeas: mergedIdeas,
          updatedAt: now,
        };
      }),
    }));
    setNotice({
      text: `Carried over ${payload.totalCount} item${payload.totalCount === 1 ? '' : 's'} from "${sourceProject.title}".`,
      tone: 'info',
    });
  };

  const handleToggleFolder = (id: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      nodes: updateNodeById(proj.nodes, id, (node) =>
        node.type === 'folder' ? {...node, isOpen: !node.isOpen} : node
      ),
    }));
  };

  const handleCreateNote = (parentFolderId: string | null) => {
    const now = new Date().toISOString();
    const newNote: FileNode = {
      id: generateId('note'),
      name: 'Untitled Note',
      type: 'file',
      content: '',
      updatedAt: now,
    };
    setWorkspaceSection('notes');
    updateActiveProject((proj) => ({
      ...proj,
      activeFile: newNote.id,
      updatedAt: now,
      nodes: insertChildNode(proj.nodes, parentFolderId, newNote),
    }));
  };

  const handleCreateFolder = (parentFolderId: string | null) => {
    const now = new Date().toISOString();
    const newFolder: FolderNode = {
      id: generateId('folder'),
      name: 'New Folder',
      type: 'folder',
      isOpen: true,
      children: [],
    };
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: insertChildNode(proj.nodes, parentFolderId, newFolder),
    }));
  };

  const handleRenameNode = (id: string, name: string) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: updateNodeById(proj.nodes, id, (node) => ({...node, name})),
    }));
  };

  const handleMoveNode = (dragId: string, targetId: string, position: DropPosition) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => {
      const nextNodes = moveNodeInTree(proj.nodes, dragId, targetId, position);
      return nextNodes === proj.nodes ? proj : {...proj, updatedAt: now, nodes: nextNodes};
    });
  };

  const handleMoveNodeToRoot = (dragId: string) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: moveNodeToRootEnd(proj.nodes, dragId),
    }));
  };

  const handleTitleChange = (name: string) => {
    if (!activeFile) return;
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      nodes: updateNodeById(proj.nodes, activeFile.id, (node) =>
        node.type === 'file' ? {...node, name, updatedAt: now} : node
      ),
    }));
  };

  const handleContentChange = (noteId: string, html: string) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => {
      let changed = false;
      const nextNodes = updateNodeById(proj.nodes, noteId, (node) => {
        if (node.type === 'file' && node.content !== html) {
          changed = true;
          return {...node, content: html, updatedAt: now};
        }
        return node;
      });
      return changed ? {...proj, updatedAt: now, nodes: nextNodes} : proj;
    });
  };

  const handleSaveNow = (noteId: string, html: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      if (!prev.activeProjectId) return prev;
      const projects = prev.projects.map((proj) => {
        if (proj.id !== prev.activeProjectId) return proj;
        return {
          ...proj,
          updatedAt: now,
          nodes: updateNodeById(proj.nodes, noteId, (node) =>
            node.type === 'file' ? {...node, content: html, updatedAt: now} : node
          ),
        };
      });
      const activeProj = projects.find((p) => p.id === prev.activeProjectId) ?? null;
      const next: CodexState = {
        ...prev,
        projects,
        activeFile: activeProj?.activeFile ?? null,
        nodes: activeProj?.nodes ?? [],
      };
      persistLocalState(next);
      return next;
    });
    setSaveLabel(driveSignedIn && driveReadyRef.current ? 'Saving to Drive...' : 'Saved locally');
    setNotice({text: 'Note saved.', tone: 'info'});
  };

  const handleRequestDelete = (node: CodexNode) => {
    const isFolder = node.type === 'folder';
    setPendingConfirm({
      title: `Delete "${node.name}"?`,
      description: isFolder
        ? 'This folder and every note inside it will be removed from this book.'
        : 'This note will be permanently removed from this book.',
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: () => {
        const now = new Date().toISOString();
        updateActiveProject((proj) => {
          const nextNodes = deleteNodeById(proj.nodes, node.id);
          const stillExists = findFileById(nextNodes, proj.activeFile);
          return {
            ...proj,
            updatedAt: now,
            nodes: nextNodes,
            activeFile: stillExists ? proj.activeFile : findFirstFileId(nextNodes),
          };
        });
        setPendingConfirm(null);
      },
    });
  };

  const handleToggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleSetTheme = (theme: ThemeMode) => {
    setState((prev) => ({...prev, theme}));
  };

  const handleChangeWallpapers = (next: WallpaperPreferences) => {
    setState((prev) => ({...prev, wallpapers: next}));
  };

  const handleExportBackup = () => {
    const dictList = loadDictionaryStore().dictionaries;
    const backupPayload =
      dictList.length > 0 ? {...state, worldDictionaries: dictList} : state;
    const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `author-hub-2-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNotice({
      text:
        dictList.length > 0
          ? `Backup downloaded (including ${dictList.length} ${dictList.length === 1 ? 'dictionary' : 'dictionaries'}).`
          : 'Backup downloaded as JSON.',
      tone: 'info',
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();

      // 1) Single-book JSON (.authorbook.json) — safely adds as a NEW book without overwriting account data!
      const singleBundle = parseSingleBookBundle(
        text,
        state.projects.map((p) => p.title)
      );
      if (singleBundle) {
        const singleBook = singleBundle.project;
        const addedDicts = singleBundle.dictionaries
          ? mergeImportedDictionariesForProject(singleBundle.dictionaries, singleBook.id)
          : 0;
        setState((prev) => ({
          ...prev,
          projects: [singleBook, ...prev.projects],
          activeProjectId: singleBook.id,
        }));
        setNotice({
          text:
            addedDicts > 0
              ? `Imported "${singleBook.title}" with ${addedDicts} ${addedDicts === 1 ? 'dictionary' : 'dictionaries'}. Your existing books are untouched!`
              : `Imported "${singleBook.title}" as a new book. Your existing books are untouched!`,
          tone: 'info',
        });
        return;
      }

      // 2) Reader-Only Snapshot (.authorread.json) — opens directly in read-only preview!
      const readerSnap = parseReaderSnapshotJson(text);
      if (readerSnap) {
        setSharedReaderPayload(readerSnap);
        setNotice({text: `Opened read-only preview of "${readerSnap.title}".`, tone: 'info'});
        return;
      }

      // 3) Full library backup JSON — confirm before replacing
      const parsed = parseImportedState(text);
      if (!parsed) {
        setNotice({
          text: 'That file is not a valid Author Hub backup, book export, or reader preview file.',
          tone: 'error',
        });
        return;
      }
      let backupDicts: unknown[] | undefined;
      try {
        const raw = JSON.parse(text) as {worldDictionaries?: unknown};
        if (Array.isArray(raw?.worldDictionaries)) {
          backupDicts = raw.worldDictionaries;
        }
      } catch {
        // Ignore optional field error
      }
      setPendingConfirm({
        title: 'Import full backup file?',
        description: `Replacing your current library with "${file.name}" will overwrite your local books, characters, and notes${
          backupDicts && backupDicts.length > 0
            ? ` (and restore ${backupDicts.length} world ${backupDicts.length === 1 ? 'dictionary' : 'dictionaries'})`
            : ''
        }.`,
        confirmLabel: 'Import & Replace',
        destructive: true,
        onConfirm: () => {
          setState(parsed);
          if (backupDicts) {
            replaceDictionaryStoreFromBackup(backupDicts);
          }
          setPendingConfirm(null);
          setNotice({text: 'Backup imported successfully.', tone: 'info'});
        },
      });
    } catch {
      setNotice({text: 'Could not read that file.', tone: 'error'});
    }
  };

  const handleGoogleSignOut = () => {
    driveReadyRef.current = false;
    skipNextDrivePushRef.current = false;
    if (driveTimeoutRef.current !== null) {
      window.clearTimeout(driveTimeoutRef.current);
    }
    disconnectGoogleDrive();
    setDriveSignedIn(false);
    setDriveNeedsResume(false);
    setDriveStatus('Not connected to Google Drive');
    setSaveLabel('Saved locally');
  };

  const handleGoogleAuthClick = async () => {
    if (!driveConfigured) {
      setNotice({
        text: 'To enable Google Drive sync for users after porting to GitHub, set VITE_GOOGLE_CLIENT_ID in your deployment environment.',
        tone: 'info',
      });
      return;
    }

    if (driveSignedIn) {
      handleGoogleSignOut();
      return;
    }

    const isResuming = driveNeedsResume;
    setDriveBusy(true);
    setDriveStatus(isResuming ? 'Resuming Google Drive...' : 'Connecting to Google Drive...');
    try {
      await connectGoogleDrive({forceAccountPicker: !isResuming});
      driveReadyRef.current = false;
      setDriveSignedIn(true);
      setDriveNeedsResume(false);

      if (isResuming) {
        setDriveStatus('Checking Google Drive for newer edits...');
        await reconcileWithDrive({announceUpToDate: true});
        return;
      }

      await reconcileWithDrive({
        announceUpToDate: true,
        alwaysPromptIfRemoteExists: true,
      });
    } catch (err) {
      console.error('[DriveSync] Sign-in or initial sync failed:', err);
      const message = err instanceof Error ? err.message : 'Google Drive sign-in failed.';
      driveReadyRef.current = false;
      setDriveSignedIn(false);
      if (!isResuming) {
        setDriveStatus('Not connected to Google Drive');
      } else {
        setDriveStatus('Drive paused · Click Resume to sync');
      }
      setNotice({text: message, tone: 'error'});
    } finally {
      setDriveBusy(false);
    }
  };

  const handleManualDriveSync = async () => {
    if (!driveSignedIn || driveBusy) return;
    setDriveBusy(true);
    setDriveStatus('Checking Drive...');
    try {
      await reconcileWithDrive({announceUpToDate: true});
    } catch (err) {
      console.error('[DriveSync] Manual sync failed:', err);
      const message = err instanceof Error ? err.message : 'Drive sync failed.';
      setDriveStatus('Drive sync error');
      setNotice({text: message, tone: 'error'});
    } finally {
      setDriveBusy(false);
    }
  };

  const handleCompareWithDrive = async () => {
    if (!driveSignedIn || driveBusy) return;
    setDriveBusy(true);
    setDriveStatus('Checking Drive...');
    try {
      await reconcileWithDrive({alwaysPromptIfRemoteExists: true, announceUpToDate: true});
    } catch (err) {
      console.error('[DriveSync] Version comparison failed:', err);
      const message = err instanceof Error ? err.message : 'Could not compare with Google Drive.';
      setDriveStatus('Drive sync error');
      setNotice({text: message, tone: 'error'});
    } finally {
      setDriveBusy(false);
    }
  };

  const handleSaveCloudSnapshot = async () => {
    if (!driveSignedIn) return;
    try {
      await saveDriveSnapshot(undefined, latestStateRef.current, loadDictionaryStore().dictionaries);
      setNotice({text: 'Saved a new cloud snapshot to Google Drive.', tone: 'info'});
    } catch (err) {
      console.error('[DriveSync] Cloud snapshot failed:', err);
      const message = err instanceof Error ? err.message : 'Could not save cloud snapshot.';
      setNotice({text: message, tone: 'error'});
      throw err;
    }
  };

  const handleRestoreCloudSnapshot = async (snapshot: DriveSnapshotInfo) => {
    if (!driveSignedIn) return;
    setDriveBusy(true);
    setDriveStatus('Restoring snapshot...');
    try {
      const restored = await restoreDriveSnapshot(snapshot.id);
      skipNextDrivePushRef.current = true;
      driveReadyRef.current = true;
      recordDriveSyncTime();
      setDriveConflict(null);
      setState(restored.state);
      if (restored.worldDictionaries) {
        replaceDictionaryStoreFromBackup(restored.worldDictionaries);
      }
      const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
      setDriveStatus(`Synced · ${time}`);
      setSaveLabel('Saved locally');
      setNotice({text: 'Restored cloud snapshot onto this device.', tone: 'info'});
    } catch (err) {
      console.error('[DriveSync] Snapshot restore failed:', err);
      const message = err instanceof Error ? err.message : 'Could not restore cloud snapshot.';
      setDriveStatus('Drive sync error');
      setNotice({text: message, tone: 'error'});
      throw err;
    } finally {
      setDriveBusy(false);
    }
  };

  const quickCommands = useMemo<QuickCommand[]>(() => {
    if (!activeProject) return [];
    const list: QuickCommand[] = [
      {
        id: 'reader-mode',
        label: 'Open Reader Mode',
        subtitle: 'Read your book like a finished copy',
        keywords: 'read preview book ebook paper',
        accent: '#007AFF',
        onRun: () => setReaderModeOpen(true),
      },
      {
        id: 'toggle-theme',
        label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Toggle appearance theme',
        keywords: 'theme dark light appearance mode',
        accent: '#6366F1',
        onRun: handleToggleTheme,
      },
      {
        id: 'wpm-toggle',
        label: !wpmSession
          ? 'Start WPM Tracker'
          : wpmSession.status === 'paused'
            ? 'Resume WPM Tracker'
            : 'Pause WPM Tracker',
        subtitle: 'Track live typing speed and words written',
        shortcut: 'Alt+Shift+W',
        keywords: 'wpm speed timer sprint words',
        accent: '#0EA5E9',
        onRun: () => {
          if (wpmTrackerRef.current) handleTogglePauseWpm();
          else handleStartWpm();
        },
      },
    ];
    if (wpmSession) {
      list.push({
        id: 'wpm-stop',
        label: 'Stop WPM Session',
        subtitle: 'Save and finish your active writing sprint',
        shortcut: 'Alt+Shift+S',
        keywords: 'wpm stop end finish save session',
        accent: '#EF4444',
        onRun: handleStopWpm,
      });
    }
    list.push(
      {
        id: 'new-note',
        label: 'New Chapter / Note',
        subtitle: 'Create a blank note in the book outline',
        keywords: 'new create add chapter scene note file',
        accent: '#10B981',
        onRun: () => {
          setWorkspaceSection('notes');
          handleCreateNote(null);
        },
      },
      {
        id: 'focus-mode',
        label: focusMode ? 'Exit Focus Mode' : 'Enter Focus Mode',
        subtitle: 'Distraction-free full-screen drafting',
        shortcut: '⌘⇧F',
        keywords: 'focus zen distraction free fullscreen',
        accent: '#8B5CF6',
        onRun: () => {
          if (activeFile) {
            setWorkspaceSection('notes');
            setFocusMode((prev) => !prev);
          } else {
            setNotice({text: 'Open a note first to enter Focus Mode.', tone: 'info'});
          }
        },
      },
      {
        id: 'search-replace',
        label: 'Book Find & Replace',
        subtitle: 'Search and replace across every chapter',
        shortcut: '⌘⇧H',
        keywords: 'find replace search book global',
        accent: '#0284C7',
        onRun: () => setSearchReplaceOpen(true),
      },
      {
        id: 'diagnostics',
        label: 'Readability & Continuity Checker',
        subtitle: 'Syllable score, pacing, adverbs, and plot checks',
        keywords: 'readability syllable flesch continuity check audit lint',
        accent: '#10B981',
        onRun: () => setDiagnosticsOpen(true),
      },
      {
        id: 'series-bible',
        label: 'Open Series Bible',
        subtitle: 'Auto-sync characters, lore, calendars, maps, and timelines across linked books',
        keywords: 'series bible shared canon worldbuilding sync trilogy books',
        accent: '#007AFF',
        onRun: () => handleOpenSeriesBible(activeProject.id),
      },
      {
        id: 'scratchpad',
        label: scratchpadOpen ? 'Close Scratchpad' : 'Open Scratchpad',
        subtitle: 'Quick floating drawer for stray ideas',
        shortcut: '⌘⇧J',
        keywords: 'scratchpad notes ideas drawer',
        accent: '#F59E0B',
        onRun: () => setScratchpadOpen((prev) => !prev),
      },
      {
        id: 'compile',
        label: 'Compile Manuscript',
        subtitle: 'Export your book as a formatted manuscript',
        keywords: 'compile export manuscript pdf html markdown epub',
        accent: '#EC4899',
        onRun: () => setCompileModalOpen(true),
      },
      {
        id: 'share-book',
        label: 'Share & Export Book',
        subtitle: 'Create a Reader-Only link or single-book JSON file',
        keywords: 'share link reader only preview export book json friend',
        accent: '#007AFF',
        onRun: () => {
          if (activeProject) setShareBookProjectId(activeProject.id);
        },
      },
      {
        id: 'backups',
        label: 'Safety Backups',
        subtitle: 'View and restore rolling automatic backups',
        keywords: 'backup restore safety snapshot history',
        accent: '#14B8A6',
        onRun: () => setBackupsOpen(true),
      },
      {
        id: 'export-json',
        label: 'Export JSON Backup',
        subtitle: 'Download a full copy of your library',
        keywords: 'export download json save backup',
        accent: '#64748B',
        onRun: handleExportBackup,
      },
      {
        id: 'shortcuts',
        label: 'Help & Keyboard Guide',
        subtitle: 'Browse capabilities, tips, and shortcuts',
        shortcut: '?',
        keywords: 'help guide shortcuts manual tips capabilities',
        accent: '#6366F1',
        onRun: () => setShortcutsOpen(true),
      },
      {
        id: 'break-timer',
        label: 'Break Timer Settings',
        subtitle: 'Configure sedentary reminders, alarms, flash & lock',
        keywords: 'break timer sedentary move walk stretch alarm lock health',
        accent: '#10B981',
        onRun: () => setBreakTimerOpen(true),
      },
      {
        id: 'break-now',
        label: 'Take a Break Now',
        subtitle: 'Start your movement break screen immediately',
        keywords: 'break now rest stretch pause lock',
        accent: '#10B981',
        onRun: () => triggerBreak('Manual Break'),
      },
      {
        id: 'ws-notes',
        label: 'Go to Notes & Chapters',
        subtitle: 'Switch workspace to Manuscript Editor',
        keywords: 'workspace go switch notes chapters editor',
        onRun: () => setWorkspaceSection('notes'),
      },
      {
        id: 'ws-characters',
        label: 'Go to Characters',
        subtitle: 'Switch workspace to Character Directory',
        keywords: 'workspace go switch characters cast bios',
        onRun: () => setWorkspaceSection('characters'),
      },
      {
        id: 'ws-timelines',
        label: 'Go to Timelines',
        subtitle: 'Switch workspace to Chronology & Swimlanes',
        keywords: 'workspace go switch timelines events swimlanes',
        onRun: () => setWorkspaceSection('timelines'),
      },
      {
        id: 'ws-mindmaps',
        label: 'Go to Mind Maps',
        subtitle: 'Switch workspace to Visual Node Maps',
        keywords: 'workspace go switch mind map nodes brainstorm',
        onRun: () => setWorkspaceSection('mindmaps'),
      },
      {
        id: 'ws-maps',
        label: 'Go to Maps',
        subtitle: 'Switch workspace to World & Sub-Maps',
        keywords: 'workspace go switch maps pins travel submap',
        onRun: () => setWorkspaceSection('maps'),
      },
      {
        id: 'ws-codex',
        label: 'Go to World DB',
        subtitle: 'Switch workspace to Lore, Factions & Items',
        keywords: 'workspace go switch world codex lore wiki factions items',
        onRun: () => {
          setCodexInitialTab('codex');
          setWorkspaceSection('codex');
        },
      },
      {
        id: 'ws-dictionaries',
        label: 'Go to World Dictionaries',
        subtitle: 'Languages, vocabulary, grammar rules & phrasebooks',
        keywords: 'workspace go switch dictionary dictionaries language conlang words rules lexicon translator',
        onRun: () => {
          setCodexInitialTab('dictionaries');
          setWorkspaceSection('codex');
        },
      },
      {
        id: 'ws-generators',
        label: 'Go to Generators',
        subtitle: 'Switch workspace to Markov & Spark Generators',
        keywords: 'workspace go switch generators names prompts markov',
        onRun: () => setWorkspaceSection('generators'),
      },
      {
        id: 'ws-stats',
        label: 'Go to Writing Stats',
        subtitle: 'Switch workspace to WPM & Goal Tracking',
        keywords: 'workspace go switch stats analytics goals wpm',
        onRun: () => setWorkspaceSection('stats'),
      }
    );
    return list;
  }, [activeProject, activeFile, isDark, wpmSession, focusMode, scratchpadOpen, triggerBreak]);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden text-zinc-900 dark:text-zinc-100">
      {/* Hidden shared backup file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleImportFile}
      />

      {/* Crossfading ambient wallpapers behind the WebGL2 glass stage */}
      <img
        src={wallpapers.light}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        style={getImageFrameStyle(wallpapers.lightFrame)}
        className={`pointer-events-none absolute inset-0 z-0 h-full w-full select-none object-cover transition-opacity duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isDark ? 'opacity-0' : 'opacity-100'
        }`}
      />
      <img
        src={wallpapers.dark}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        style={getImageFrameStyle(wallpapers.darkFrame)}
        className={`pointer-events-none absolute inset-0 z-0 h-full w-full select-none object-cover transition-opacity duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isDark ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Shared WebGL2 Liquid Glass workspace container */}
      <div
        ref={glassRootRef}
        className="relative z-10 flex h-full w-full p-2 sm:p-3"
        style={{
          paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        }}
      >
        {!activeProject ? (
          <Dashboard
            projects={state.projects}
            isDark={isDark}
            driveSignedIn={driveSignedIn}
            driveBusy={driveBusy}
            driveStatus={driveStatus}
            onOpenProject={handleOpenProject}
            onCreateProject={() => setProjectModal({open: true, mode: 'create', target: null})}
            onEditProject={(project) =>
              setProjectModal({open: true, mode: 'edit', target: project})
            }
            onDuplicateProject={handleDuplicateProject}
            onShareProject={(project) => setShareBookProjectId(project.id)}
            onLinkSeries={(project) => setSeriesModalProjectId(project.id)}
            onTogglePinProject={handleTogglePinProject}
            onDeleteProject={handleRequestDeleteProject}
            onToggleTheme={handleToggleTheme}
            onOpenWallpaper={() => setWallpaperModalOpen(true)}
            onExportBackup={handleExportBackup}
            onTriggerImport={() => fileInputRef.current?.click()}
            onGoogleAuthClick={handleGoogleAuthClick}
            onManualDriveSync={handleManualDriveSync}
            onCompareDrive={handleCompareWithDrive}
            onSaveCloudSnapshot={handleSaveCloudSnapshot}
            onRestoreCloudSnapshot={handleRestoreCloudSnapshot}
            onOpenTemplates={() => setTemplatesModal({open: true, scope: 'book'})}
            onOpenSeriesBible={() => handleOpenSeriesBible()}
          />
        ) : (
          <>
            {/* Mobile tap-to-close backdrop for slide-over sidebar */}
            {sidebarOpen && !isFocusActive && (
              <div
                aria-hidden="true"
                onClick={() => setSidebarOpen(false)}
                className="animate-glass-backdrop fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px] md:hidden"
              />
            )}

            {/* Smoothly collapsible sidebar shell */}
            <div
              className="sidebar-shell"
              data-open={sidebarOpen && !isFocusActive ? 'true' : 'false'}
              aria-hidden={!sidebarOpen || isFocusActive}
              inert={!sidebarOpen || isFocusActive}
            >
              <aside
                data-lg-surface
                className="glass-panel sidebar-panel flex min-h-0 flex-col overflow-hidden"
                aria-label="Workspace navigation"
              >
                {/* Brand / Back to Library header */}
                <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/40 px-3 dark:border-white/10">
                  <button
                    type="button"
                    onClick={handleBackToDashboard}
                    title="Back to Library"
                    className="tree-row flex min-w-0 flex-1 items-center gap-2 px-1.5 py-1 text-left"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-zinc-600 dark:text-zinc-300" />
                    <ProjectCover
                      title={activeProject.title}
                      coverUrl={activeProject.coverUrl}
                      accentColor={activeProject.accentColor}
                      compact
                      className="h-8 w-6 shrink-0 rounded-md shadow-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <h1
                        className="truncate text-[14px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50"
                        style={{fontFamily: 'var(--font-display)'}}
                      >
                        {activeProject.title}
                      </h1>
                      <span className="block truncate text-[10.5px] leading-tight text-zinc-500 dark:text-zinc-400">
                        All books
                      </span>
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenSeriesBible(activeProject.id)}
                      title="Series Bible — auto-sync characters, lore, calendars, maps, and timelines across linked books"
                      aria-label="Open Series Bible"
                      className={`glass-icon-btn h-8 w-8 shrink-0 ${
                        (activeProject.linkedProjectIds?.length ?? 0) > 0
                          ? '!text-emerald-600 dark:!text-emerald-400'
                          : ''
                      }`}
                    >
                      <BookMarked className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSeriesModalProjectId(activeProject.id)}
                      title="Series & linked books — carry over notes, characters, maps, and lore"
                      aria-label="Series and linked books"
                      className={`glass-icon-btn h-8 w-8 shrink-0 ${
                        (activeProject.linkedProjectIds?.length ?? 0) > 0
                          ? '!text-[#0058B8] dark:!text-[#5AC8FA]'
                          : ''
                      }`}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSidebarOpen(false)}
                      title="Collapse sidebar"
                      aria-label="Collapse sidebar"
                      className="glass-icon-btn h-8 w-8 shrink-0"
                    >
                      <PanelLeftClose className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 8-Icon Section Switcher: Notes | Characters | Timelines | Mind Map | Maps | Generators | World DB | Stats */}
                <div className="shrink-0 px-3 pt-3">
                  <div
                    role="tablist"
                    aria-label="Workspace sections"
                    className="grid grid-cols-8 gap-0.5 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.07]"
                  >
                    {(
                      [
                        {id: 'notes', label: 'Notes', Icon: BookOpen},
                        {id: 'characters', label: 'Characters', Icon: Users},
                        {id: 'timelines', label: 'Timelines', Icon: GitBranch},
                        {id: 'calendar', label: 'Calendar', Icon: CalendarDays},
                        {id: 'mindmaps', label: 'Mind Map', Icon: Share2},
                        {id: 'maps', label: 'Maps', Icon: MapIcon},
                        {id: 'generators', label: 'Generators', Icon: Dices},
                        {id: 'codex', label: 'World DB', Icon: FlaskConical},
                        {id: 'stats', label: 'Stats', Icon: Gauge},
                      ] as const
                    ).map(({id, label, Icon}) => {
                      const active = workspaceSection === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          aria-label={label}
                          title={label}
                          onClick={() => {
                            setWorkspaceSection(id);
                            setSearchQuery('');
                          }}
                          className={`flex h-8 items-center justify-center rounded-lg transition-all ${
                            active
                              ? 'bg-white/92 text-[#0058B8] shadow-sm dark:bg-white/18 dark:text-white'
                              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300/80 dark:hover:text-white'
                          }`}
                        >
                          <Icon className="h-[15px] w-[15px]" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Search + Quick Jump trigger */}
                <div className="shrink-0 px-3 pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <div className="relative min-w-0 flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500 dark:text-zinc-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                          workspaceSection === 'notes'
                            ? 'Search notes...'
                            : workspaceSection === 'characters'
                              ? 'Search characters...'
                              : workspaceSection === 'timelines'
                                ? 'Search timelines...'
                                : workspaceSection === 'calendar'
                                  ? 'Search calendars...'
                                  : workspaceSection === 'mindmaps'
                                  ? 'Search mind maps...'
                                  : workspaceSection === 'maps'
                                    ? 'Search maps...'
                                    : workspaceSection === 'generators'
                                      ? 'Generators'
                                      : workspaceSection === 'stats'
                                        ? 'Search sessions...'
                                        : 'Search world DB...'
                        }
                        aria-label="Search workspace"
                        className="glass-input w-full py-1.5 pl-8 pr-7 text-xs text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear search"
                          className="glass-icon-btn absolute right-1.5 top-1/2 h-5 w-5 -translate-y-1/2"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuickSwitcherOpen(true)}
                      title="Quick jump (Cmd/Ctrl+K)"
                      aria-label="Open quick switcher"
                      className="glass-btn h-8 shrink-0 px-2 text-[10.5px] font-medium text-zinc-600 dark:text-zinc-300"
                    >
                      ⌘K
                    </button>
                  </div>
                </div>

                {/* Active sidebar list */}
                {workspaceSection === 'notes' ? (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2.5 py-3">
                    <div className="mb-1.5 flex items-center justify-between px-2">
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300/80">
                        Notes
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {totals.notes}
                        </span>
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleCreateFolder(null)}
                          title="New folder"
                          aria-label="New folder"
                          className="glass-icon-btn h-7 w-7"
                        >
                          <FolderPlus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCreateNote(null)}
                          title="New note"
                          aria-label="New note"
                          className="glass-icon-btn h-7 w-7"
                        >
                          <FilePlus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto px-0.5">
                      <FileTree
                        nodes={visibleNodes}
                        activeFileId={activeProject.activeFile}
                        dragDisabled={searchQuery.trim().length > 0}
                        onSelectFile={handleSelectFile}
                        onToggleFolder={handleToggleFolder}
                        onCreateNote={handleCreateNote}
                        onCreateFolder={handleCreateFolder}
                        onRenameNode={handleRenameNode}
                        onRequestDelete={handleRequestDelete}
                        onMoveNode={handleMoveNode}
                        onMoveNodeToRoot={handleMoveNodeToRoot}
                      />
                    </div>
                  </div>
                ) : workspaceSection === 'characters' ? (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2.5 py-3">
                    <div className="mb-1.5 flex items-center justify-between px-2">
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300/80">
                        Cast
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {activeCharacters.length}
                        </span>
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setTemplatesModal({open: true, scope: 'character'})}
                          title="New character from template"
                          aria-label="New character from template"
                          className="glass-icon-btn h-7 w-7"
                        >
                          <LayoutTemplate className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCharacterModal({open: true, mode: 'create', target: null})
                          }
                          title="New character"
                          aria-label="New character"
                          className="glass-icon-btn h-7 w-7"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto px-0.5">
                      {filteredSidebarCharacters.length === 0 ? (
                        <div className="px-3 py-8 text-center text-xs leading-relaxed text-zinc-600/85 dark:text-zinc-300/75">
                          No characters yet. Click + to add one.
                        </div>
                      ) : (
                        <ul className="space-y-0.5">
                          {filteredSidebarCharacters.map((c) => {
                            const active = selectedCharacterId === c.id;
                            return (
                              <li key={c.id}>
                                <button
                                  type="button"
                                  data-active={active ? 'true' : 'false'}
                                  onClick={() => setSelectedCharacterId(c.id)}
                                  className={`tree-row flex w-full items-center gap-2.5 px-2 py-1.5 text-left text-[13px] ${
                                    active
                                      ? 'font-medium text-[#0058B8] dark:text-white'
                                      : 'text-zinc-800/90 dark:text-zinc-200/90'
                                  }`}
                                >
                                  <CharacterAvatar
                                    name={c.name}
                                    avatarUrl={c.avatarUrl}
                                    accentColor={c.accentColor}
                                    className="h-6 w-6 shrink-0 rounded-full"
                                    textClassName="text-[10px]"
                                  />
                                  <span className="truncate flex-1">{c.name}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : workspaceSection === 'timelines' ? (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2.5 py-3">
                    <div className="mb-1.5 flex items-center justify-between px-2">
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300/80">
                        Timelines
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {activeTimelines.length}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setNewTimelineModalOpen(true)}
                        title="New timeline"
                        aria-label="New timeline"
                        className="glass-icon-btn h-7 w-7"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto px-0.5">
                      {filteredSidebarTimelines.length === 0 ? (
                        <div className="px-3 py-8 text-center text-xs leading-relaxed text-zinc-600/85 dark:text-zinc-300/75">
                          No timelines yet. Click + to create one.
                        </div>
                      ) : (
                        <ul className="space-y-0.5">
                          {filteredSidebarTimelines.map((tl) => {
                            const active = activeTimeline?.id === tl.id;
                            return (
                              <li key={tl.id}>
                                <button
                                  type="button"
                                  data-active={active ? 'true' : 'false'}
                                  onClick={() => setActiveTimelineId(tl.id)}
                                  className={`tree-row flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-[13px] ${
                                    active
                                      ? 'font-medium text-[#0058B8] dark:text-white'
                                      : 'text-zinc-800/90 dark:text-zinc-200/90'
                                  }`}
                                >
                                  <span className="flex min-w-0 items-center gap-2">
                                    <GitBranch className="h-3.5 w-3.5 shrink-0 opacity-70" />
                                    <span className="truncate">{tl.name}</span>
                                  </span>
                                  <span className="shrink-0 text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                                    {tl.events.length}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : workspaceSection === 'calendar' ? (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2.5 py-3">
                    <div className="mb-1.5 flex items-center justify-between px-2">
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300/80">
                        Calendars
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {activeCalendars.length}
                        </span>
                      </span>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-0.5">
                      {activeCalendars.length === 0 ? (
                        <div className="px-3 py-8 text-center text-xs leading-relaxed text-zinc-600/85 dark:text-zinc-300/75">
                          Pick a template in the main panel to create your first custom calendar.
                        </div>
                      ) : (
                        <ul className="space-y-0.5">
                          {activeCalendars
                            .filter((c) =>
                              searchQuery.trim()
                                ? c.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
                                : true
                            )
                            .map((cal) => {
                              const active =
                                (activeCalendarId ??
                                  activeCalendars.find((x) => x.isDefault)?.id ??
                                  activeCalendars[0]?.id) === cal.id;
                              return (
                                <li key={cal.id}>
                                  <button
                                    type="button"
                                    data-active={active ? 'true' : 'false'}
                                    onClick={() => setActiveCalendarId(cal.id)}
                                    className={`tree-row flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-[13px] ${
                                      active
                                        ? 'font-medium text-[#0058B8] dark:text-white'
                                        : 'text-zinc-800/90 dark:text-zinc-200/90'
                                    }`}
                                  >
                                    <span className="flex min-w-0 items-center gap-2">
                                      <CalendarDays className="h-3.5 w-3.5 shrink-0 opacity-70" />
                                      <span className="truncate">{cal.name}</span>
                                    </span>
                                    <span className="shrink-0 text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                                      {cal.eras.length}e
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : workspaceSection === 'mindmaps' ? (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2.5 py-3">
                    <div className="mb-1.5 flex items-center justify-between px-2">
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300/80">
                        Mind Maps
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {activeMindMaps.length}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCreateMindMap(`Story Web ${activeMindMaps.length + 1}`)}
                        title="New mind map"
                        aria-label="New mind map"
                        className="glass-icon-btn h-7 w-7"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-0.5">
                      {filteredSidebarMindMaps.length === 0 ? (
                        <div className="px-3 py-8 text-center text-xs leading-relaxed text-zinc-600/85 dark:text-zinc-300/75">
                          No mind maps yet. Click + to create one.
                        </div>
                      ) : (
                        <ul className="space-y-0.5">
                          {filteredSidebarMindMaps.map((mm) => {
                            const active = activeMindMap?.id === mm.id;
                            return (
                              <li key={mm.id}>
                                <button
                                  type="button"
                                  data-active={active ? 'true' : 'false'}
                                  onClick={() => setActiveMindMapId(mm.id)}
                                  className={`tree-row flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-[13px] ${
                                    active
                                      ? 'font-medium text-[#0058B8] dark:text-white'
                                      : 'text-zinc-800/90 dark:text-zinc-200/90'
                                  }`}
                                >
                                  <span className="flex min-w-0 items-center gap-2">
                                    <Share2 className="h-3.5 w-3.5 shrink-0 opacity-70" />
                                    <span className="truncate">{mm.name}</span>
                                  </span>
                                  <span className="shrink-0 text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                                    {mm.nodes.length}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : workspaceSection === 'maps' ? (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2.5 py-3">
                    <div className="mb-1.5 flex items-center justify-between px-2">
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300/80">
                        Maps
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {activeMaps.length}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveMapId(null)}
                        title="Open Map Library"
                        aria-label="Open Map Library"
                        className="glass-icon-btn h-7 w-7"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-0.5">
                      {filteredSidebarMaps.length === 0 ? (
                        <div className="px-3 py-8 text-center text-xs leading-relaxed text-zinc-600/85 dark:text-zinc-300/75">
                          No maps yet. Upload a map or use the starter parchment map.
                        </div>
                      ) : (
                        <ul className="space-y-0.5">
                          {filteredSidebarMaps.map((mp) => {
                            const active = activeMap?.id === mp.id;
                            return (
                              <li key={mp.id}>
                                <button
                                  type="button"
                                  data-active={active ? 'true' : 'false'}
                                  onClick={() => setActiveMapId(mp.id)}
                                  className={`tree-row flex w-full items-center gap-2 px-2 py-1.5 text-left text-[13px] ${
                                    active
                                      ? 'font-medium text-[#0058B8] dark:text-white'
                                      : 'text-zinc-800/90 dark:text-zinc-200/90'
                                  }`}
                                >
                                  <img
                                    src={mp.imageUrl}
                                    alt=""
                                    className="h-6 w-8 shrink-0 rounded object-cover opacity-90"
                                  />
                                  <span className="truncate flex-1">{mp.name}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                ) : workspaceSection === 'generators' ? (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2.5 py-3">
                    <div className="mb-1.5 flex items-center justify-between px-2">
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300/80">
                        Generators
                      </span>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-0.5">
                      <ul className="space-y-0.5">
                        {(
                          [
                            {id: 'markov', label: 'Names'},
                            {id: 'places', label: 'Places'},
                            {id: 'fauna', label: 'Nature'},
                            {id: 'materials', label: 'Materials'},
                            {id: 'scenes', label: 'Scenes & Prompts'},
                            {id: 'factions', label: 'Factions & Guilds'},
                            {id: 'relics', label: 'Relics & Spells'},
                            {id: 'twists', label: 'Plot Twists'},
                            {id: 'sensory', label: 'Sensory'},
                            {id: 'characters', label: 'Character Sparks'},
                            {id: 'world', label: 'World Sparks'},
                            {id: 'saved', label: `Saved · ${activeSavedIdeas.length}`},
                          ] as const
                        ).map((item) => {
                          const active = generatorTab === item.id;
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                data-active={active ? 'true' : 'false'}
                                onClick={() => setGeneratorTab(item.id)}
                                className={`tree-row flex w-full items-center gap-2 px-2.5 py-2 text-left text-[13px] ${
                                  active
                                    ? 'font-medium text-[#0058B8] dark:text-white'
                                    : 'text-zinc-800/90 dark:text-zinc-200/90'
                                }`}
                              >
                                <Dices className="h-3.5 w-3.5 shrink-0 opacity-70" />
                                <span className="truncate">{item.label}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                ) : workspaceSection === 'stats' ? (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2.5 py-3">
                    <div className="mb-2 flex items-center justify-between px-2">
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300/80">
                        Writing Stats
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {overallWritingStats.count}
                        </span>
                      </span>
                    </div>
                    <div className="space-y-2 px-1">
                      <div className="rounded-xl bg-zinc-900/[0.04] p-3 dark:bg-white/[0.05]">
                        <div className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
                          Overall Avg WPM
                        </div>
                        <div
                          className="mt-0.5 text-xl font-semibold tabular-nums text-[#0058B8] dark:text-[#5AC8FA]"
                          style={{fontFamily: 'var(--font-display)'}}
                        >
                          {overallWritingStats.avgWpm.toFixed(1)}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-xl bg-zinc-900/[0.04] p-2.5 dark:bg-white/[0.05]">
                          <div className="text-[10px] text-zinc-500 dark:text-zinc-400">Words</div>
                          <div className="mt-0.5 text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {overallWritingStats.totalWords.toLocaleString()}
                          </div>
                        </div>
                        <div className="rounded-xl bg-zinc-900/[0.04] p-2.5 dark:bg-white/[0.05]">
                          <div className="text-[10px] text-zinc-500 dark:text-zinc-400">Time</div>
                          <div className="mt-0.5 text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatDurationCompact(overallWritingStats.totalSec)}
                          </div>
                        </div>
                      </div>
                      {wpmLiveSummary && (
                        <div className="rounded-xl border border-[#007AFF]/25 bg-[#007AFF]/[0.07] p-2.5 text-[11px] dark:border-[#5AC8FA]/25 dark:bg-[#0A84FF]/[0.12]">
                          <div className="flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-50">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                wpmLiveSummary.status === 'typing'
                                  ? 'animate-pulse bg-emerald-500'
                                  : wpmLiveSummary.status === 'waiting'
                                    ? 'bg-sky-500'
                                    : 'bg-amber-500'
                              }`}
                            />
                            <span className="truncate">
                              {wpmLiveSummary.status === 'waiting'
                                ? 'Ready to type'
                                : wpmLiveSummary.status === 'idle'
                                  ? 'Idle'
                                  : wpmLiveSummary.paused
                                    ? 'Paused'
                                    : 'Typing'}{' '}
                              · {formatClockTimer(wpmLiveSummary.elapsedSec)}
                            </span>
                          </div>
                          <div className="mt-1 tabular-nums text-zinc-600 dark:text-zinc-300/80">
                            {wpmLiveSummary.wordsWritten >= 0 ? '+' : ''}
                            {wpmLiveSummary.wordsWritten} w ·{' '}
                            {wpmLiveSummary.elapsedSec >= 2
                              ? `${wpmLiveSummary.wpm.toFixed(1)} WPM`
                              : '— WPM'}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2.5 py-3">
                    <div className="mb-1.5 flex items-center justify-between px-2">
                      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300/80">
                        World DB
                        <span className="ml-1.5 tabular-nums text-zinc-500 dark:text-zinc-400">
                          · {activeWorldEntries.length}
                        </span>
                      </span>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto px-0.5">
                      {filteredSidebarWorldEntries.length === 0 ? (
                        <div className="px-3 py-8 text-center text-xs leading-relaxed text-zinc-600/85 dark:text-zinc-300/75">
                          No entries yet. Add species, materials, spells, or places from the stage.
                        </div>
                      ) : (
                        <ul className="space-y-0.5">
                          {filteredSidebarWorldEntries.map((entry) => (
                            <li key={entry.id}>
                              <button
                                type="button"
                                onClick={() => handleOpenWorldEntry(entry.id)}
                                className="tree-row flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[13px] text-zinc-800/90 dark:text-zinc-200/90"
                              >
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{backgroundColor: entry.color || '#2e6a50'}}
                                />
                                <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                                <span className="shrink-0 text-[10.5px] capitalize text-zinc-500 dark:text-zinc-400">
                                  {entry.kind}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}

                {/* Footer controls */}
                <div className="shrink-0 space-y-2.5 border-t border-white/40 p-3 dark:border-white/10">
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="glass-btn flex-1 px-2 py-1.5 text-xs font-medium"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="glass-btn flex-1 px-2 py-1.5 text-xs font-medium"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Import
                    </button>
                    <button
                      type="button"
                      onClick={() => setBackupsOpen(true)}
                      title="Rolling safety backups & restore points"
                      aria-label="Open safety backups"
                      className="glass-btn px-2 py-1.5 text-xs font-medium"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    </button>
                  </div>

                  <div className="flex justify-center">
                    <DriveSyncStatusPopover
                      statusLabel={driveStatus}
                      connected={driveSignedIn}
                      syncing={driveBusy}
                      hasError={/fail|error|couldn't|could not/i.test(driveStatus)}
                      projects={state.projects}
                      onSyncNow={driveSignedIn ? handleManualDriveSync : undefined}
                      onCompareDrive={driveSignedIn ? handleCompareWithDrive : undefined}
                      onSaveCloudSnapshot={driveSignedIn ? handleSaveCloudSnapshot : undefined}
                      onRestoreCloudSnapshot={driveSignedIn ? handleRestoreCloudSnapshot : undefined}
                      onExportBackup={handleExportBackup}
                      placement="top"
                      variant="sidebar"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleGoogleAuthClick}
                      disabled={driveBusy}
                      className="glass-btn-primary min-w-0 flex-1 truncate px-3 py-2 text-xs font-medium"
                    >
                      {driveBusy
                        ? 'Connecting...'
                        : driveSignedIn
                          ? 'Sign out'
                          : driveNeedsResume
                            ? 'Resume Drive'
                            : 'Sign in with Google'}
                    </button>
                    {driveNeedsResume && !driveSignedIn && !driveBusy && (
                      <button
                        type="button"
                        onClick={handleGoogleSignOut}
                        title="Sign out of Google Drive"
                        aria-label="Sign out of Google Drive"
                        className="glass-btn h-8 w-8 shrink-0 p-0 text-zinc-600 dark:text-zinc-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {driveSignedIn && (
                      <button
                        type="button"
                        onClick={handleManualDriveSync}
                        disabled={driveBusy}
                        title="Sync now"
                        aria-label="Sync now"
                        className="glass-btn h-8 w-8 shrink-0 p-0"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${driveBusy ? 'animate-spin' : ''}`} />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-1 border-t border-white/30 pt-2 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setScratchpadOpen((v) => !v)}
                      title="Global scratchpad (Ctrl/Cmd+Shift+J)"
                      aria-label="Toggle global scratchpad"
                      className={`glass-btn h-8 flex-1 p-0 ${
                        scratchpadOpen ? '!border-amber-500/60 !text-amber-600 dark:!text-amber-300' : ''
                      }`}
                    >
                      <NotebookPen className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setBreakTimerOpen(true)}
                      title={
                        breakSettings.enabled
                          ? `Break timer: ${
                              breakRuntime.paused
                                ? 'Paused'
                                : breakSettings.useTimeTrigger
                                  ? `${formatMmSs(breakRemainingSec)} left`
                                  : `${breakWordsDelta}/${breakSettings.wordThreshold} words`
                            }`
                          : 'Break timer'
                      }
                      aria-label="Break timer"
                      className={`glass-btn relative h-8 flex-1 p-0 ${
                        breakSettings.enabled
                          ? '!border-emerald-500/55 !text-emerald-600 dark:!text-emerald-300'
                          : ''
                      }`}
                    >
                      <Footprints className="h-3.5 w-3.5" />
                      {breakSettings.enabled && (
                        <span
                          className={`absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full ${
                            breakRuntime.paused ? 'bg-amber-400' : 'animate-pulse bg-emerald-500'
                          }`}
                        />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShortcutsOpen(true)}
                      title="Keyboard shortcuts & help (Shift+?)"
                      aria-label="Keyboard shortcuts"
                      className="glass-btn h-8 flex-1 p-0"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setWallpaperModalOpen(true)}
                      title="Background & appearance"
                      aria-label="Background and appearance"
                      className="glass-btn h-8 flex-1 p-0"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleTheme}
                      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                      className="glass-btn h-8 flex-1 p-0"
                    >
                      {isDark ? (
                        <Sun className="h-3.5 w-3.5" />
                      ) : (
                        <Moon className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </aside>
            </div>

            {/* Main workspace column smoothly expands as sidebar collapses */}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
              {/* Floating Liquid Glass Header Capsule */}
              {!isFocusActive && (
              <header
                data-lg-surface
                className="glass-panel glass-panel-pill animate-glass-panel flex h-14 min-w-0 shrink-0 items-center overflow-hidden px-3 sm:px-5"
              >
                <div
                  className="header-expand-slot"
                  data-open={!sidebarOpen ? 'true' : 'false'}
                  aria-hidden={sidebarOpen}
                  inert={sidebarOpen}
                >
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(true)}
                    title="Expand sidebar"
                    aria-label="Expand sidebar"
                    className="glass-icon-btn h-8 w-8 shrink-0"
                  >
                    <PanelLeftOpen className="h-4 w-4" />
                  </button>
                </div>

                {workspaceSection === 'notes' ? (
                  <>
                    <input
                      type="text"
                      value={activeFile?.name ?? ''}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      disabled={!activeFile}
                      placeholder="Select or create a note..."
                      aria-label="Note title"
                      className="min-w-0 flex-1 bg-transparent text-xl font-semibold tracking-tight text-zinc-900 placeholder:text-zinc-500 outline-none disabled:cursor-not-allowed dark:text-zinc-50 dark:placeholder:text-zinc-400"
                      style={{fontFamily: 'var(--font-display)'}}
                    />
                    <div className="ml-3 flex shrink-0 items-center gap-1.5 sm:gap-2">
                      {/* Active WPM tracker pill (shown only while running) */}
                      {wpmSession && wpmLiveSummary && (
                        <div
                          title={
                            wpmSession.status === 'waiting'
                              ? 'Timer will start automatically on your first keystroke'
                              : wpmSession.status === 'idle'
                                ? 'Auto-paused while idle (resumes when you type) · Now = last 10s active typing · Avg = overall session WPM'
                                : wpmSession.status === 'paused'
                                  ? 'Manually paused · Now = last 10s active typing · Avg = overall session WPM'
                                  : 'Now = real-time speed (last 10s active typing) · Avg = overall session WPM'
                          }
                          className="flex items-center gap-1.5 rounded-full border border-[#007AFF]/35 bg-[#007AFF]/[0.08] py-0.5 pl-2.5 pr-1 text-[11px] font-medium text-zinc-900 dark:border-[#5AC8FA]/35 dark:bg-[#0A84FF]/[0.15] dark:text-zinc-50"
                        >
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              wpmSession.status === 'typing'
                                ? 'animate-pulse bg-emerald-500'
                                : wpmSession.status === 'waiting'
                                  ? 'bg-sky-500'
                                  : 'bg-amber-500'
                            }`}
                          />
                          {wpmSession.status === 'waiting' ? (
                            <span className="text-zinc-600 dark:text-zinc-300">
                              Start typing…
                            </span>
                          ) : (
                            <>
                              <span className="tabular-nums">
                                {formatClockTimer(wpmSession.activeMs / 1000)}
                              </span>
                              {wpmSession.status === 'idle' && (
                                <span className="text-[10px] font-normal text-amber-700 dark:text-amber-300">
                                  Idle
                                </span>
                              )}
                              {wpmSession.noteHint && (
                                <span className="hidden text-[10px] font-normal text-zinc-500 md:inline dark:text-zinc-300/80">
                                  {wpmSession.noteHint}
                                </span>
                              )}
                              <span className="hidden tabular-nums text-zinc-500 md:inline dark:text-zinc-300/80">
                                {wpmLiveSummary.wordsWritten >= 0 ? '+' : ''}
                                {wpmLiveSummary.wordsWritten}w
                              </span>
                              <span
                                className={`inline-flex items-baseline gap-0.5 tabular-nums font-semibold ${
                                  wpmLiveSummary.currentReady
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-zinc-500 dark:text-zinc-400'
                                }`}
                              >
                                <span className="text-[9.5px] font-medium uppercase tracking-wide opacity-75">
                                  Now
                                </span>
                                {wpmLiveSummary.currentReady
                                  ? wpmLiveSummary.currentWpm.toFixed(0)
                                  : '—'}
                              </span>
                              <span className="text-zinc-400 dark:text-zinc-500">·</span>
                              <span className="inline-flex items-baseline gap-0.5 tabular-nums font-semibold text-[#0058B8] dark:text-[#5AC8FA]">
                                <span className="text-[9.5px] font-medium uppercase tracking-wide opacity-75">
                                  Avg
                                </span>
                                {wpmSession.activeMs >= WPM_MIN_ACTIVE_MS_FOR_DISPLAY
                                  ? `${wpmLiveSummary.wpm.toFixed(0)} WPM`
                                  : '— WPM'}
                              </span>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={handleTogglePauseWpm}
                            title={
                              wpmSession.status === 'paused'
                                ? 'Resume WPM tracker'
                                : 'Pause WPM tracker'
                            }
                            aria-label={
                              wpmSession.status === 'paused'
                                ? 'Resume WPM tracker'
                                : 'Pause WPM tracker'
                            }
                            className="flex h-5 w-5 items-center justify-center rounded-full text-zinc-700 transition hover:bg-zinc-900/10 dark:text-zinc-200 dark:hover:bg-white/15"
                          >
                            {wpmSession.status === 'paused' ? (
                              <Play className="h-3 w-3" />
                            ) : (
                              <Pause className="h-3 w-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={handleStopWpm}
                            title="Stop & save WPM session"
                            aria-label="Stop and save WPM session"
                            className="flex h-5 w-5 items-center justify-center rounded-full text-rose-600 transition hover:bg-rose-500/15 dark:text-rose-400"
                          >
                            <Square className="h-2.5 w-2.5 fill-current" />
                          </button>
                        </div>
                      )}

                      {/* Split-screen reference toggle */}
                      {activeFile && (
                        <button
                          type="button"
                          onClick={() => {
                            setSplitRefOpen((v) => !v);
                            if (!splitRefKey) {
                              const fallback =
                                allBookNotes.find((n) => n.id !== activeFile.id)?.id;
                              if (fallback) setSplitRefKey(`note:${fallback}`);
                              else if (activeCharacters[0]) setSplitRefKey(`char:${activeCharacters[0].id}`);
                              else if (activeWorldEntries[0]) setSplitRefKey(`world:${activeWorldEntries[0].id}`);
                            }
                          }}
                          title="Split-screen reference pane"
                          aria-label="Toggle split reference pane"
                          className={`glass-btn px-2 py-1 text-[11px] font-medium ${
                            splitRefOpen ? '!border-[#007AFF]/60 !text-[#0058B8] dark:!text-[#5AC8FA]' : ''
                          }`}
                        >
                          <Columns2 className="h-3.5 w-3.5" />
                        </button>
                      )}

                      {/* Comments toggle with badge */}
                      {activeFile && (
                        <button
                          type="button"
                          onClick={() => {
                            setCommentsOpen((prev) => !prev);
                            setSnapshotsOpen(false);
                          }}
                          title={commentsOpen ? 'Hide comments' : 'Show comments'}
                          aria-label={commentsOpen ? 'Hide comments' : 'Show comments'}
                          className={`glass-btn gap-1 px-2 py-1 text-[11px] font-medium tabular-nums ${
                            commentsOpen ? '!border-[#007AFF]/60 !text-[#0058B8] dark:!text-[#5AC8FA]' : ''
                          }`}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          {openCommentCount > 0 && <span>{openCommentCount}</span>}
                        </button>
                      )}

                      {/* Consolidated Tools dropdown menu */}
                      <button
                        ref={editorToolsBtnRef}
                        type="button"
                        onClick={() => {
                          if (editorToolsPos) {
                            setEditorToolsPos(null);
                            return;
                          }
                          const rect = editorToolsBtnRef.current?.getBoundingClientRect();
                          if (rect) {
                            setEditorToolsPos({
                              top: rect.bottom + 8,
                              right: Math.max(12, window.innerWidth - rect.right),
                            });
                          }
                        }}
                        aria-haspopup="menu"
                        aria-expanded={Boolean(editorToolsPos)}
                        title="More editor tools"
                        className={`glass-btn gap-1 px-2.5 py-1 text-[11px] font-medium ${
                          editorToolsPos ? '!border-[#007AFF]/60 !text-[#0058B8] dark:!text-[#5AC8FA]' : ''
                        }`}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Tools</span>
                        <ChevronDown className="h-3 w-3 opacity-70" />
                      </button>

                      {/* Compact save status */}
                      <span
                        title={saveLabel}
                        className="hidden items-center gap-1.5 whitespace-nowrap text-xs text-zinc-600/90 md:inline-flex dark:text-zinc-300/80"
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            saveLabel.toLowerCase().includes('full') ||
                            saveLabel.toLowerCase().includes('error')
                              ? 'bg-rose-500'
                              : saveLabel.toLowerCase().includes('sync') ||
                                  saveLabel.toLowerCase().includes('saving')
                                ? 'animate-pulse bg-amber-500'
                                : 'bg-emerald-500'
                          }`}
                        />
                        <span className="hidden lg:inline">{saveLabel}</span>
                      </span>
                    </div>
                  </>
                ) : workspaceSection === 'characters' ? (
                  <>
                    <h2
                      className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                      style={{fontFamily: 'var(--font-display)'}}
                    >
                      {selectedCharacter ? selectedCharacter.name : 'Character Directory'}
                    </h2>
                    <span className="ml-3 hidden whitespace-nowrap text-xs text-zinc-600/90 sm:inline dark:text-zinc-300/80">
                      {saveLabel}
                    </span>
                  </>
                ) : workspaceSection === 'timelines' ? (
                  <>
                    <h2
                      className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                      style={{fontFamily: 'var(--font-display)'}}
                    >
                      {activeTimeline ? activeTimeline.name : 'Timelines'}
                    </h2>
                    <span className="ml-3 hidden whitespace-nowrap text-xs text-zinc-600/90 sm:inline dark:text-zinc-300/80">
                      {saveLabel}
                    </span>
                  </>
                ) : workspaceSection === 'calendar' ? (
                  <>
                    <h2
                      className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                      style={{fontFamily: 'var(--font-display)'}}
                    >
                      {(activeCalendars.find((c) => c.id === activeCalendarId) ?? activeCalendars.find((c) => c.isDefault) ?? activeCalendars[0])?.name ?? 'Calendars'}
                    </h2>
                    <span className="ml-3 hidden whitespace-nowrap text-xs text-zinc-600/90 sm:inline dark:text-zinc-300/80">
                      {saveLabel}
                    </span>
                  </>
                ) : workspaceSection === 'mindmaps' ? (
                  <>
                    <h2
                      className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                      style={{fontFamily: 'var(--font-display)'}}
                    >
                      {activeMindMap ? activeMindMap.name : 'Mind Maps'}
                    </h2>
                    <span className="ml-3 hidden whitespace-nowrap text-xs text-zinc-600/90 sm:inline dark:text-zinc-300/80">
                      {saveLabel}
                    </span>
                  </>
                ) : workspaceSection === 'maps' ? (
                  <>
                    <h2
                      className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                      style={{fontFamily: 'var(--font-display)'}}
                    >
                      {activeMap ? activeMap.name : 'Map Library'}
                    </h2>
                    <span className="ml-3 hidden whitespace-nowrap text-xs text-zinc-600/90 sm:inline dark:text-zinc-300/80">
                      {saveLabel}
                    </span>
                  </>
                ) : workspaceSection === 'generators' ? (
                  <>
                    <h2
                      className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                      style={{fontFamily: 'var(--font-display)'}}
                    >
                      Generators
                    </h2>
                    <span className="ml-3 hidden whitespace-nowrap text-xs text-zinc-600/90 sm:inline dark:text-zinc-300/80">
                      {saveLabel}
                    </span>
                  </>
                ) : workspaceSection === 'stats' ? (
                  <>
                    <h2
                      className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                      style={{fontFamily: 'var(--font-display)'}}
                    >
                      Writing Stats
                    </h2>
                    <span className="ml-3 hidden whitespace-nowrap text-xs text-zinc-600/90 sm:inline dark:text-zinc-300/80">
                      {saveLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <h2
                      className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                      style={{fontFamily: 'var(--font-display)'}}
                    >
                      World Database
                    </h2>
                    <span className="ml-3 hidden whitespace-nowrap text-xs text-zinc-600/90 sm:inline dark:text-zinc-300/80">
                      {saveLabel}
                    </span>
                  </>
                )}
              </header>
              )}

              {/* Floating Focus Mode Exit Pill */}
              {isFocusActive && (
                <div className="animate-fade-slide-down fixed right-4 top-4 z-30 flex items-center gap-2 rounded-full border border-white/60 bg-white/88 px-3 py-1.5 text-xs font-medium text-zinc-800 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.3)] backdrop-blur-lg dark:border-white/15 dark:bg-zinc-900/88 dark:text-zinc-100">
                  <span className="max-w-[140px] truncate text-[11px] text-zinc-500 sm:max-w-[180px] dark:text-zinc-400">
                    {activeFile?.name}
                  </span>
                  <span className="h-3 w-px bg-zinc-900/15 dark:bg-white/15" />
                  <span className="tabular-nums text-[11px] text-zinc-600 dark:text-zinc-300">
                    {activeFileWords.toLocaleString()}w
                    {activeProject.wordGoal && activeProject.wordGoal > 0
                      ? ` · ${Math.min(999, Math.round((totalBookWords / activeProject.wordGoal) * 100))}%`
                      : ''}
                  </span>
                  {wpmSession && wpmLiveSummary ? (
                    <>
                      <span className="h-3 w-px bg-zinc-900/15 dark:bg-white/15" />
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            wpmSession.status === 'typing'
                              ? 'animate-pulse bg-emerald-500'
                              : wpmSession.status === 'waiting'
                                ? 'bg-[#007AFF] dark:bg-[#5AC8FA]'
                                : 'bg-amber-500'
                          }`}
                        />
                        <span className="tabular-nums text-[11px] text-zinc-600 dark:text-zinc-300">
                          {formatClockTimer(wpmSession.activeMs / 1000)}
                        </span>
                        {wpmSession.status === 'waiting' ? (
                          <span className="tabular-nums text-[11px] font-medium text-[#0058B8] dark:text-[#5AC8FA]">
                            Type…
                          </span>
                        ) : (
                          <span
                            title="Now = real-time speed (last 10s active typing) · Avg = overall session WPM"
                            className="inline-flex items-baseline gap-1 text-[11px]"
                          >
                            <span
                              className={`inline-flex items-baseline gap-0.5 tabular-nums font-semibold ${
                                wpmLiveSummary.currentReady
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-zinc-500 dark:text-zinc-400'
                              }`}
                            >
                              <span className="text-[9.5px] font-medium uppercase tracking-wide opacity-75">
                                Now
                              </span>
                              {wpmLiveSummary.currentReady
                                ? wpmLiveSummary.currentWpm.toFixed(0)
                                : '—'}
                            </span>
                            <span className="text-zinc-400 dark:text-zinc-500">·</span>
                            <span className="inline-flex items-baseline gap-0.5 tabular-nums font-medium text-[#0058B8] dark:text-[#5AC8FA]">
                              <span className="text-[9.5px] font-medium uppercase tracking-wide opacity-75">
                                Avg
                              </span>
                              {wpmSession.activeMs >= WPM_MIN_ACTIVE_MS_FOR_DISPLAY
                                ? `${wpmLiveSummary.wpm.toFixed(0)} WPM`
                                : '— WPM'}
                            </span>
                          </span>
                        )}
                        <span className="hidden tabular-nums text-[10.5px] text-zinc-500 sm:inline dark:text-zinc-400">
                          {wpmLiveSummary.wordsWritten >= 0 ? '+' : ''}
                          {wpmLiveSummary.wordsWritten}w
                        </span>
                        <button
                          type="button"
                          onClick={handleTogglePauseWpm}
                          title={wpmSession.status === 'paused' ? 'Resume WPM tracker' : 'Pause WPM tracker'}
                          aria-label={wpmSession.status === 'paused' ? 'Resume WPM tracker' : 'Pause WPM tracker'}
                          className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-zinc-900/10 dark:hover:bg-white/15"
                        >
                          {wpmSession.status === 'paused' ? (
                            <Play className="h-2.5 w-2.5" />
                          ) : (
                            <Pause className="h-2.5 w-2.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={handleStopWpm}
                          title="Stop and save WPM session"
                          aria-label="Stop and save WPM session"
                          className="flex h-5 w-5 items-center justify-center rounded-full text-red-600 hover:bg-red-500/15 dark:text-red-400"
                        >
                          <Square className="h-2.5 w-2.5 fill-current" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="h-3 w-px bg-zinc-900/15 dark:bg-white/15" />
                      <button
                        type="button"
                        onClick={handleStartWpm}
                        title="Start WPM tracker in Focus Mode (Alt+Shift+W)"
                        aria-label="Start WPM tracker"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-700 hover:text-[#0058B8] dark:text-zinc-200 dark:hover:text-[#5AC8FA]"
                      >
                        <Gauge className="h-3 w-3" />
                        WPM
                      </button>
                    </>
                  )}
                  <span className="h-3 w-px bg-zinc-900/15 dark:bg-white/15" />
                  <button
                    type="button"
                    onClick={() => setFocusMode(false)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium hover:text-[#0058B8] dark:hover:text-[#5AC8FA]"
                    title="Exit focus mode (Esc or Cmd/Ctrl+Shift+F)"
                  >
                    <Maximize2 className="h-3 w-3" />
                    Exit Focus
                  </button>
                </div>
              )}

              {/* Main Glass Stage */}
              <section
                data-lg-surface
                className="glass-panel animate-glass-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
              >
                {workspaceSection === 'notes' ? (
                  activeFile ? (
                    <div className="flex min-h-0 flex-1 overflow-hidden">
                      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                        {/* Collapsible Compact Chapter Planning Strip */}
                        {!isFocusActive && (() => {
                          const chStatus: ChapterStatus = activeFile.status ?? 'Draft';
                          const chTarget = activeFile.wordTarget ?? 0;
                          const chPct =
                            chTarget > 0
                              ? Math.min(100, Math.round((activeFileWords / chTarget) * 100))
                              : 0;
                          const povChar = activeFile.povCharacterId
                            ? activeCharacters.find((c) => c.id === activeFile.povCharacterId)
                            : undefined;
                          return (
                            <div className="shrink-0 border-b border-zinc-900/8 bg-white/40 px-4 py-1.5 backdrop-blur-md dark:border-white/8 dark:bg-zinc-950/30">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    value={chStatus}
                                    onChange={(e) =>
                                      handleUpdateNoteMeta(activeFile.id, {
                                        status: e.target.value as ChapterStatus,
                                      })
                                    }
                                    aria-label="Chapter status"
                                    className={`cursor-pointer rounded-full border px-2 py-0.5 text-[10.5px] font-semibold outline-none ${CHAPTER_STATUS_STYLE[chStatus]}`}
                                  >
                                    {CHAPTER_STATUS_OPTIONS.map((opt) => (
                                      <option
                                        key={opt}
                                        value={opt}
                                        className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                                      >
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                  {povChar && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900/[0.05] px-2 py-0.5 text-[10.5px] font-medium text-zinc-700 dark:bg-white/[0.08] dark:text-zinc-200">
                                      POV: {povChar.name}
                                    </span>
                                  )}
                                  <span className="tabular-nums text-zinc-500 dark:text-zinc-400">
                                    {activeFileWords.toLocaleString()}
                                    {chTarget > 0
                                      ? ` / ${chTarget.toLocaleString()}w (${chPct}%)`
                                      : ' words'}
                                  </span>
                                  {chTarget > 0 && (
                                    <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-zinc-900/10 sm:inline-block dark:bg-white/10">
                                      <span
                                        className={`block h-full rounded-full ${
                                          chPct >= 100
                                            ? 'bg-emerald-500'
                                            : 'bg-[#007AFF]'
                                        }`}
                                        style={{width: `${chPct}%`}}
                                      />
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const sel = editorActionsRef.current?.captureNoteLinkSelection?.() ?? '';
                                      if (sel) setInlineLookupSeed(sel);
                                      setInlineLookupOpen((p) => !p);
                                    }}
                                    title="Quick dictionary & lore lookup (Alt+L)"
                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium transition-all ${
                                      inlineLookupOpen
                                        ? 'bg-[#007AFF]/15 text-[#0058B8] dark:bg-[#5AC8FA]/20 dark:text-[#7DD3FC]'
                                        : 'text-zinc-600 hover:bg-zinc-900/[0.06] hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.1] dark:hover:text-white'
                                    }`}
                                  >
                                    <BookA className="h-3 w-3" />
                                    <span>Lookup</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setChapterMetaOpen((p) => !p)}
                                    aria-expanded={chapterMetaOpen}
                                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium text-[#0058B8] transition-all hover:bg-[#007AFF]/10 dark:text-[#5AC8FA] dark:hover:bg-[#5AC8FA]/15"
                                  >
                                    <span>{chapterMetaOpen ? 'Hide details' : 'Scene details'}</span>
                                    <ChevronDown
                                      data-open={chapterMetaOpen ? 'true' : 'false'}
                                      className="chevron-rotate h-3 w-3"
                                    />
                                  </button>
                                </div>
                              </div>
                              <div className="panel-collapse" data-open={chapterMetaOpen ? 'true' : 'false'}>
                                <div>
                                  <div className="mt-2 grid grid-cols-1 gap-2 pb-1 sm:grid-cols-3">
                                  <label className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                                    POV Character
                                    <select
                                      value={activeFile.povCharacterId ?? ''}
                                      onChange={(e) =>
                                        handleUpdateNoteMeta(activeFile.id, {
                                          povCharacterId: e.target.value || undefined,
                                        })
                                      }
                                      className="glass-input mt-0.5 w-full cursor-pointer px-2 py-1 text-xs outline-none"
                                    >
                                      <option value="" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                                        None
                                      </option>
                                      {activeCharacters.map((c) => (
                                        <option
                                          key={c.id}
                                          value={c.id}
                                          className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                                        >
                                          {c.name}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <label className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                                    Chapter Word Target
                                    <input
                                      type="number"
                                      min={0}
                                      step={100}
                                      value={activeFile.wordTarget ?? ''}
                                      onChange={(e) => {
                                        const v = Number(e.target.value);
                                        handleUpdateNoteMeta(activeFile.id, {
                                          wordTarget:
                                            Number.isFinite(v) && v > 0 ? Math.round(v) : undefined,
                                        });
                                      }}
                                      placeholder="e.g. 2500"
                                      className="glass-input mt-0.5 w-full px-2 py-1 text-xs tabular-nums outline-none"
                                    />
                                  </label>
                                  <label className="text-[10.5px] text-zinc-500 dark:text-zinc-400 sm:col-span-3">
                                    Scene Synopsis
                                    <input
                                      type="text"
                                      value={activeFile.synopsis ?? ''}
                                      onChange={(e) =>
                                        handleUpdateNoteMeta(activeFile.id, {
                                          synopsis: e.target.value || undefined,
                                        })
                                      }
                                      placeholder="One-line goal or summary for this chapter/scene..."
                                      className="glass-input mt-0.5 w-full px-2.5 py-1 text-xs outline-none"
                                    />
                                  </label>
                                </div>
                              </div>
                              </div>
                            </div>
                          );
                        })()}
                        <div className="flex min-h-0 flex-1 overflow-hidden">
                          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                            <RichTextEditor
                              noteId={activeFile.id}
                              initialContent={activeFile.content}
                              theme={state.theme}
                              sizeMode={editorSizeMode}
                              activeCommentId={activeCommentId}
                              actionsRef={editorActionsRef}
                              loreLinkTargets={loreLinkTargets}
                              wpmActive={Boolean(wpmSession)}
                              onSelectComment={handleSelectComment}
                              onOpenNoteLink={handleOpenLinkedNote}
                              onOpenLoreLink={handleOpenLoreLink}
                              onRequestLoreLink={(selected) => {
                                setSelectedLinkText(selected);
                                setLinkNoteModalOpen(true);
                              }}
                              onTypingActivity={handleTypingActivity}
                              onShortcut={handleEditorShortcut}
                              onChange={handleContentChange}
                              onSaveNow={handleSaveNow}
                            />
                          </div>
                          {!isFocusActive && (() => {
                            const [refKind, refId] = splitRefKey.split(':');
                            const refNote = refKind === 'note' ? allBookNotes.find((n) => n.id === refId) : undefined;
                            const refChar = refKind === 'char' ? activeCharacters.find((c) => c.id === refId) : undefined;
                            const refWorld = refKind === 'world' ? activeWorldEntries.find((w) => w.id === refId) : undefined;
                            return (
                              <div className="split-ref-shell" data-open={splitRefOpen ? 'true' : 'false'} aria-hidden={!splitRefOpen}>
                                <aside className="flex flex-col border-l border-zinc-900/10 bg-white/82 dark:border-white/10 dark:bg-zinc-950/76">
                                <div className="flex items-center justify-between gap-2 border-b border-zinc-900/10 px-3 py-2 dark:border-white/10">
                                  <select
                                    value={splitRefKey}
                                    onChange={(e) => setSplitRefKey(e.target.value)}
                                    aria-label="Choose reference item"
                                    className="glass-input min-w-0 flex-1 px-2 py-1 text-xs font-medium outline-none"
                                  >
                                    <option value="" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                                      Pick reference...
                                    </option>
                                    {allBookNotes.length > 0 && (
                                      <optgroup label="Notes & Chapters">
                                        {allBookNotes
                                          .filter((n) => n.id !== activeFile.id)
                                          .map((n) => (
                                            <option key={`n-${n.id}`} value={`note:${n.id}`} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                                              {n.name}
                                            </option>
                                          ))}
                                      </optgroup>
                                    )}
                                    {activeCharacters.length > 0 && (
                                      <optgroup label="Characters">
                                        {activeCharacters.map((c) => (
                                          <option key={`c-${c.id}`} value={`char:${c.id}`} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                                            {c.name} ({c.role})
                                          </option>
                                        ))}
                                      </optgroup>
                                    )}
                                    {activeWorldEntries.length > 0 && (
                                      <optgroup label="World DB">
                                        {activeWorldEntries.map((w) => (
                                          <option key={`w-${w.id}`} value={`world:${w.id}`} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                                            {w.name} ({w.kind})
                                          </option>
                                        ))}
                                      </optgroup>
                                    )}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => setSplitRefOpen(false)}
                                    aria-label="Close reference pane"
                                    className="glass-icon-btn h-6 w-6 shrink-0"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <div className="min-h-0 flex-1 overflow-y-auto p-4 text-[13px] leading-relaxed text-zinc-800 dark:text-zinc-200">
                                  {refNote ? (
                                    <div>
                                      <div className="mb-3 flex items-start justify-between gap-2 border-b border-zinc-900/10 pb-2 dark:border-white/10">
                                        <h3
                                          className="text-base font-bold text-zinc-900 dark:text-zinc-50"
                                          style={{fontFamily: 'var(--font-display)'}}
                                        >
                                          {refNote.name}
                                        </h3>
                                        <button
                                          type="button"
                                          onClick={() => handleSelectFile(refNote.id)}
                                          className="shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-medium text-[#0058B8] hover:bg-[#007AFF]/10 dark:text-[#5AC8FA]"
                                        >
                                          Open
                                        </button>
                                      </div>
                                      {refNote.node.synopsis && (
                                        <p className="mb-3 rounded-xl border border-zinc-900/8 bg-black/[0.035] px-3 py-2 text-xs italic text-zinc-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300">
                                          {refNote.node.synopsis}
                                        </p>
                                      )}
                                      {refNote.node.content && stripHtml(refNote.node.content).trim() ? (
                                        <div
                                          className="split-ref-prose"
                                          onClick={(e) => {
                                            const target = e.target as HTMLElement | null;
                                            const anchor = target?.closest?.(
                                              'a[data-lore-type], a[href^="#lore:"], a[data-note-link], a[href^="#lore-note:"]'
                                            ) as HTMLAnchorElement | null;
                                            if (!anchor) return;
                                            e.preventDefault();
                                            const loreType = anchor.getAttribute('data-lore-type');
                                            const loreId = anchor.getAttribute('data-lore-id');
                                            const noteId = anchor.getAttribute('data-note-link');
                                            if (loreType === 'note' && loreId) {
                                              setSplitRefKey(`note:${loreId}`);
                                            } else if (loreType === 'character' && loreId) {
                                              setSplitRefKey(`char:${loreId}`);
                                            } else if (loreType === 'world' && loreId) {
                                              setSplitRefKey(`world:${loreId}`);
                                            } else if (noteId) {
                                              setSplitRefKey(`note:${noteId}`);
                                            } else if (loreType && loreId) {
                                              handleOpenLoreLink({
                                                type: loreType as LoreLinkType,
                                                id: loreId,
                                                subId: anchor.getAttribute('data-lore-sub-id') || undefined,
                                              });
                                            }
                                          }}
                                          dangerouslySetInnerHTML={{
                                            __html: sanitizeHtml(refNote.node.content),
                                          }}
                                        />
                                      ) : (
                                        <p className="text-xs italic text-zinc-500">Empty note.</p>
                                      )}
                                    </div>
                                  ) : refChar ? (
                                    <div className="space-y-3">
                                      <div className="flex items-center gap-2.5 border-b border-zinc-900/10 pb-2.5 dark:border-white/10">
                                        <CharacterAvatar
                                          name={refChar.name}
                                          avatarUrl={refChar.avatarUrl}
                                          accentColor={refChar.accentColor}
                                          className="h-11 w-11 rounded-xl"
                                          textClassName="text-sm"
                                        />
                                        <div>
                                          <h3
                                            className="text-base font-bold text-zinc-900 dark:text-zinc-50"
                                            style={{fontFamily: 'var(--font-display)'}}
                                          >
                                            {refChar.name}
                                          </h3>
                                          <p className="text-[11px] text-zinc-500">
                                            {[refChar.role, refChar.species, refChar.faction].filter(Boolean).join(' · ')}
                                          </p>
                                        </div>
                                      </div>
                                      {refChar.appearance && (
                                        <div className="space-y-0.5">
                                          <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Appearance</div>
                                          <p className="whitespace-pre-wrap text-[12.5px]">{refChar.appearance}</p>
                                        </div>
                                      )}
                                      {refChar.personality && (
                                        <div className="space-y-0.5">
                                          <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Personality</div>
                                          <p className="whitespace-pre-wrap text-[12.5px]">{refChar.personality}</p>
                                        </div>
                                      )}
                                      {refChar.goals && (
                                        <div className="space-y-0.5">
                                          <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Goals</div>
                                          <p className="whitespace-pre-wrap text-[12.5px]">{refChar.goals}</p>
                                        </div>
                                      )}
                                      {refChar.voiceNotes && (
                                        <div className="space-y-0.5">
                                          <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Voice</div>
                                          <p className="whitespace-pre-wrap text-[12.5px]">{refChar.voiceNotes}</p>
                                        </div>
                                      )}
                                      {refChar.backstory && (
                                        <div className="space-y-0.5">
                                          <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Backstory</div>
                                          <p className="whitespace-pre-wrap text-[12.5px]">{refChar.backstory}</p>
                                        </div>
                                      )}
                                    </div>
                                  ) : refWorld ? (
                                    <div className="space-y-2.5">
                                      <div className="border-b border-zinc-900/10 pb-2 dark:border-white/10">
                                        <h3
                                          className="text-base font-bold text-zinc-900 dark:text-zinc-50"
                                          style={{fontFamily: 'var(--font-display)'}}
                                        >
                                          {refWorld.name}
                                        </h3>
                                        <p className="text-[10.5px] uppercase tracking-wide text-zinc-500">
                                          {[refWorld.kind, refWorld.subtype, refWorld.rarity].filter(Boolean).join(' · ')}
                                        </p>
                                      </div>
                                      {refWorld.summary && (
                                        <p className="whitespace-pre-wrap text-[12.5px]">{refWorld.summary}</p>
                                      )}
                                      {refWorld.properties && (
                                        <div className="space-y-0.5">
                                          <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Properties</div>
                                          <p className="whitespace-pre-wrap text-[12.5px]">{refWorld.properties}</p>
                                        </div>
                                      )}
                                      {refWorld.costOrDrawback && (
                                        <div className="space-y-0.5">
                                          <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Cost / Drawback</div>
                                          <p className="whitespace-pre-wrap text-[12.5px]">{refWorld.costOrDrawback}</p>
                                        </div>
                                      )}
                                      {refWorld.notes && (
                                        <div className="space-y-0.5">
                                          <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Notes</div>
                                          <p className="whitespace-pre-wrap text-[12.5px]">{refWorld.notes}</p>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-zinc-500">
                                      Select a chapter, character, or World DB entry above to read side-by-side while you draft.
                                    </p>
                                  )}
                                </div>
                                </aside>
                              </div>
                            );
                          })()}
                        </div>
                        {!isFocusActive &&
                          (activeOutgoingNoteLinks.length > 0 ||
                            activeBacklinks.length > 0 ||
                            activeLinkedWorldEntries.length > 0) && (
                          <div className="animate-fade-slide-up flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-zinc-900/10 bg-white/70 px-4 py-2 text-[11px] dark:border-white/10 dark:bg-zinc-950/55">
                            {activeOutgoingNoteLinks.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                                  Links
                                </span>
                                {activeOutgoingNoteLinks.map(({ref, isManual}) => (
                                  <span
                                    key={`out-${ref.id}`}
                                    className="inline-flex items-center gap-1 rounded-full border border-[#007AFF]/25 bg-[#007AFF]/10 pl-2 pr-1 py-0.5 text-[11px] font-medium text-[#0058B8] dark:border-[#5AC8FA]/30 dark:bg-[#5AC8FA]/14 dark:text-[#7DD3FC]"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => handleOpenLinkedNote(ref.id)}
                                      className="inline-flex items-center gap-1 hover:underline"
                                      title={ref.folderPath ? `${ref.folderPath} / ${ref.name}` : ref.name}
                                    >
                                      <FileText className="h-3 w-3 shrink-0" />
                                      <span className="max-w-[160px] truncate">{ref.name}</span>
                                    </button>
                                    {isManual ? (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveRelatedNoteLink(ref.id)}
                                        aria-label={`Unlink ${ref.name}`}
                                        className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/15"
                                      >
                                        <X className="h-2.5 w-2.5" />
                                      </button>
                                    ) : (
                                      <span className="w-1" />
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}
                            {activeLinkedWorldEntries.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                                  World
                                </span>
                                {activeLinkedWorldEntries.map((entry) => (
                                  <span
                                    key={`world-${entry.id}`}
                                    className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 pl-2 pr-1 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-200"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => handleOpenWorldEntry(entry.id)}
                                      className="inline-flex items-center gap-1 hover:underline"
                                      title={`Open ${entry.name} (${entry.kind})`}
                                    >
                                      <FlaskConical className="h-3 w-3 shrink-0" />
                                      <span className="max-w-[160px] truncate">{entry.name}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveNoteWorldEntry(entry.id)}
                                      aria-label={`Unlink ${entry.name}`}
                                      className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/15"
                                    >
                                      <X className="h-2.5 w-2.5" />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                            {activeBacklinks.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                                  Linked from
                                </span>
                                {activeBacklinks.map((ref) => (
                                  <button
                                    key={`in-${ref.id}`}
                                    type="button"
                                    onClick={() => handleOpenLinkedNote(ref.id)}
                                    title={ref.folderPath ? `${ref.folderPath} / ${ref.name}` : ref.name}
                                    className="inline-flex items-center gap-1 rounded-full border border-zinc-900/12 bg-white/70 px-2 py-0.5 text-[11px] font-medium text-zinc-700 transition-colors hover:border-[#007AFF]/40 hover:text-[#0058B8] dark:border-white/14 dark:bg-white/[0.08] dark:text-zinc-200 dark:hover:border-[#5AC8FA]/40 dark:hover:text-[#7DD3FC]"
                                  >
                                    <FileText className="h-3 w-3 shrink-0 opacity-70" />
                                    <span className="max-w-[160px] truncate">{ref.name}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => setLinkNoteModalOpen(true)}
                              className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-zinc-500 transition-colors hover:bg-zinc-900/[0.06] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-zinc-100"
                            >
                              <Plus className="h-3 w-3" />
                              Link
                            </button>
                          </div>
                        )}
                      </div>
                      {!isFocusActive && (
                        <div
                          className="side-drawer-shell"
                          data-open={commentsOpen ? 'true' : 'false'}
                          aria-hidden={!commentsOpen}
                        >
                          <CommentsPanel
                            comments={activeFileComments}
                            activeCommentId={activeCommentId}
                            pendingQuote={pendingCommentQuote}
                            onCancelPending={() => setPendingCommentQuote(null)}
                            onSubmitPending={handleSubmitComment}
                            onSelectComment={handleSelectComment}
                            onReplyComment={handleReplyComment}
                            onToggleResolve={handleToggleResolveComment}
                            onDeleteComment={handleDeleteComment}
                            onRequestStartComment={handleStartComment}
                            onClose={() => setCommentsOpen(false)}
                          />
                        </div>
                      )}
                      {!isFocusActive && (
                        <div
                          className="side-drawer-shell"
                          data-open={snapshotsOpen ? 'true' : 'false'}
                          aria-hidden={!snapshotsOpen}
                        >
                          <NoteSnapshotsPanel
                            noteName={activeFile.name}
                            currentContent={activeFile.content}
                            currentWords={activeFileWords}
                            snapshots={activeFile.snapshots ?? []}
                            onCreateSnapshot={handleCreateSnapshot}
                            onRestoreSnapshot={handleRestoreSnapshot}
                            onDeleteSnapshot={handleDeleteSnapshot}
                            onClose={() => setSnapshotsOpen(false)}
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="animate-glass-note flex flex-1 flex-col items-center justify-center p-8 text-center">
                      <span className="glass-btn flex h-14 w-14 items-center justify-center rounded-3xl text-zinc-600 dark:text-zinc-200">
                        <BookOpen className="h-7 w-7" />
                      </span>
                      <h2
                        className="mt-5 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                        style={{fontFamily: 'var(--font-display)'}}
                      >
                        No note selected
                      </h2>
                      <p className="mt-1.5 max-w-sm text-sm text-zinc-600 dark:text-zinc-300/85">
                        Choose a note from the sidebar or create a new entry to start writing in{' '}
                        {activeProject.title}.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleCreateNote(null)}
                        className="glass-btn-primary mt-6 px-5 py-2.5 text-sm font-medium"
                      >
                        <FilePlus className="h-4 w-4" />
                        New note
                      </button>
                    </div>
                  )
                ) : workspaceSection === 'characters' ? (
                  <CharacterDirectory
                    projectTitle={activeProject.title}
                    characters={activeCharacters}
                    customCategories={activeCustomCategories}
                    timelines={activeTimelines}
                    calendars={activeCalendars}
                    notes={allBookNotes}
                    maps={activeMaps}
                    mindMaps={activeMindMaps}
                    selectedCharacterId={selectedCharacterId}
                    onSelectCharacter={setSelectedCharacterId}
                    onCreateCharacter={() =>
                      setCharacterModal({open: true, mode: 'create', target: null})
                    }
                    onEditCharacter={(character) =>
                      setCharacterModal({open: true, mode: 'edit', target: character})
                    }
                    onDuplicateCharacter={handleDuplicateCharacter}
                    onTogglePinCharacter={handleTogglePinCharacter}
                    onDeleteCharacter={handleRequestDeleteCharacter}
                    onOpenCustomMetadata={() => setCustomMetaOpen(true)}
                    onOpenTimelineEvent={handleOpenTimelineEvent}
                    onOpenNote={handleSelectFile}
                    onOpenMap={(mapId) => {
                      setActiveMapId(mapId);
                      setWorkspaceSection('maps');
                    }}
                    onOpenMindMap={(mindMapId) => {
                      setActiveMindMapId(mindMapId);
                      setWorkspaceSection('mindmaps');
                    }}
                  />
                ) : workspaceSection === 'timelines' ? (
                  <TimelineWorkspace
                    projectTitle={activeProject.title}
                    timelines={activeTimelines}
                    activeTimelineId={activeTimeline?.id ?? null}
                    characters={activeCharacters}
                    bookNotes={allBookNotes}
                    maps={activeMaps}
                    calendars={activeCalendars}
                    highlightedEventId={highlightedEventId}
                    onClearHighlightedEvent={() => setHighlightedEventId(null)}
                    onSelectTimeline={setActiveTimelineId}
                    onChangeTimelines={handleChangeTimelines}
                    onCreateTimeline={() => setNewTimelineModalOpen(true)}
                    onDuplicateTimeline={handleDuplicateTimeline}
                    onDeleteTimeline={handleRequestDeleteTimeline}
                    onOpenCharacter={handleOpenCharacterFromTimeline}
                    onOpenNote={handleSelectFile}
                    onOpenMap={(mapId) => {
                      setActiveMapId(mapId);
                      setWorkspaceSection('maps');
                      closeSidebarOnMobile();
                    }}
                    onOpenMapEvent={handleOpenMapEvent}
                    onNotice={(text, tone = 'info') => setNotice({text, tone})}
                  />
                ) : workspaceSection === 'calendar' ? (
                  <CalendarWorkspace
                    projectTitle={activeProject.title}
                    calendars={activeCalendars}
                    activeCalendarId={activeCalendarId}
                    timelines={activeTimelines}
                    maps={activeMaps}
                    characters={activeCharacters}
                    onSelectCalendar={(id) => setActiveCalendarId(id || null)}
                    onChangeCalendars={handleChangeCalendars}
                    onLogTimelineEvent={handleLogTimelineEventFromCalendar}
                    onOpenTimelineEvent={handleOpenTimelineEvent}
                    onOpenMap={(mapId) => {
                      setActiveMapId(mapId);
                      setWorkspaceSection('maps');
                      closeSidebarOnMobile();
                    }}
                    onOpenCharacter={handleOpenCharacterFromTimeline}
                    onNotice={(text, tone = 'info') => setNotice({text, tone})}
                  />
                ) : workspaceSection === 'mindmaps' ? (
                  <MindMapWorkspace
                    mindMaps={activeMindMaps}
                    activeMindMapId={activeMindMap?.id ?? null}
                    characters={activeCharacters}
                    timelines={activeTimelines}
                    worldEntries={activeWorldEntries}
                    onSelectMindMap={setActiveMindMapId}
                    onChangeMindMaps={handleChangeMindMaps}
                    onCreateMindMap={handleCreateMindMap}
                    onDeleteMindMap={handleRequestDeleteMindMap}
                    onOpenCharacter={handleOpenCharacterFromTimeline}
                    onOpenTimelineEvent={handleOpenTimelineEvent}
                    onOpenWorldEntry={handleOpenWorldEntry}
                    onNotice={(text, tone = 'info') => setNotice({text, tone})}
                  />
                ) : workspaceSection === 'maps' ? (
                  <MapLibraryWorkspace
                    maps={activeMaps}
                    activeMapId={activeMap?.id ?? null}
                    characters={activeCharacters}
                    timelines={activeTimelines}
                    worldEntries={activeWorldEntries}
                    notes={allBookNotes}
                    calendars={activeCalendars}
                    onSelectMap={setActiveMapId}
                    onChangeMaps={handleChangeMaps}
                    onDeleteMap={handleRequestDeleteMap}
                    onOpenCharacter={handleOpenCharacterFromTimeline}
                    onOpenWorldEntry={handleOpenWorldEntry}
                    onOpenNote={handleSelectFile}
                    onOpenTimelineEvent={handleOpenTimelineEvent}
                    focusedEventId={focusedMapEventId}
                    onClearFocusedEvent={() => setFocusedMapEventId(null)}
                    onAddEventToTimeline={handleAddEventFromMap}
                    onNotice={(text, tone = 'info') => setNotice({text, tone})}
                  />
                ) : workspaceSection === 'generators' ? (
                  <GeneratorsWorkspace
                    activeTab={generatorTab}
                    onChangeTab={setGeneratorTab}
                    customMarkovLists={activeMarkovLists}
                    savedIdeas={activeSavedIdeas}
                    onChangeMarkovLists={handleChangeMarkovLists}
                    onChangeSavedIdeas={handleChangeSavedIdeas}
                    onCreateCharacterFromSpark={handleCreateCharacterFromSpark}
                    onCreateWorldEntryFromGenerator={handleCreateWorldEntryFromGenerator}
                    onCreateNoteFromGenerator={handleCreateNoteFromGenerator}
                    onNotice={(text, tone = 'info') => setNotice({text, tone})}
                  />
                ) : workspaceSection === 'stats' ? (
                  <WritingStatsWorkspace
                    sessions={activeWritingSessions}
                    notes={allBookNotes}
                    characters={activeCharacters}
                    searchQuery={searchQuery}
                    totalBookWords={totalBookWords}
                    wordGoal={activeProject.wordGoal}
                    dailyWordGoal={activeProject.dailyWordGoal}
                    onChangeGoals={handleChangeWordGoals}
                    activeSessionSummary={wpmLiveSummary}
                    onOpenNote={handleOpenNoteFromStats}
                    onDeleteSession={handleDeleteWritingSession}
                    onClearSessions={handleClearWritingSessions}
                    onStartTracking={() => setWorkspaceSection('notes')}
                  />
                ) : (
                  <WorldCodexWorkspace
                    projectId={activeProject.id}
                    initialTab={codexInitialTab}
                    onConsumeInitialTab={() => setCodexInitialTab(null)}
                    entries={activeWorldEntries}
                    customCategories={activeWorldCategories}
                    onChangeCustomCategories={handleChangeWorldCategories}
                    notes={allBookNotes}
                    maps={activeMaps}
                    mindMaps={activeMindMaps}
                    focusEntryId={focusWorldEntryId}
                    onConsumeFocusEntry={() => setFocusWorldEntryId(null)}
                    onOpenNote={handleSelectFile}
                    onOpenMap={(mapId) => {
                      setActiveMapId(mapId);
                      setWorkspaceSection('maps');
                      closeSidebarOnMobile();
                    }}
                    onOpenMindMap={(mmId) => {
                      setActiveMindMapId(mmId);
                      setWorkspaceSection('mindmaps');
                      closeSidebarOnMobile();
                    }}
                    onChangeEntries={handleChangeWorldEntries}
                    onNotice={(text, tone = 'info') => setNotice({text, tone})}
                  />
                )}
              </section>
            </div>
          </>
        )}
      </div>

      {/* Create / Edit Book Modal */}
      <ProjectModal
        open={projectModal.open}
        mode={projectModal.mode}
        initialProject={projectModal.target}
        existingCategories={existingCategories}
        onSave={handleSaveProjectModal}
        onCancel={() => setProjectModal({open: false, mode: 'create', target: null})}
        onError={(text) => setNotice({text, tone: 'error'})}
      />

      {/* Create / Edit Character Modal */}
      <CharacterModal
        open={characterModal.open}
        mode={characterModal.mode}
        initialCharacter={characterModal.target}
        allCharacters={activeCharacters}
        customCategories={activeCustomCategories}
        calendars={activeCalendars}
        onChangeCustomCategories={handleChangeCustomCategories}
        onSave={handleSaveCharacterModal}
        onCancel={() => setCharacterModal({open: false, mode: 'create', target: null})}
        onError={(text) => setNotice({text, tone: 'error'})}
      />

      {/* Project-wide Custom Metadata Categories & Tags Modal */}
      <CustomMetadataModal
        open={customMetaOpen}
        categories={activeCustomCategories}
        onChangeCategories={handleChangeCustomCategories}
        onClose={() => setCustomMetaOpen(false)}
        onError={(text) => setNotice({text, tone: 'error'})}
      />

      {/* Create New Timeline Modal */}
      <TimelineMetaModal
        open={newTimelineModalOpen}
        mode="create"
        onSave={handleSaveNewTimeline}
        onCancel={() => setNewTimelineModalOpen(false)}
        onError={(text) => setNotice({text, tone: 'error'})}
      />

      {/* Appearance & Wallpaper Picker Modal */}
      <WallpaperModal
        open={wallpaperModalOpen}
        theme={state.theme}
        wallpapers={wallpapers}
        detectedContrast={detectedContrast}
        onChangeTheme={handleSetTheme}
        onChangeWallpapers={handleChangeWallpapers}
        onClose={() => setWallpaperModalOpen(false)}
        onError={(text) => setNotice({text, tone: 'error'})}
      />

      {/* Live Google Drive Sync Conflict Preview Modal */}
      {driveConflict && (
        <DriveSyncConflictModal
          open={Boolean(driveConflict)}
          localState={driveConflict.localState}
          localDictionaries={driveConflict.localDictionaries}
          remoteState={driveConflict.remoteBackup.state}
          remoteDictionaries={driveConflict.remoteBackup.worldDictionaries}
          localMs={driveConflict.localMs}
          remoteMs={driveConflict.remoteMs}
          remoteModifiedMs={driveConflict.remoteModifiedMs}
          remoteIsNewer={driveConflict.remoteIsNewer}
          onExportLocalBackup={handleExportBackup}
          onDecideLater={() => {
            driveReadyRef.current = false;
            setDriveConflict(null);
            setDriveStatus('Sync paused · Resolve conflict to resume');
            setNotice({
              text: 'Auto-sync paused so neither copy is overwritten.',
              tone: 'info',
            });
          }}
          onLoadRemote={() => {
            const backup = driveConflict.remoteBackup;
            skipNextDrivePushRef.current = true;
            driveReadyRef.current = true;
            recordDriveSyncTime();
            setState(backup.state);
            if (backup.worldDictionaries) {
              replaceDictionaryStoreFromBackup(backup.worldDictionaries);
            }
            const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
            setDriveStatus(`Synced · ${time}`);
            setSaveLabel('Saved to Drive');
            setDriveConflict(null);
            setNotice({text: 'Loaded latest library from Google Drive.', tone: 'info'});
          }}
          onOverwriteRemote={() => {
            const announce = driveConflict.announceUpToDate;
            setDriveConflict(null);
            driveReadyRef.current = true;
            void pushStateToDrive(latestStateRef.current, loadDictionaryStore().dictionaries)
              .then(() => {
                const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
                setDriveStatus(`Synced · ${time}`);
                setSaveLabel('Saved to Drive');
                if (announce) {
                  setNotice({text: 'Synced this device to Google Drive.', tone: 'info'});
                }
              })
              .catch((err) => {
                console.error('[DriveSync] Overwrite remote failed:', err);
                const message = err instanceof Error ? err.message : 'Drive sync failed.';
                setDriveStatus('Drive sync error');
                setNotice({text: message, tone: 'error'});
              });
          }}
          onApplyMerged={(mergedState, mergedDictionaries) => {
            skipNextDrivePushRef.current = true;
            driveReadyRef.current = true;
            setDriveConflict(null);
            setState(mergedState);
            const nextDicts = mergedDictionaries ?? loadDictionaryStore().dictionaries;
            if (mergedDictionaries) {
              replaceDictionaryStoreFromBackup(mergedDictionaries);
            }
            setDriveStatus('Syncing merged copy...');
            void pushStateToDrive(mergedState, nextDicts)
              .then(() => {
                const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
                setDriveStatus(`Synced · ${time}`);
                setSaveLabel('Saved to Drive');
                setNotice({text: 'Smart Merge applied and synced to Google Drive.', tone: 'info'});
              })
              .catch((err) => {
                console.error('[DriveSync] Smart Merge push failed:', err);
                const message = err instanceof Error ? err.message : 'Merged locally, but Drive sync failed.';
                setDriveStatus('Drive sync error');
                setNotice({text: message, tone: 'error'});
              });
          }}
        />
      )}

      {/* Link Text to Lore Modal (Notes, Characters, World DB, Maps/Pins, Timelines/Events, Mind Maps) */}
      {activeFile && (
        <LinkNoteModal
          open={linkNoteModalOpen}
          selectedText={selectedLinkText}
          notes={allBookNotes}
          activeNoteId={activeFile.id}
          existingLinkedIds={activeOutgoingNoteLinks.map((x) => x.ref.id)}
          characters={activeCharacters}
          worldEntries={activeWorldEntries}
          existingLinkedWorldIds={activeFile.linkedWorldEntryIds ?? []}
          maps={activeMaps}
          timelines={activeTimelines}
          mindMaps={activeMindMaps}
          onInsertInline={handleInsertInlineNoteLink}
          onInsertLoreInline={handleInsertLoreInline}
          onAddRelated={handleAddRelatedNoteLink}
          onAddWorldEntry={handleAddNoteWorldEntry}
          onClose={() => {
            setLinkNoteModalOpen(false);
            setSelectedLinkText('');
          }}
        />
      )}

      {/* Inline Dictionary & Lore Lookup Popover (Alt+L) */}
      {activeProject && (
        <InlineLookupPanel
          open={inlineLookupOpen}
          projectId={activeProject.id}
          initialQuery={inlineLookupSeed}
          characters={activeCharacters}
          worldEntries={activeWorldEntries}
          onClose={() => setInlineLookupOpen(false)}
          onOpenCharacter={(charId) => {
            handleOpenLoreLink({type: 'character', id: charId});
          }}
          onOpenWorldEntry={(entryId) => {
            handleOpenLoreLink({type: 'world', id: entryId});
          }}
          onOpenDictionaries={() => {
            setCodexInitialTab('dictionaries');
            setWorkspaceSection('codex');
            setSearchQuery('');
          }}
        />
      )}

      {/* Book Series Linking & Selective Carry-Over Modal */}
      {seriesModalProjectId && (() => {
        const modalProject = state.projects.find((p) => p.id === seriesModalProjectId);
        if (!modalProject) return null;
        return (
          <SeriesLinkModal
            open
            activeProject={modalProject}
            allProjects={state.projects}
            onUpdateSeriesName={handleUpdateSeriesName}
            onToggleLinkProject={handleToggleLinkProject}
            onCarryOver={handleCarryOverItems}
            onClose={() => setSeriesModalProjectId(null)}
          />
        );
      })()}

      {/* Shared Series Bible Modal (Live Auto-Sync Across Linked Books) */}
      <SeriesBibleModal
        open={seriesBibleOpen}
        projects={state.projects}
        initialProjectId={seriesBibleProjectId}
        activeProjectId={activeProject?.id ?? null}
        onUpdateSeriesName={handleUpdateSeriesName}
        onToggleLinkProject={handleToggleLinkProject}
        onShareItem={handleShareSeriesItem}
        onShareAllInTab={handleShareAllSeriesInTab}
        onUnshareItem={handleUnshareSeriesItem}
        onRemoveSharedItem={handleRemoveSharedSeriesItem}
        onQuickEditItem={handleQuickEditSeriesItem}
        onReconcileSeries={handleReconcileSeries}
        onSyncCustomCategories={handleSyncSeriesCustomCategories}
        onOpenCarryOver={(projectId) => setSeriesModalProjectId(projectId)}
        onJumpToSection={(projectId, section) => {
          handleOpenProject(projectId);
          setWorkspaceSection(section);
        }}
        onClose={() => setSeriesBibleOpen(false)}
      />

      {/* Global Cmd/Ctrl+K Quick Switcher */}
      {activeProject && (
        <QuickSwitcherModal
          open={quickSwitcherOpen}
          notes={allBookNotes}
          characters={activeCharacters}
          worldEntries={activeWorldEntries}
          timelines={activeTimelines}
          mindMaps={activeMindMaps}
          maps={activeMaps}
          commands={quickCommands}
          onJump={handleQuickJump}
          onClose={() => setQuickSwitcherOpen(false)}
        />
      )}

      {/* Finished-Book Reader Mode Modal */}
      {activeProject && (
        <ReaderModeModal
          open={readerModeOpen}
          projectId={activeProject.id}
          bookTitle={activeProject.title}
          bookSubtitle={activeProject.subtitle}
          notes={allBookNotes}
          initialNoteId={activeFile?.id ?? allBookNotes[0]?.id ?? null}
          defaultDark={isDark}
          onSpeakingChange={setReaderTtsSpeaking}
          onSelectNote={(noteId) => {
            setWorkspaceSection('notes');
            handleSelectFile(noteId);
          }}
          onClose={() => setReaderModeOpen(false)}
        />
      )}

      {/* Compile Manuscript Modal */}
      {activeProject && (
        <CompileManuscriptModal
          open={compileModalOpen}
          projectTitle={activeProject.title}
          projectSubtitle={activeProject.subtitle}
          nodes={activeProject.nodes}
          onClose={() => setCompileModalOpen(false)}
          onNotice={(text, tone = 'info') => setNotice({text, tone})}
        />
      )}

      {/* Keyboard Shortcuts Cheat-Sheet Modal */}
      <KeyboardShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* Book-Wide Find & Replace Modal */}
      {activeProject && (
        <BookSearchReplaceModal
          open={searchReplaceOpen}
          notes={allBookNotes}
          onClose={() => setSearchReplaceOpen(false)}
          onReplaceInNotes={handleBookReplace}
          onOpenNote={(fileId) => {
            setWorkspaceSection('notes');
            handleSelectFile(fileId);
          }}
        />
      )}

      {/* Consolidated Editor Tools Popover */}
      {editorToolsPos && activeProject && workspaceSection === 'notes' && (
        <div
          ref={editorToolsMenuRef}
          role="menu"
          aria-label="Editor tools"
          style={{position: 'fixed', top: `${editorToolsPos.top}px`, right: `${editorToolsPos.right}px`}}
          className="animate-glass-modal z-[90] w-60 overflow-hidden rounded-2xl border border-white/65 bg-white/94 p-1.5 shadow-[0_24px_56px_-16px_rgba(15,23,42,0.4)] backdrop-blur-md dark:border-white/18 dark:bg-zinc-900/95"
        >
          {activeFile && (
            <>
              <div className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Write &amp; Check
              </div>
              {!wpmSession && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setEditorToolsPos(null);
                    handleStartWpm();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.09]"
                >
                  <Gauge className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#5AC8FA]" />
                  <span className="flex-1">Start WPM Tracker</span>
                  <kbd className="rounded border border-zinc-900/12 bg-zinc-900/[0.04] px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-zinc-500 dark:border-white/15 dark:bg-white/[0.07] dark:text-zinc-400">
                    Alt+Shift+W
                  </kbd>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setEditorToolsPos(null);
                  const selected = editorActionsRef.current?.captureNoteLinkSelection() ?? '';
                  setSelectedLinkText(selected);
                  setLinkNoteModalOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.09]"
              >
                <Link2 className="h-3.5 w-3.5 text-violet-500" />
                <span className="flex-1">Link to Lore</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setEditorToolsPos(null);
                  handleStartComment();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.09]"
              >
                <MessageSquare className="h-3.5 w-3.5 text-amber-500" />
                <span className="flex-1">Add Comment</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setEditorToolsPos(null);
                  setSearchReplaceOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.09]"
              >
                <Replace className="h-3.5 w-3.5 text-sky-500" />
                <span className="flex-1">Book Find &amp; Replace</span>
                <span className="text-[10px] text-zinc-400">⌘⇧H</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setEditorToolsPos(null);
                  setDiagnosticsOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.09]"
              >
                <BookOpenCheck className="h-3.5 w-3.5 text-emerald-500" />
                <span className="flex-1">Readability Analyzer</span>
              </button>

              <div className="my-1 border-t border-zinc-900/10 dark:border-white/10" />
              <div className="px-2.5 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                View &amp; Manage
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setEditorToolsPos(null);
                  setReaderModeOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.09]"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#5AC8FA]" />
                <span className="flex-1">Reader Mode</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setEditorToolsPos(null);
                  setFocusMode(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.09]"
              >
                <Minimize2 className="h-3.5 w-3.5 text-zinc-500" />
                <span className="flex-1">Focus Mode</span>
                <span className="text-[10px] text-zinc-400">⌘⇧F</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setEditorToolsPos(null);
                  setSnapshotsOpen((prev) => !prev);
                  setCommentsOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.09]"
              >
                <History className="h-3.5 w-3.5 text-zinc-500" />
                <span className="flex-1">Version Snapshots</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setEditorToolsPos(null);
                  setCompileModalOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.09]"
              >
                <BookMarked className="h-3.5 w-3.5 text-zinc-500" />
                <span className="flex-1">Compile Manuscript</span>
              </button>
              <div className="my-1 border-t border-zinc-900/10 dark:border-white/10" />
            </>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setEditorToolsPos(null);
              setEditorSizeMode((prev) => (prev === 'fit' ? 'auto' : 'fit'));
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.09]"
          >
            {editorSizeMode === 'fit' ? (
              <>
                <Rows3 className="h-3.5 w-3.5 text-zinc-500" />
                <span className="flex-1">Switch to Auto Height</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5 text-zinc-500" />
                <span className="flex-1">Switch to Fit Box</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Readability Analyzer & Continuity Checker Modal */}
      {activeProject && (
        <DiagnosticsModal
          open={diagnosticsOpen}
          projectId={activeProject.id}
          notes={allBookNotes}
          activeFileId={activeFile?.id ?? null}
          characters={activeCharacters}
          timelines={activeTimelines}
          maps={activeMaps}
          worldEntries={activeWorldEntries}
          calendars={activeCalendars}
          mindMaps={activeMindMaps}
          onOpenNote={(fileId) => {
            setWorkspaceSection('notes');
            handleSelectFile(fileId);
          }}
          onOpenCharacter={(charId) => {
            setWorkspaceSection('characters');
            setSelectedCharacterId(charId);
          }}
          onOpenTimeline={(timelineId) => {
            setWorkspaceSection('timelines');
            setActiveTimelineId(timelineId);
          }}
          onOpenMap={(mapId) => {
            setWorkspaceSection('maps');
            setActiveMapId(mapId);
          }}
          onOpenWorldEntry={(entryId) => {
            setWorkspaceSection('codex');
            setCodexInitialTab('codex');
            setFocusWorldEntryId(entryId);
          }}
          onOpenMindMap={(mindMapId) => {
            setWorkspaceSection('mindmaps');
            setActiveMindMapId(mindMapId);
          }}
          onOpenCalendar={(calendarId) => {
            setWorkspaceSection('calendar');
            setActiveCalendarId(calendarId);
          }}
          onFindWordInEditor={(word, targetNoteId) => {
            setWorkspaceSection('notes');
            if (targetNoteId && activeFile?.id !== targetNoteId) {
              pendingFindWordRef.current = {word, noteId: targetNoteId};
              handleSelectFile(targetNoteId);
            } else {
              window.setTimeout(() => {
                editorActionsRef.current?.openSearchReplace(word);
              }, 80);
            }
          }}
          onClose={() => setDiagnosticsOpen(false)}
        />
      )}

      {/* Unified Starter Templates Modal */}
      <TemplatesModal
        open={templatesModal.open}
        initialScope={templatesModal.scope}
        customWorldCategories={activeProject?.worldCategories ?? []}
        onApplyTemplate={handleApplyUnifiedTemplate}
        onClose={() => setTemplatesModal((prev) => ({...prev, open: false}))}
      />

      {/* Rolling Safety Backups Modal */}
      <BackupsModal
        open={backupsOpen}
        currentState={state}
        onRestoreState={(restored, label) => {
          setState(restored);
          setNotice({
            text: `Restored backup (${label}). Previous library saved as Pre-Restore.`,
            tone: 'info',
          });
        }}
        onNotice={(text, tone) => setNotice({text, tone: tone ?? 'info'})}
        onClose={() => setBackupsOpen(false)}
      />

      {/* Global Scratchpad Drawer */}
      {activeProject && (
        <ScratchpadDrawer
          open={scratchpadOpen}
          projectTitle={activeProject.title}
          value={activeProject.scratchpad ?? ''}
          onChange={(next) =>
            updateActiveProject((project) => ({...project, scratchpad: next}))
          }
          onSaveAsNote={(title, text) => {
            handleCreateNoteFromGenerator(title, text);
            setScratchpadOpen(false);
            setNotice({text: `Saved scratchpad to note "${title}".`, tone: 'info'});
          }}
          onClose={() => setScratchpadOpen(false)}
        />
      )}

      {/* Floating Glass Toast */}
      {notice && (
        <div
          role="status"
          className={`animate-glass-toast fixed bottom-5 right-5 z-40 flex max-w-md items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.68),0_18px_40px_-14px_rgba(15,23,42,0.38)] backdrop-blur-md ${
            notice.tone === 'error'
              ? 'border-red-300/65 bg-red-50/82 text-red-800 dark:border-red-500/40 dark:bg-red-950/76 dark:text-red-200'
              : 'border-white/65 bg-white/76 text-zinc-800 dark:border-white/18 dark:bg-zinc-900/78 dark:text-zinc-100'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notice"
            className="glass-icon-btn h-6 w-6 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <ConfirmDialog
        open={pendingConfirm !== null}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        cancelLabel={pendingConfirm?.cancelLabel}
        destructive={pendingConfirm?.destructive}
        onConfirm={() => pendingConfirm?.onConfirm()}
        onCancel={() => {
          if (pendingConfirm?.onCancel) {
            pendingConfirm.onCancel();
          } else {
            setPendingConfirm(null);
          }
        }}
      />

      {/* Subtle pulsing edge-glow warning in the final 60s before a scheduled break */}
      {showBreakEdgeCue && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[80] animate-pulse ring-4 ring-inset ring-amber-400/50"
        />
      )}

      {/* Compact live break countdown chip (only shown when enabled & not locked) */}
      {breakSettings.enabled && !isBreakLocked && !isFocusActive && (
        <button
          type="button"
          onClick={() => setBreakTimerOpen(true)}
          title="Open break timer settings"
          className="fixed bottom-4 left-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-zinc-800 shadow-sm backdrop-blur-md transition hover:scale-[1.03] dark:border-emerald-400/30 dark:bg-zinc-900/80 dark:text-zinc-100"
        >
          <Footprints
            className={`h-3 w-3 ${
              breakRuntime.paused ? 'text-amber-500' : 'text-emerald-500'
            }`}
          />
          <span className="tabular-nums">
            {breakRuntime.paused
              ? 'Paused'
              : breakSettings.useTimeTrigger
                ? formatMmSs(breakRemainingSec)
                : `${breakWordsDelta}/${breakSettings.wordThreshold}w`}
          </span>
        </button>
      )}

      <BreakTimerModal
        open={breakTimerOpen}
        settings={breakSettings}
        runtime={breakRuntime}
        currentBookWords={totalBookWords}
        onChangeSettings={handleChangeBreakSettings}
        onTogglePause={() =>
          setBreakRuntime((prev) => ({...prev, paused: !prev.paused}))
        }
        onResetCycle={() =>
          setBreakRuntime((prev) => ({
            ...prev,
            elapsedSec: 0,
            wordsAtCycleStart: totalBookWords,
            snoozesUsed: 0,
            paused: false,
          }))
        }
        onTriggerBreakNow={triggerBreak}
        onClose={() => setBreakTimerOpen(false)}
      />

      <ShareBookModal
        open={shareBookProjectId !== null}
        project={
          shareBookProjectId
            ? state.projects.find((p) => p.id === shareBookProjectId) ?? null
            : null
        }
        notes={
          shareBookProjectId
            ? collectNotesWithPath(
                state.projects.find((p) => p.id === shareBookProjectId)?.nodes ?? []
              )
            : []
        }
        onNotice={(text, tone) => setNotice({text, tone: tone ?? 'info'})}
        onClose={() => setShareBookProjectId(null)}
      />

      {sharedReaderPayload && (
        <ReaderModeModal
          open
          bookTitle={sharedReaderPayload.title}
          bookSubtitle={sharedReaderPayload.subtitle}
          notes={payloadToFlatNoteRefs(sharedReaderPayload)}
          initialNoteId={sharedReaderPayload.chapters[0]?.id ?? null}
          defaultDark={isDark}
          sharedMode
          noCopy={sharedReaderPayload.noCopy}
          watermark={sharedReaderPayload.watermark}
          exitLabel="Close Preview"
          onSpeakingChange={setReaderTtsSpeaking}
          onClose={() => {
            setSharedReaderPayload(null);
            if (window.location.hash.startsWith('#read=')) {
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }
          }}
        />
      )}

      {isBreakLocked && breakRuntime.lockedUntil !== null && (
        <BreakLockOverlay
          settings={breakSettings}
          lockedUntil={breakRuntime.lockedUntil}
          reason={breakRuntime.lockReason}
          snoozesUsed={breakRuntime.snoozesUsed}
          onFinish={handleFinishBreak}
          onSnooze={handleSnoozeBreak}
        />
      )}
    </div>
  );
}
