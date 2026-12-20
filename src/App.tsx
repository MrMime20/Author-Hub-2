import {useEffect, useMemo, useRef, useState} from 'react';
import {LiquidGlass} from 'apple-liquid-glass-webgl';
import {
  ArrowLeft,
  BookOpen,
  Dices,
  Download,
  FilePlus,
  FlaskConical,
  FolderPlus,
  GitBranch,
  Image as ImageIcon,
  Map as MapIcon,
  Maximize2,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Rows3,
  Search,
  Share2,
  Sun,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {CharacterAvatar} from './components/CharacterAvatar.tsx';
import {CharacterDirectory} from './components/CharacterDirectory.tsx';
import {CharacterModal, type CharacterDraft} from './components/CharacterModal.tsx';
import {CommentsPanel} from './components/CommentsPanel.tsx';
import {ConfirmDialog} from './components/ConfirmDialog.tsx';
import {CustomMetadataModal} from './components/CustomMetadataModal.tsx';
import {Dashboard} from './components/Dashboard.tsx';
import {FileTree} from './components/FileTree.tsx';
import {GeneratorsWorkspace, type GeneratorTab} from './components/GeneratorsWorkspace.tsx';
import {MapLibraryWorkspace} from './components/MapLibraryWorkspace.tsx';
import {MindMapWorkspace} from './components/MindMapWorkspace.tsx';
import {ProjectCover} from './components/ProjectCover.tsx';
import {ProjectModal, type ProjectDraft} from './components/ProjectModal.tsx';
import {RichTextEditor, type RichTextEditorActions} from './components/RichTextEditor.tsx';
import {TimelineMetaModal} from './components/TimelineModal.tsx';
import {TimelineWorkspace} from './components/TimelineWorkspace.tsx';
import {WallpaperModal} from './components/WallpaperModal.tsx';
import {WorldCodexWorkspace} from './components/WorldCodexWorkspace.tsx';
import type {
  CharacterProfile,
  CodexNode,
  CodexState,
  CustomMetadataCategory,
  DocumentComment,
  DropPosition,
  EditorSizeMode,
  FileNode,
  FolderNode,
  MarkovList,
  MindMap,
  Project,
  StoryMap,
  ThemeMode,
  Timeline,
  TimelineEvent,
  WallpaperPreferences,
  WorldEntry,
  WorkspaceSection,
} from './types.ts';
import {
  connectGoogleDrive,
  disconnectGoogleDrive,
  isDriveConfigured,
  pullStateFromDrive,
  pushStateToDrive,
} from './utils/driveSync.ts';
import {parseImportedState} from './utils/sanitize.ts';
import {
  countCodexTotals,
  createDefaultMindMap,
  createDefaultTimeline,
  createStarterMap,
  createStarterProjectNodes,
  deleteNodeById,
  filterNodes,
  findFileById,
  findFirstFileId,
  generateId,
  insertChildNode,
  loadLocalState,
  moveNodeInTree,
  moveNodeToRootEnd,
  persistLocalState,
  updateNodeById,
} from './utils/storage.ts';
import {
  DEFAULT_DARK_WALLPAPER,
  DEFAULT_LIGHT_WALLPAPER,
} from './utils/wallpapers.ts';

const EDITOR_SIZE_MODE_KEY = 'author_hub_editor_size_mode';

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
  const [activeMindMapId, setActiveMindMapId] = useState<string | null>(null);
  const [activeMapId, setActiveMapId] = useState<string | null>(null);
  const [generatorTab, setGeneratorTab] = useState<GeneratorTab>('markov');
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [pendingCommentQuote, setPendingCommentQuote] = useState<string | null>(null);
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(null);
  const [customMetaOpen, setCustomMetaOpen] = useState(false);
  const [newTimelineModalOpen, setNewTimelineModalOpen] = useState(false);
  const [wallpaperModalOpen, setWallpaperModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [saveLabel, setSaveLabel] = useState('Saved locally');
  const [editorSizeMode, setEditorSizeMode] = useState<EditorSizeMode>(() => loadEditorSizeMode());
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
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
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveStatus, setDriveStatus] = useState(
    driveConfigured ? 'Not connected to Google Drive' : 'Local only (Drive not configured here)'
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const driveTimeoutRef = useRef<number | null>(null);
  const driveReadyRef = useRef(false);
  const skipNextDrivePushRef = useRef(false);

  const glassRootRef = useRef<HTMLDivElement>(null);
  const glassInstanceRef = useRef<LiquidGlass | null>(null);
  const sidebarMountedRef = useRef(false);
  const editorActionsRef = useRef<RichTextEditorActions | null>(null);

  const isDark = state.theme === 'dark';
  const wallpapers: WallpaperPreferences = useMemo(
    () => ({
      light: state.wallpapers?.light || DEFAULT_LIGHT_WALLPAPER,
      dark: state.wallpapers?.dark || DEFAULT_DARK_WALLPAPER,
      customLight: state.wallpapers?.customLight,
      customDark: state.wallpapers?.customDark,
    }),
    [state.wallpapers]
  );
  const wallpaperUrl = isDark ? wallpapers.dark : wallpapers.light;

  const activeProject = useMemo(
    () => state.projects.find((p) => p.id === state.activeProjectId) ?? null,
    [state.projects, state.activeProjectId]
  );

  const activeCharacters = activeProject?.characters ?? [];
  const activeCustomCategories = activeProject?.customMetadataCategories ?? [];
  const activeTimelines = activeProject?.timelines ?? [];
  const activeMindMaps = activeProject?.mindMaps ?? [];
  const activeMaps = activeProject?.maps ?? [];
  const activeMarkovLists = activeProject?.markovLists ?? [];
  const activeSavedIdeas = activeProject?.savedIdeas ?? [];
  const activeWorldEntries = activeProject?.worldEntries ?? [];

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

    const glass = new LiquidGlass(rootEl, {
      targets: '[data-lg-surface]',
      backdrop: wallpaperUrl,
      tint: isDark ? 0.56 : 0.36,
      tintTone: isDark ? 'dark' : 'light',
      frost: isDark ? 0.2 : 0.14,
      material: GLASS_MATERIAL,
      fallback: 'css',
    });
    glassInstanceRef.current = glass;

    return () => {
      glass.destroy();
      glassInstanceRef.current = null;
    };
  }, []);

  // Live-update glass surface optics and backdrop when theme changes (no WebGL teardown)
  useEffect(() => {
    const glass = glassInstanceRef.current;
    if (!glass) return;
    glass.update({
      backdrop: wallpaperUrl,
      tint: isDark ? 0.56 : 0.36,
      tintTone: isDark ? 'dark' : 'light',
      frost: isDark ? 0.2 : 0.14,
    });
  }, [isDark, wallpaperUrl]);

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
  }, [sidebarOpen, activeProject]);

  // Persist to localStorage automatically whenever state changes
  useEffect(() => {
    const saved = persistLocalState(state);
    if (!saved) {
      setSaveLabel('Storage full');
      setNotice({
        text: 'Browser storage is full. Export a JSON backup or remove large images.',
        tone: 'error',
      });
    } else if (!driveSignedIn) {
      setSaveLabel('Saved locally');
    }
  }, [state, driveSignedIn]);

  // Debounced sync to Drive only after initial Drive sync decision is complete
  useEffect(() => {
    if (!driveSignedIn || !driveReadyRef.current) return;
    if (skipNextDrivePushRef.current) {
      skipNextDrivePushRef.current = false;
      return;
    }
    setSaveLabel('Syncing to Drive...');
    if (driveTimeoutRef.current !== null) {
      window.clearTimeout(driveTimeoutRef.current);
    }
    driveTimeoutRef.current = window.setTimeout(async () => {
      try {
        await pushStateToDrive(state);
        const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
        setDriveStatus(`Synced to Drive (${time})`);
        setSaveLabel('Saved to Drive');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Drive sync failed.';
        setDriveStatus('Drive sync error');
        setSaveLabel('Saved locally');
        setNotice({text: message, tone: 'error'});
        if (message.includes('session expired')) {
          driveReadyRef.current = false;
          setDriveSignedIn(false);
        }
      }
    }, 2000);

    return () => {
      if (driveTimeoutRef.current !== null) {
        window.clearTimeout(driveTimeoutRef.current);
      }
    };
  }, [state, driveSignedIn]);

  // Auto-dismiss transient notices
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const activeFile = useMemo(
    () => (activeProject ? findFileById(activeProject.nodes, activeProject.activeFile) : null),
    [activeProject]
  );

  const visibleNodes = useMemo(
    () => (activeProject ? filterNodes(activeProject.nodes, searchQuery) : []),
    [activeProject, searchQuery]
  );

  const totals = useMemo(
    () => (activeProject ? countCodexTotals(activeProject.nodes) : {notes: 0, folders: 0}),
    [activeProject]
  );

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
      mindMaps: structuredClone(project.mindMaps ?? []),
      maps: structuredClone(project.maps ?? []),
      markovLists: structuredClone(project.markovLists ?? []),
      savedIdeas: structuredClone(project.savedIdeas ?? []),
      worldEntries: structuredClone(project.worldEntries ?? []),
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
    updateActiveProject((proj) => ({
      ...proj,
      updatedAt: now,
      timelines: next,
    }));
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

  // --- Interactive Map Library actions ---
  const handleChangeMaps = (next: StoryMap[]) => {
    const now = new Date().toISOString();
    updateActiveProject((proj) => ({...proj, updatedAt: now, maps: next}));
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

  const handleAddEventFromMap = (draft: {
    title: string;
    dateLabel?: string;
    summary?: string;
    color: string;
    characterIds: string[];
  }) => {
    const now = new Date().toISOString();
    const targetTimeline = activeTimeline ?? activeTimelines[0] ?? createDefaultTimeline('Main Story');
    const newEvent: TimelineEvent = {
      id: generateId('ev'),
      title: draft.title,
      dateLabel: draft.dateLabel ?? '',
      summary: draft.summary ?? '',
      notes: '',
      color: draft.color,
      characterIds: draft.characterIds,
      periodId: targetTimeline.periods[0]?.id ?? 'default',
      labels: [],
      connectedEventIds: [],
      createdAt: now,
      updatedAt: now,
    };
    updateActiveProject((proj) => {
      const existing = proj.timelines ?? [];
      if (existing.length === 0) {
        return {
          ...proj,
          updatedAt: now,
          timelines: [{...targetTimeline, events: [newEvent], updatedAt: now}],
        };
      }
      return {
        ...proj,
        updatedAt: now,
        timelines: existing.map((tl) =>
          tl.id === targetTimeline.id
            ? {...tl, events: [...tl.events, newEvent], updatedAt: now}
            : tl
        ),
      };
    });
    setNotice({
      text: `Added "${draft.title}" to timeline "${targetTimeline.name}".`,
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

  // --- Google Docs-style Inline Comment actions ---
  const activeFileComments: DocumentComment[] = activeFile?.comments ?? [];
  const openCommentCount = activeFileComments.filter((c) => !c.resolved).length;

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
    const blob = new Blob([JSON.stringify(state, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `author-hub-2-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNotice({text: 'Backup downloaded as JSON.', tone: 'info'});
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseImportedState(text);
      if (!parsed) {
        setNotice({text: 'That file is not a valid Author Hub 2 JSON backup.', tone: 'error'});
        return;
      }
      setPendingConfirm({
        title: 'Import backup file?',
        description: `Replacing your current library with "${file.name}" will overwrite your local books, characters, and notes.`,
        confirmLabel: 'Import',
        destructive: true,
        onConfirm: () => {
          setState(parsed);
          setPendingConfirm(null);
          setNotice({text: 'Backup imported successfully.', tone: 'info'});
        },
      });
    } catch {
      setNotice({text: 'Could not read that backup file.', tone: 'error'});
    }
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
      driveReadyRef.current = false;
      skipNextDrivePushRef.current = false;
      if (driveTimeoutRef.current !== null) {
        window.clearTimeout(driveTimeoutRef.current);
      }
      disconnectGoogleDrive();
      setDriveSignedIn(false);
      setDriveStatus('Not connected to Google Drive');
      setSaveLabel('Saved locally');
      return;
    }

    setDriveBusy(true);
    setDriveStatus('Connecting to Google Drive...');
    try {
      await connectGoogleDrive();
      driveReadyRef.current = false;
      setDriveSignedIn(true);
      const remote = await pullStateFromDrive();
      if (remote) {
        setPendingConfirm({
          title: 'Sync from Google Drive?',
          description:
            'Found an existing Author Hub 2 file in your Google Drive. Load it here, or keep your local library and push it to Drive instead.',
          confirmLabel: 'Load from Drive',
          cancelLabel: 'Keep local library',
          onConfirm: () => {
            skipNextDrivePushRef.current = true;
            driveReadyRef.current = true;
            setState(remote);
            const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
            setDriveStatus(`Synced from Drive (${time})`);
            setSaveLabel('Saved to Drive');
            setPendingConfirm(null);
          },
          onCancel: async () => {
            setPendingConfirm(null);
            driveReadyRef.current = true;
            try {
              await pushStateToDrive(state);
              const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
              setDriveStatus(`Synced to Drive (${time})`);
              setSaveLabel('Saved to Drive');
            } catch (err) {
              const message = err instanceof Error ? err.message : 'Drive sync failed.';
              setDriveStatus('Drive sync error');
              setNotice({text: message, tone: 'error'});
            }
          },
        });
      } else {
        await pushStateToDrive(state);
        driveReadyRef.current = true;
        const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
        setDriveStatus(`Synced to Drive (${time})`);
        setSaveLabel('Saved to Drive');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google Drive sign-in failed.';
      driveReadyRef.current = false;
      setDriveSignedIn(false);
      setDriveStatus('Not connected to Google Drive');
      setNotice({text: message, tone: 'error'});
    } finally {
      setDriveBusy(false);
    }
  };

  const handleManualDriveSync = async () => {
    if (!driveSignedIn || driveBusy) return;
    setDriveBusy(true);
    setDriveStatus('Syncing to Drive...');
    try {
      await pushStateToDrive(state);
      const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
      setDriveStatus(`Synced to Drive (${time})`);
      setSaveLabel('Saved to Drive');
      setNotice({text: 'Synced library to Google Drive.', tone: 'info'});
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Drive sync failed.';
      setDriveStatus('Drive sync error');
      setNotice({text: message, tone: 'error'});
    } finally {
      setDriveBusy(false);
    }
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden text-zinc-900 dark:text-zinc-100">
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
        className={`pointer-events-none absolute inset-0 z-0 h-full w-full select-none object-cover transition-opacity duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isDark ? 'opacity-0' : 'opacity-100'
        }`}
      />
      <img
        src={wallpapers.dark}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className={`pointer-events-none absolute inset-0 z-0 h-full w-full select-none object-cover transition-opacity duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isDark ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Shared WebGL2 Liquid Glass workspace container */}
      <div ref={glassRootRef} className="relative z-10 flex h-full w-full p-3">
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
            onTogglePinProject={handleTogglePinProject}
            onDeleteProject={handleRequestDeleteProject}
            onToggleTheme={handleToggleTheme}
            onOpenWallpaper={() => setWallpaperModalOpen(true)}
            onExportBackup={handleExportBackup}
            onTriggerImport={() => fileInputRef.current?.click()}
            onGoogleAuthClick={handleGoogleAuthClick}
            onManualDriveSync={handleManualDriveSync}
          />
        ) : (
          <>
            {/* Smoothly collapsible sidebar shell */}
            <div
              className="sidebar-shell"
              data-open={sidebarOpen ? 'true' : 'false'}
              aria-hidden={!sidebarOpen}
              inert={!sidebarOpen}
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

                {/* 7-Icon Section Switcher: Notes | Characters | Timelines | Mind Map | Maps | Generators | World DB */}
                <div className="shrink-0 px-3 pt-3">
                  <div
                    role="tablist"
                    aria-label="Workspace sections"
                    className="grid grid-cols-7 gap-0.5 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.07]"
                  >
                    {(
                      [
                        {id: 'notes', label: 'Notes', Icon: BookOpen},
                        {id: 'characters', label: 'Characters', Icon: Users},
                        {id: 'timelines', label: 'Timelines', Icon: GitBranch},
                        {id: 'mindmaps', label: 'Mind Map', Icon: Share2},
                        {id: 'maps', label: 'Maps', Icon: MapIcon},
                        {id: 'generators', label: 'Generators', Icon: Dices},
                        {id: 'codex', label: 'World DB', Icon: FlaskConical},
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

                {/* Search */}
                <div className="shrink-0 px-3 pt-2.5">
                  <div className="relative">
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
                              : workspaceSection === 'mindmaps'
                                ? 'Search mind maps...'
                                : workspaceSection === 'maps'
                                  ? 'Search maps...'
                                  : workspaceSection === 'generators'
                                    ? 'Generators'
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
                          No entries yet. Add species, materials, or spells from the stage.
                        </div>
                      ) : (
                        <ul className="space-y-0.5">
                          {filteredSidebarWorldEntries.map((entry) => (
                            <li key={entry.id}>
                              <div className="tree-row flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[13px] text-zinc-800/90 dark:text-zinc-200/90">
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{backgroundColor: entry.color || '#2e6a50'}}
                                />
                                <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                                <span className="shrink-0 text-[10.5px] capitalize text-zinc-500 dark:text-zinc-400">
                                  {entry.kind}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}

                {/* Footer controls */}
                <div className="shrink-0 space-y-2.5 border-t border-white/40 p-3 dark:border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="glass-btn flex-1 px-2.5 py-1.5 text-xs font-medium"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="glass-btn flex-1 px-2.5 py-1.5 text-xs font-medium"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Import
                    </button>
                  </div>

                  <p className="truncate text-center text-[11px] text-zinc-600/85 dark:text-zinc-300/75">
                    {driveStatus}
                  </p>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleGoogleAuthClick}
                      disabled={driveBusy}
                      className="glass-btn-primary flex-1 px-3 py-2 text-xs font-medium"
                    >
                      {driveBusy
                        ? 'Connecting...'
                        : driveSignedIn
                          ? 'Sign out'
                          : 'Sign in with Google'}
                    </button>
                    {driveSignedIn && (
                      <button
                        type="button"
                        onClick={handleManualDriveSync}
                        disabled={driveBusy}
                        title="Sync now"
                        aria-label="Sync now"
                        className="glass-btn h-8 w-8 p-0"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${driveBusy ? 'animate-spin' : ''}`} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setWallpaperModalOpen(true)}
                      title="Background & appearance"
                      aria-label="Background and appearance"
                      className="glass-btn h-8 w-8 p-0"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleTheme}
                      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                      className="glass-btn h-8 w-8 p-0"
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
              <header
                data-lg-surface
                className="glass-panel glass-panel-pill animate-glass-panel flex h-14 min-w-0 shrink-0 items-center overflow-hidden px-5"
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
                    <div className="ml-3 flex shrink-0 items-center gap-2">
                      {activeFile && (
                        <button
                          type="button"
                          onClick={handleStartComment}
                          title="Add comment on selected text or paragraph"
                          aria-label="Add comment"
                          className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                        >
                          <MessageSquare className="h-3 w-3" />
                          <span className="hidden sm:inline">Comment</span>
                        </button>
                      )}
                      {activeFile && (
                        <button
                          type="button"
                          onClick={() => setCommentsOpen((prev) => !prev)}
                          title={commentsOpen ? 'Hide comments' : 'Show comments'}
                          aria-label={commentsOpen ? 'Hide comments' : 'Show comments'}
                          className={`glass-btn px-2.5 py-1 text-[11px] font-medium tabular-nums ${
                            commentsOpen ? '!border-[#007AFF]/60 !text-[#0058B8] dark:!text-[#5AC8FA]' : ''
                          }`}
                        >
                          {openCommentCount > 0 ? openCommentCount : '0'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setEditorSizeMode((prev) => (prev === 'fit' ? 'auto' : 'fit'))
                        }
                        title={
                          editorSizeMode === 'fit'
                            ? 'Editor fits the window (click for auto-expanding height)'
                            : 'Editor auto-expands with text (click to fit editor box)'
                        }
                        className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                      >
                        {editorSizeMode === 'fit' ? (
                          <>
                            <Maximize2 className="h-3 w-3" />
                            <span className="hidden sm:inline">Fit box</span>
                          </>
                        ) : (
                          <>
                            <Rows3 className="h-3 w-3" />
                            <span className="hidden sm:inline">Auto height</span>
                          </>
                        )}
                      </button>
                      <span className="hidden whitespace-nowrap text-xs text-zinc-600/90 md:inline dark:text-zinc-300/80">
                        {saveLabel}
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

              {/* Main Glass Stage */}
              <section
                data-lg-surface
                className="glass-panel animate-glass-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
              >
                {workspaceSection === 'notes' ? (
                  activeFile ? (
                    <div className="flex min-h-0 flex-1 overflow-hidden">
                      <RichTextEditor
                        noteId={activeFile.id}
                        initialContent={activeFile.content}
                        theme={state.theme}
                        sizeMode={editorSizeMode}
                        activeCommentId={activeCommentId}
                        actionsRef={editorActionsRef}
                        onSelectComment={handleSelectComment}
                        onChange={handleContentChange}
                        onSaveNow={handleSaveNow}
                      />
                      {commentsOpen && (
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
                  />
                ) : workspaceSection === 'timelines' ? (
                  <TimelineWorkspace
                    projectTitle={activeProject.title}
                    timelines={activeTimelines}
                    activeTimelineId={activeTimeline?.id ?? null}
                    characters={activeCharacters}
                    highlightedEventId={highlightedEventId}
                    onClearHighlightedEvent={() => setHighlightedEventId(null)}
                    onSelectTimeline={setActiveTimelineId}
                    onChangeTimelines={handleChangeTimelines}
                    onCreateTimeline={() => setNewTimelineModalOpen(true)}
                    onDuplicateTimeline={handleDuplicateTimeline}
                    onDeleteTimeline={handleRequestDeleteTimeline}
                    onOpenCharacter={handleOpenCharacterFromTimeline}
                    onNotice={(text, tone = 'info') => setNotice({text, tone})}
                  />
                ) : workspaceSection === 'mindmaps' ? (
                  <MindMapWorkspace
                    mindMaps={activeMindMaps}
                    activeMindMapId={activeMindMap?.id ?? null}
                    characters={activeCharacters}
                    timelines={activeTimelines}
                    onSelectMindMap={setActiveMindMapId}
                    onChangeMindMaps={handleChangeMindMaps}
                    onCreateMindMap={handleCreateMindMap}
                    onDeleteMindMap={handleRequestDeleteMindMap}
                    onOpenCharacter={handleOpenCharacterFromTimeline}
                    onOpenTimelineEvent={handleOpenTimelineEvent}
                    onNotice={(text, tone = 'info') => setNotice({text, tone})}
                  />
                ) : workspaceSection === 'maps' ? (
                  <MapLibraryWorkspace
                    maps={activeMaps}
                    activeMapId={activeMap?.id ?? null}
                    characters={activeCharacters}
                    onSelectMap={setActiveMapId}
                    onChangeMaps={handleChangeMaps}
                    onDeleteMap={handleRequestDeleteMap}
                    onOpenCharacter={handleOpenCharacterFromTimeline}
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
                    onNotice={(text, tone = 'info') => setNotice({text, tone})}
                  />
                ) : (
                  <WorldCodexWorkspace
                    entries={activeWorldEntries}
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
        onChangeTheme={handleSetTheme}
        onChangeWallpapers={handleChangeWallpapers}
        onClose={() => setWallpaperModalOpen(false)}
        onError={(text) => setNotice({text, tone: 'error'})}
      />

      {/* Floating Glass Toast */}
      {notice && (
        <div
          role="status"
          className={`animate-glass-toast fixed bottom-5 right-5 z-40 flex max-w-md items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.68),0_18px_40px_-14px_rgba(15,23,42,0.38)] backdrop-blur-2xl backdrop-saturate-[190%] ${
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
    </div>
  );
}
