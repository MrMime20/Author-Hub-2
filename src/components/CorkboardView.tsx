import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlignHorizontalJustifyStart,
  Check,
  FilePlus2,
  FileText,
  FolderPlus,
  LayoutGrid,
  Link2,
  Maximize2,
  Pin,
  PinOff,
  Plus,
  Redo2,
  StickyNote,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ChapterStatus,
  CharacterProfile,
  Corkboard,
  CorkboardCard,
  CorkboardGroup,
  CorkboardLink,
  FileNode,
  StickyNoteColor,
} from '../types.ts';
import {countWordStats, generateId, stripHtml, type FlatNoteRef} from '../utils/storage.ts';
import {CharacterAvatar} from './CharacterAvatar.tsx';

export const CHAPTER_STATUS_OPTIONS: ChapterStatus[] = ['Outline', 'Draft', 'Revised', 'Final'];

export const CHAPTER_STATUS_STYLE: Record<ChapterStatus, string> = {
  Outline:
    'border-zinc-400/40 bg-zinc-500/10 text-zinc-700 dark:border-zinc-500/40 dark:bg-zinc-400/15 dark:text-zinc-300',
  Draft:
    'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-300',
  Revised:
    'border-[#007AFF]/35 bg-[#007AFF]/12 text-[#0058B8] dark:border-[#5AC8FA]/35 dark:bg-[#5AC8FA]/15 dark:text-[#7DD3FC]',
  Final:
    'border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-300',
};

const CARD_W = 246;
const CARD_H = 224;
const CARD_GAP_X = 34;
const CARD_GAP_Y = 38;

const STICKY_COLORS: StickyNoteColor[] = ['butter', 'cream', 'mint', 'sky', 'blush', 'lavender'];

const STICKY_PALETTE: Record<
  StickyNoteColor,
  {
    bg: string;
    border: string;
    pin: string;
    dot: string;
    groupBg: string;
    groupBorder: string;
  }
> = {
  butter: {
    bg: 'bg-[#FEF3B6] text-zinc-900',
    border: 'border-[#E6CF6E]',
    pin: '#dc2626',
    dot: '#FDE047',
    groupBg: 'bg-amber-200/20 dark:bg-amber-300/10',
    groupBorder: 'border-amber-500/45',
  },
  cream: {
    bg: 'bg-[#FAF6EE] text-zinc-900',
    border: 'border-[#DDD4C1]',
    pin: '#2563eb',
    dot: '#EFE7D6',
    groupBg: 'bg-stone-200/25 dark:bg-stone-300/10',
    groupBorder: 'border-stone-500/40',
  },
  mint: {
    bg: 'bg-[#DCF5E7] text-zinc-900',
    border: 'border-[#9AD8B6]',
    pin: '#059669',
    dot: '#6EE7B7',
    groupBg: 'bg-emerald-200/22 dark:bg-emerald-300/10',
    groupBorder: 'border-emerald-500/45',
  },
  sky: {
    bg: 'bg-[#DDF0FD] text-zinc-900',
    border: 'border-[#9BCBF0]',
    pin: '#0284c7',
    dot: '#7DD3FC',
    groupBg: 'bg-sky-200/22 dark:bg-sky-300/10',
    groupBorder: 'border-sky-500/45',
  },
  blush: {
    bg: 'bg-[#FCE3E8] text-zinc-900',
    border: 'border-[#EBB1BF]',
    pin: '#e11d48',
    dot: '#FDA4AF',
    groupBg: 'bg-rose-200/22 dark:bg-rose-300/10',
    groupBorder: 'border-rose-500/45',
  },
  lavender: {
    bg: 'bg-[#EDE4FD] text-zinc-900',
    border: 'border-[#C7B0EE]',
    pin: '#7c3aed',
    dot: '#C4B5FD',
    groupBg: 'bg-violet-200/22 dark:bg-violet-300/10',
    groupBorder: 'border-violet-500/45',
  },
};

function boardTextureStyle(texture: 'cork' | 'linen' | 'dots'): React.CSSProperties {
  if (texture === 'cork') {
    return {
      backgroundColor: '#b98d5d',
      backgroundImage: `
        radial-gradient(rgba(92, 58, 28, 0.28) 1px, transparent 1.4px),
        radial-gradient(rgba(255, 232, 198, 0.22) 1.2px, transparent 1.8px),
        radial-gradient(rgba(68, 42, 18, 0.2) 0.9px, transparent 1.3px),
        linear-gradient(135deg, rgba(255,255,255,0.06), rgba(62,36,14,0.12))
      `,
      backgroundSize: '18px 18px, 27px 27px, 13px 13px, 100% 100%',
      backgroundPosition: '0 0, 9px 11px, 5px 4px, 0 0',
    };
  }
  if (texture === 'linen') {
    return {
      backgroundImage: `
        linear-gradient(to right, rgba(100,116,139,0.09) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(100,116,139,0.09) 1px, transparent 1px)
      `,
      backgroundSize: '16px 16px',
    };
  }
  return {
    backgroundImage: 'radial-gradient(rgba(100,116,139,0.28) 1px, transparent 1px)',
    backgroundSize: '22px 22px',
  };
}

function defaultRotation(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return ((Math.abs(h) % 5) - 2) * 0.8; // -1.6deg .. +1.6deg
}

function statusToStickyColor(status?: ChapterStatus): StickyNoteColor {
  if (status === 'Outline') return 'cream';
  if (status === 'Revised') return 'sky';
  if (status === 'Final') return 'mint';
  return 'butter';
}

function buildSeedBoard(notes: FlatNoteRef[]): Corkboard {
  const now = new Date().toISOString();
  const cols = Math.max(2, Math.min(4, Math.ceil(Math.sqrt(Math.max(1, notes.length)))));
  const cards: CorkboardCard[] = notes.map((ref, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      id: generateId('cbcard'),
      noteId: ref.id,
      color: statusToStickyColor(ref.node.status),
      x: 56 + col * (CARD_W + CARD_GAP_X),
      y: 56 + row * (CARD_H + CARD_GAP_Y),
      rotation: defaultRotation(ref.id),
    };
  });
  return {
    id: generateId('cboard'),
    name: 'Main Board',
    cards,
    groups: [],
    texture: 'cork',
    createdAt: now,
    updatedAt: now,
  };
}

interface CorkboardViewProps {
  notes: FlatNoteRef[];
  activeFileId: string | null;
  characters: CharacterProfile[];
  corkboards: Corkboard[];
  onChangeCorkboards: (next: Corkboard[]) => void;
  onOpenNote: (fileId: string) => void;
  onUpdateNoteMeta: (
    fileId: string,
    patch: Partial<Pick<FileNode, 'status' | 'wordTarget' | 'synopsis' | 'povCharacterId'>>
  ) => void;
  onCreateNoteFromSticky: (title: string, synopsis: string) => string;
  onNotice?: (message: string) => void;
}

type DragMode =
  | {
      kind: 'pan';
      startX: number;
      startY: number;
      origPanX: number;
      origPanY: number;
    }
  | {
      kind: 'card';
      cardId: string;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
    }
  | {
      kind: 'group';
      groupId: string;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      childStartPositions: Array<{id: string; x: number; y: number}>;
    }
  | {
      kind: 'resize-group';
      groupId: string;
      startX: number;
      startY: number;
      origW: number;
      origH: number;
    };

export function CorkboardView({
  notes,
  activeFileId,
  characters,
  corkboards,
  onChangeCorkboards,
  onOpenNote,
  onUpdateNoteMeta,
  onCreateNoteFromSticky,
  onNotice,
}: CorkboardViewProps) {
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [renamingBoardId, setRenamingBoardId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteBoardId, setConfirmDeleteBoardId] = useState<string | null>(null);
  const [pinMenuOpen, setPinMenuOpen] = useState(false);
  const [pinSearch, setPinSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ChapterStatus>('all');
  const [pan, setPan] = useState({x: 0, y: 0});
  const [zoom, setZoom] = useState(0.95);
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [draggingGroupId, setDraggingGroupId] = useState<string | null>(null);
  const [stringMode, setStringMode] = useState(false);
  const [stringFromId, setStringFromId] = useState<string | null>(null);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [cardPosOverrides, setCardPosOverrides] = useState<Record<string, {x: number; y: number; rotation: number}> | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const worldLayerRef = useRef<HTMLDivElement>(null);
  const pinMenuRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragMode | null>(null);
  const cameraRafRef = useRef<number | null>(null);
  const cardAnimRafRef = useRef<number | null>(null);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;
  const justDraggedRef = useRef(false);
  const seededOnceRef = useRef(false);

  const cancelCameraAnim = (commitState: boolean) => {
    if (cameraRafRef.current !== null) {
      window.cancelAnimationFrame(cameraRafRef.current);
      cameraRafRef.current = null;
      if (commitState) {
        setPan({x: Math.round(panRef.current.x), y: Math.round(panRef.current.y)});
        setZoom(Number(zoomRef.current.toFixed(3)));
      }
    }
  };

  const cancelCardAnim = () => {
    if (cardAnimRafRef.current !== null) {
      window.cancelAnimationFrame(cardAnimRafRef.current);
      cardAnimRafRef.current = null;
    }
    setCardPosOverrides(null);
  };

  useEffect(() => {
    return () => {
      if (cardAnimRafRef.current !== null) {
        window.cancelAnimationFrame(cardAnimRafRef.current);
      }
    };
  }, []);

  const applyCameraImmediate = (px: number, py: number, z: number) => {
    panRef.current = {x: px, y: py};
    zoomRef.current = z;
    if (worldLayerRef.current) {
      worldLayerRef.current.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${z})`;
    }
  };

  useEffect(() => {
    return () => {
      if (cameraRafRef.current !== null) {
        window.cancelAnimationFrame(cameraRafRef.current);
        cameraRafRef.current = null;
      }
    };
  }, []);

  // Auto-seed a default board containing the project's scenes the first time Corkboard opens
  useEffect(() => {
    if (corkboards.length === 0 && !seededOnceRef.current) {
      seededOnceRef.current = true;
      const seeded = buildSeedBoard(notes);
      setActiveBoardId(seeded.id);
      onChangeCorkboards([seeded]);
    }
  }, [corkboards.length, notes, onChangeCorkboards]);

  const activeBoard = useMemo(() => {
    if (corkboards.length === 0) return null;
    return corkboards.find((b) => b.id === activeBoardId) ?? corkboards[0];
  }, [corkboards, activeBoardId]);

  const activeBoardRef = useRef(activeBoard);
  activeBoardRef.current = activeBoard;
  const corkboardsRef = useRef(corkboards);
  corkboardsRef.current = corkboards;
  const onChangeRef = useRef(onChangeCorkboards);
  onChangeRef.current = onChangeCorkboards;

  const noteMap = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);
  const charMap = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);

  // Close Pin Scene menu on outside click
  useEffect(() => {
    if (!pinMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (pinMenuRef.current && !pinMenuRef.current.contains(e.target as Node)) {
        setPinMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClick);
    return () => window.removeEventListener('mousedown', handleClick);
  }, [pinMenuOpen]);

  const updateActiveBoard = (
    updater: (board: Corkboard) => Corkboard,
    options?: {recordHistory?: boolean; coalesceKey?: string}
  ) => {
    const cur = activeBoardRef.current;
    if (!cur) return;
    if (options?.recordHistory !== false) {
      pushBoardHistory(cur, options?.coalesceKey);
    }
    const now = new Date().toISOString();
    const next = corkboardsRef.current.map((b) =>
      b.id === cur.id ? {...updater(b), updatedAt: now} : b
    );
    onChangeRef.current(next);
  };

  interface CorkboardSnapshot {
    cards: CorkboardCard[];
    groups: CorkboardGroup[];
    links: CorkboardLink[];
    texture?: 'cork' | 'linen' | 'dots';
  }
  const MAX_CB_HISTORY = 40;
  const CB_COALESCE_MS = 600;
  const historyPastRef = useRef<Map<string, CorkboardSnapshot[]>>(new Map());
  const historyFutureRef = useRef<Map<string, CorkboardSnapshot[]>>(new Map());
  const lastHistoryPushRef = useRef<{boardId: string; key: string; at: number} | null>(null);
  const [, setHistoryVersion] = useState(0);

  const cloneBoardSnap = (board: Corkboard): CorkboardSnapshot => ({
    cards: structuredClone(board.cards),
    groups: structuredClone(board.groups),
    links: structuredClone(board.links ?? []),
    texture: board.texture,
  });

  const pushBoardHistory = (board: Corkboard, coalesceKey?: string) => {
    const nowMs = Date.now();
    const prev = lastHistoryPushRef.current;
    const shouldCoalesce =
      Boolean(coalesceKey) &&
      prev !== null &&
      prev.boardId === board.id &&
      prev.key === coalesceKey &&
      nowMs - prev.at < CB_COALESCE_MS;
    if (!shouldCoalesce) {
      const past = historyPastRef.current.get(board.id) ?? [];
      historyPastRef.current.set(board.id, [...past.slice(-(MAX_CB_HISTORY - 1)), cloneBoardSnap(board)]);
      historyFutureRef.current.set(board.id, []);
      setHistoryVersion((v) => v + 1);
    }
    lastHistoryPushRef.current = coalesceKey ? {boardId: board.id, key: coalesceKey, at: nowMs} : null;
  };

  const canUndoBoard = activeBoard
    ? (historyPastRef.current.get(activeBoard.id)?.length ?? 0) > 0
    : false;
  const canRedoBoard = activeBoard
    ? (historyFutureRef.current.get(activeBoard.id)?.length ?? 0) > 0
    : false;

  const handleUndoBoard = () => {
    const cur = activeBoardRef.current;
    if (!cur) return;
    const past = historyPastRef.current.get(cur.id) ?? [];
    if (past.length === 0) return;
    const prevSnap = past[past.length - 1];
    historyPastRef.current.set(cur.id, past.slice(0, -1));
    const future = historyFutureRef.current.get(cur.id) ?? [];
    historyFutureRef.current.set(cur.id, [cloneBoardSnap(cur), ...future.slice(0, MAX_CB_HISTORY - 1)]);
    lastHistoryPushRef.current = null;
    setHistoryVersion((v) => v + 1);
    const now = new Date().toISOString();
    onChangeRef.current(
      corkboardsRef.current.map((b) =>
        b.id === cur.id
          ? {
              ...b,
              cards: prevSnap.cards,
              groups: prevSnap.groups,
              links: prevSnap.links,
              texture: prevSnap.texture,
              updatedAt: now,
            }
          : b
      )
    );
    setSelectedLinkId(null);
  };

  const handleRedoBoard = () => {
    const cur = activeBoardRef.current;
    if (!cur) return;
    const future = historyFutureRef.current.get(cur.id) ?? [];
    if (future.length === 0) return;
    const nextSnap = future[0];
    const past = historyPastRef.current.get(cur.id) ?? [];
    historyPastRef.current.set(cur.id, [...past.slice(-(MAX_CB_HISTORY - 1)), cloneBoardSnap(cur)]);
    historyFutureRef.current.set(cur.id, future.slice(1));
    lastHistoryPushRef.current = null;
    setHistoryVersion((v) => v + 1);
    const now = new Date().toISOString();
    onChangeRef.current(
      corkboardsRef.current.map((b) =>
        b.id === cur.id
          ? {
              ...b,
              cards: nextSnap.cards,
              groups: nextSnap.groups,
              links: nextSnap.links,
              texture: nextSnap.texture,
              updatedAt: now,
            }
          : b
      )
    );
    setSelectedLinkId(null);
  };

  const handleUndoBoardRef = useRef(handleUndoBoard);
  handleUndoBoardRef.current = handleUndoBoard;
  const handleRedoBoardRef = useRef(handleRedoBoard);
  handleRedoBoardRef.current = handleRedoBoard;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      const boardId = activeBoardRef.current?.id;
      if (!boardId) return;
      if (key === 'z' && !e.shiftKey) {
        if ((historyPastRef.current.get(boardId)?.length ?? 0) > 0) {
          e.preventDefault();
          handleUndoBoardRef.current();
        }
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        if ((historyFutureRef.current.get(boardId)?.length ?? 0) > 0) {
          e.preventDefault();
          handleRedoBoardRef.current();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Global pointer drag handler for cards, groups, group resize, and panning (RAF-throttled)
  useEffect(() => {
    let rafId: number | null = null;
    let pending: {clientX: number; clientY: number} | null = null;

    const flushMove = (clientX: number, clientY: number) => {
      const drag = dragRef.current;
      if (!drag) return;
      const z = zoomRef.current;
      const dx = (clientX - drag.startX) / z;
      const dy = (clientY - drag.startY) / z;

      if (Math.hypot(clientX - drag.startX, clientY - drag.startY) > 4) {
        justDraggedRef.current = true;
      }

      if (drag.kind === 'pan') {
        setPan({
          x: drag.origPanX + (clientX - drag.startX),
          y: drag.origPanY + (clientY - drag.startY),
        });
        return;
      }

      if (drag.kind === 'card') {
        updateActiveBoard(
          (board) => ({
            ...board,
            cards: board.cards.map((c) =>
              c.id === drag.cardId
                ? {...c, x: Math.round(drag.origX + dx), y: Math.round(drag.origY + dy)}
                : c
            ),
          }),
          {recordHistory: false}
        );
        return;
      }

      if (drag.kind === 'group') {
        const childMap = new Map(drag.childStartPositions.map((p) => [p.id, p]));
        updateActiveBoard(
          (board) => ({
            ...board,
            groups: board.groups.map((g) =>
              g.id === drag.groupId
                ? {...g, x: Math.round(drag.origX + dx), y: Math.round(drag.origY + dy)}
                : g
            ),
            cards: board.cards.map((c) => {
              const orig = childMap.get(c.id);
              return orig
                ? {...c, x: Math.round(orig.x + dx), y: Math.round(orig.y + dy)}
                : c;
            }),
          }),
          {recordHistory: false}
        );
        return;
      }

      if (drag.kind === 'resize-group') {
        updateActiveBoard(
          (board) => ({
            ...board,
            groups: board.groups.map((g) =>
              g.id === drag.groupId
                ? {
                    ...g,
                    width: Math.max(240, Math.round(drag.origW + dx)),
                    height: Math.max(190, Math.round(drag.origH + dy)),
                  }
                : g
            ),
          }),
          {recordHistory: false}
        );
      }
    };

    const handleMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      pending = {clientX: e.clientX, clientY: e.clientY};
      if (rafId === null) {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          const p = pending;
          pending = null;
          if (p) flushMove(p.clientX, p.clientY);
        });
      }
    };

    const handleUp = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (pending) {
        const p = pending;
        pending = null;
        flushMove(p.clientX, p.clientY);
      }
      if (!dragRef.current) return;
      dragRef.current = null;
      setDraggingCardId(null);
      setDraggingGroupId(null);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      if (justDraggedRef.current) {
        window.setTimeout(() => {
          justDraggedRef.current = false;
        }, 90);
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      pending = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, []);

  // Mouse wheel zoom centered on stage
  const handleWheel = (e: React.WheelEvent) => {
    cancelCameraAnim(true);
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.09 : 0.92;
      setZoom((prev) => Math.max(0.35, Math.min(1.8, Number((prev * factor).toFixed(3)))));
      return;
    }
    setPan((prev) => ({x: prev.x - e.deltaX, y: prev.y - e.deltaY}));
  };

  const getViewportSpawnPoint = (): {x: number; y: number} => {
    const rect = stageRef.current?.getBoundingClientRect();
    const cx = rect ? rect.width / 2 : 420;
    const cy = rect ? rect.height / 2 : 260;
    const worldX = (cx - panRef.current.x) / zoomRef.current - CARD_W / 2;
    const worldY = (cy - panRef.current.y) / zoomRef.current - CARD_H / 2;
    const jitter = ((activeBoard?.cards.length ?? 0) % 5) * 24 - 48;
    return {x: Math.round(worldX + jitter), y: Math.round(worldY + jitter * 0.6)};
  };

  const animateCameraTo = (targetPanX: number, targetPanY: number, targetZoom: number) => {
    cancelCameraAnim(false);
    const rect = stageRef.current?.getBoundingClientRect();
    const halfW = rect ? rect.width / 2 : 420;
    const halfH = rect ? rect.height / 2 : 260;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      applyCameraImmediate(targetPanX, targetPanY, targetZoom);
      setPan({x: targetPanX, y: targetPanY});
      setZoom(targetZoom);
      return;
    }

    const startZoom = Math.max(0.08, zoomRef.current);
    const startPanX = panRef.current.x;
    const startPanY = panRef.current.y;
    const startCX = (halfW - startPanX) / startZoom;
    const startCY = (halfH - startPanY) / startZoom;
    const targetCX = (halfW - targetPanX) / targetZoom;
    const targetCY = (halfH - targetPanY) / targetZoom;
    const worldDist = Math.hypot(targetCX - startCX, targetCY - startCY);
    const zoomRatio = Math.max(startZoom / targetZoom, targetZoom / startZoom);

    const skipDip = worldDist < 36 && zoomRatio < 1.1;
    const duration = skipDip ? 360 : Math.min(1150, Math.max(760, 680 + worldDist * 0.22));

    const startLogZ = Math.log(startZoom);
    const targetLogZ = Math.log(targetZoom);
    const minEndZoom = Math.min(startZoom, targetZoom);
    const dipRatio = Math.min(0.54, Math.max(0.24, worldDist / 1300));
    const midZoom = skipDip ? minEndZoom : Math.max(0.16, minEndZoom * (1 - dipRatio));
    const midLogZ = Math.log(midZoom);

    const smoothstep01 = (v: number) => {
      const x = Math.max(0, Math.min(1, v));
      return x * x * (3 - 2 * x);
    };
    const easeInOutCubic = (v: number) => {
      const x = Math.max(0, Math.min(1, v));
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    };

    const startTime = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      if (t >= 1) {
        applyCameraImmediate(targetPanX, targetPanY, targetZoom);
        setPan({x: targetPanX, y: targetPanY});
        setZoom(targetZoom);
        cameraRafRef.current = null;
        return;
      }

      let cx: number;
      let cy: number;
      let z: number;

      if (skipDip) {
        const u = easeInOutCubic(t);
        cx = startCX + (targetCX - startCX) * u;
        cy = startCY + (targetCY - startCY) * u;
        z = Math.exp(startLogZ + (targetLogZ - startLogZ) * u);
      } else {
        // 1) Pull back out, 2) glide across the board, 3) zoom smoothly back in
        const panU = easeInOutCubic((t - 0.14) / 0.72);
        cx = startCX + (targetCX - startCX) * panU;
        cy = startCY + (targetCY - startCY) * panU;

        let logZ: number;
        if (t < 0.4) {
          logZ = startLogZ + (midLogZ - startLogZ) * smoothstep01(t / 0.4);
        } else if (t < 0.56) {
          logZ = midLogZ;
        } else {
          logZ = midLogZ + (targetLogZ - midLogZ) * smoothstep01((t - 0.56) / 0.44);
        }
        z = Math.exp(logZ);
      }

      applyCameraImmediate(halfW - cx * z, halfH - cy * z, z);
      cameraRafRef.current = window.requestAnimationFrame(step);
    };

    cameraRafRef.current = window.requestAnimationFrame(step);
  };

  const handleFitBoard = () => {
    const board = activeBoardRef.current;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!board || !rect || (board.cards.length === 0 && board.groups.length === 0)) {
      animateCameraTo(0, 0, 0.95);
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of board.cards) {
      minX = Math.min(minX, c.x);
      minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x + CARD_W);
      maxY = Math.max(maxY, c.y + CARD_H);
    }
    for (const g of board.groups) {
      minX = Math.min(minX, g.x);
      minY = Math.min(minY, g.y);
      maxX = Math.max(maxX, g.x + g.width);
      maxY = Math.max(maxY, g.y + g.height);
    }
    const bw = Math.max(200, maxX - minX);
    const bh = Math.max(200, maxY - minY);
    const pad = 64;
    const nextZoom = Number(
      Math.max(
        0.35,
        Math.min(1.15, (rect.width - pad) / bw, (rect.height - pad) / bh)
      ).toFixed(3)
    );
    const nextPanX = Math.round((rect.width - bw * nextZoom) / 2 - minX * nextZoom);
    const nextPanY = Math.round((rect.height - bh * nextZoom) / 2 - minY * nextZoom);
    animateCameraTo(nextPanX, nextPanY, nextZoom);
  };

  const handleCreateBoard = () => {
    const now = new Date().toISOString();
    const newBoard: Corkboard = {
      id: generateId('cboard'),
      name: `Board ${corkboards.length + 1}`,
      cards: [],
      groups: [],
      texture: activeBoard?.texture ?? 'cork',
      createdAt: now,
      updatedAt: now,
    };
    onChangeCorkboards([...corkboards, newBoard]);
    setActiveBoardId(newBoard.id);
    setPan({x: 0, y: 0});
    setZoom(0.95);
    setRenamingBoardId(newBoard.id);
    setRenameDraft(newBoard.name);
  };

  const handleDeleteBoard = (boardId: string) => {
    if (corkboards.length <= 1) return;
    const next = corkboards.filter((b) => b.id !== boardId);
    onChangeCorkboards(next);
    if (activeBoardId === boardId) setActiveBoardId(next[0]?.id ?? null);
    setConfirmDeleteBoardId(null);
    onNotice?.('Corkboard removed. Your book notes are untouched.');
  };

  const commitRenameBoard = () => {
    if (!renamingBoardId) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onChangeCorkboards(
        corkboards.map((b) => (b.id === renamingBoardId ? {...b, name: trimmed} : b))
      );
    }
    setRenamingBoardId(null);
  };

  const handlePinNote = (noteId: string) => {
    const ref = noteMap.get(noteId);
    if (!ref || !activeBoard) return;
    if (activeBoard.cards.some((c) => c.noteId === noteId)) return;
    const spawn = getViewportSpawnPoint();
    const card: CorkboardCard = {
      id: generateId('cbcard'),
      noteId,
      color: statusToStickyColor(ref.node.status),
      x: spawn.x,
      y: spawn.y,
      rotation: defaultRotation(noteId),
    };
    updateActiveBoard((b) => ({...b, cards: [...b.cards, card]}));
    onNotice?.(`Pinned "${ref.name}" to ${activeBoard.name}.`);
  };

  const handlePinAllUnpinned = () => {
    if (!activeBoard) return;
    const pinnedSet = new Set(activeBoard.cards.map((c) => c.noteId).filter(Boolean));
    const missing = notes.filter((n) => !pinnedSet.has(n.id));
    if (missing.length === 0) return;
    const baseY =
      activeBoard.cards.length > 0
        ? Math.max(...activeBoard.cards.map((c) => c.y)) + CARD_H + CARD_GAP_Y
        : 56;
    const cols = Math.max(2, Math.min(4, Math.ceil(Math.sqrt(missing.length))));
    const newCards: CorkboardCard[] = missing.map((ref, idx) => ({
      id: generateId('cbcard'),
      noteId: ref.id,
      color: statusToStickyColor(ref.node.status),
      x: 56 + (idx % cols) * (CARD_W + CARD_GAP_X),
      y: baseY + Math.floor(idx / cols) * (CARD_H + CARD_GAP_Y),
      rotation: defaultRotation(ref.id),
    }));
    updateActiveBoard((b) => ({...b, cards: [...b.cards, ...newCards]}));
    setPinMenuOpen(false);
    onNotice?.(`Pinned ${newCards.length} scene${newCards.length === 1 ? '' : 's'} to board.`);
  };

  const handleAddStickyNote = () => {
    if (!activeBoard) return;
    const spawn = getViewportSpawnPoint();
    const card: CorkboardCard = {
      id: generateId('cbcard'),
      title: 'New sticky note',
      body: '',
      color: 'butter',
      x: spawn.x,
      y: spawn.y,
      rotation: defaultRotation(String(Date.now())),
    };
    updateActiveBoard((b) => ({...b, cards: [...b.cards, card]}));
  };

  const handleAddGroup = () => {
    if (!activeBoard) return;
    const spawn = getViewportSpawnPoint();
    const group: CorkboardGroup = {
      id: generateId('cbgrp'),
      label: `Act / Group ${activeBoard.groups.length + 1}`,
      color: STICKY_COLORS[activeBoard.groups.length % STICKY_COLORS.length],
      x: spawn.x - 100,
      y: spawn.y - 60,
      width: CARD_W * 2 + CARD_GAP_X + 56,
      height: CARD_H + 104,
    };
    updateActiveBoard((b) => ({...b, groups: [...b.groups, group]}));
  };

  const animateCardsTo = (updatedCards: CorkboardCard[]) => {
    if (!activeBoard || updatedCards.length === 0) return;
    if (cardAnimRafRef.current !== null) {
      window.cancelAnimationFrame(cardAnimRafRef.current);
      cardAnimRafRef.current = null;
    }

    const startMap = new Map<string, {x: number; y: number; rotation: number}>();
    for (const c of activeBoard.cards) {
      const cur = cardPosOverrides?.[c.id];
      startMap.set(c.id, {
        x: cur ? cur.x : c.x,
        y: cur ? cur.y : c.y,
        rotation: cur ? cur.rotation : (c.rotation ?? 0),
      });
    }

    const targetMap = new Map<string, {x: number; y: number; rotation: number}>();
    let movedAny = false;
    for (const c of updatedCards) {
      const s = startMap.get(c.id) ?? {x: c.x, y: c.y, rotation: c.rotation ?? 0};
      const rot = c.rotation ?? 0;
      targetMap.set(c.id, {x: c.x, y: c.y, rotation: rot});
      if (Math.hypot(c.x - s.x, c.y - s.y) > 0.75 || Math.abs(rot - s.rotation) > 0.25) {
        movedAny = true;
      }
    }

    // Smoothly frame the destination layout right alongside the sliding cards
    const rect = stageRef.current?.getBoundingClientRect();
    if (rect) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const c of updatedCards) {
        minX = Math.min(minX, c.x);
        minY = Math.min(minY, c.y);
        maxX = Math.max(maxX, c.x + CARD_W);
        maxY = Math.max(maxY, c.y + CARD_H);
      }
      for (const g of activeBoard.groups) {
        minX = Math.min(minX, g.x);
        minY = Math.min(minY, g.y);
        maxX = Math.max(maxX, g.x + g.width);
        maxY = Math.max(maxY, g.y + g.height);
      }
      const bw = Math.max(200, maxX - minX);
      const bh = Math.max(200, maxY - minY);
      const pad = 64;
      const nextZoom = Number(
        Math.max(0.35, Math.min(1.15, (rect.width - pad) / bw, (rect.height - pad) / bh)).toFixed(3)
      );
      const nextPanX = Math.round((rect.width - bw * nextZoom) / 2 - minX * nextZoom);
      const nextPanY = Math.round((rect.height - bh * nextZoom) / 2 - minY * nextZoom);
      animateCameraTo(nextPanX, nextPanY, nextZoom);
    }

    if (!movedAny) {
      return;
    }

    const duration = 440;
    const t0 = performance.now();

    const step = (now: number) => {
      const raw = Math.min(1, (now - t0) / duration);
      // Smooth cubic ease-out glide with subtle settle
      const eased = 1 - Math.pow(1 - raw, 3);
      const frame: Record<string, {x: number; y: number; rotation: number}> = {};
      for (const c of updatedCards) {
        const s = startMap.get(c.id) ?? {x: c.x, y: c.y, rotation: c.rotation ?? 0};
        const t = targetMap.get(c.id)!;
        frame[c.id] = {
          x: s.x + (t.x - s.x) * eased,
          y: s.y + (t.y - s.y) * eased,
          rotation: s.rotation + (t.rotation - s.rotation) * eased,
        };
      }
      setCardPosOverrides(frame);

      if (raw < 1) {
        cardAnimRafRef.current = window.requestAnimationFrame(step);
      } else {
        cardAnimRafRef.current = null;
        setCardPosOverrides(null);
        updateActiveBoard((b) => ({...b, cards: updatedCards}));
      }
    };

    cardAnimRafRef.current = window.requestAnimationFrame(step);
  };

  const handleLineUp = () => {
    if (!activeBoard || activeBoard.cards.length === 0) return;
    const sorted = [...activeBoard.cards].sort((a, b) => a.x - b.x || a.y - b.y);
    const startX = 56;
    const startY = 84;
    const updated = sorted.map((c, idx) => ({
      ...c,
      x: startX + idx * (CARD_W + 26),
      y: startY,
      rotation: 0,
    }));
    animateCardsTo(updated);
  };

  const handleArrangeGrid = () => {
    if (!activeBoard || activeBoard.cards.length === 0) return;
    const sorted = [...activeBoard.cards].sort((a, b) => a.y - b.y || a.x - b.x);
    const cols = Math.max(2, Math.min(4, Math.ceil(Math.sqrt(sorted.length))));
    const updated = sorted.map((c, idx) => ({
      ...c,
      x: 56 + (idx % cols) * (CARD_W + CARD_GAP_X),
      y: 64 + Math.floor(idx / cols) * (CARD_H + CARD_GAP_Y),
      rotation: defaultRotation(c.id),
    }));
    animateCardsTo(updated);
  };

  const handleConvertStickyToNote = (card: CorkboardCard) => {
    const newNoteId = onCreateNoteFromSticky(
      (card.title ?? '').trim() || 'Untitled Scene',
      card.body ?? ''
    );
    updateActiveBoard((b) => ({
      ...b,
      cards: b.cards.map((c) =>
        c.id === card.id ? {...c, noteId: newNoteId, title: undefined, body: undefined} : c
      ),
    }));
    onNotice?.('Converted sticky note into a chapter note.');
  };

  const handleRemoveCard = (card: CorkboardCard) => {
    updateActiveBoard((b) => ({
      ...b,
      cards: b.cards.filter((c) => c.id !== card.id),
      links: (b.links ?? []).filter((l) => l.fromCardId !== card.id && l.toCardId !== card.id),
    }));
    if (stringFromId === card.id) setStringFromId(null);
    if (card.noteId) {
      const ref = noteMap.get(card.noteId);
      onNotice?.(`Took "${ref?.name ?? 'scene'}" off the board (note kept safely).`);
    }
  };

  const handleStringCardClick = (cardId: string) => {
    if (!stringFromId) {
      setStringFromId(cardId);
      return;
    }
    if (stringFromId === cardId) {
      setStringFromId(null);
      return;
    }
    const existing = (activeBoard?.links ?? []).find(
      (l) =>
        (l.fromCardId === stringFromId && l.toCardId === cardId) ||
        (l.fromCardId === cardId && l.toCardId === stringFromId)
    );
    if (existing) {
      setSelectedLinkId(existing.id);
      setStringFromId(null);
      onNotice?.('Those two sticky notes are already linked.');
      return;
    }
    const newLink: CorkboardLink = {
      id: generateId('cblink'),
      fromCardId: stringFromId,
      toCardId: cardId,
      color: '#dc2626',
    };
    updateActiveBoard((b) => ({...b, links: [...(b.links ?? []), newLink]}));
    setStringFromId(null);
    setSelectedLinkId(newLink.id);
    onNotice?.('Pinned a string between sticky notes.');
  };

  const pinnedNoteIds = useMemo(
    () => new Set((activeBoard?.cards ?? []).map((c) => c.noteId).filter(Boolean) as string[]),
    [activeBoard?.cards]
  );

  const unpinnedNotes = useMemo(() => {
    const q = pinSearch.trim().toLowerCase();
    return notes.filter(
      (n) =>
        !pinnedNoteIds.has(n.id) &&
        (!q || n.name.toLowerCase().includes(q) || n.folderPath.toLowerCase().includes(q))
    );
  }, [notes, pinnedNoteIds, pinSearch]);

  if (!activeBoard) {
    return null;
  }

  const texture = activeBoard.texture ?? 'cork';

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {/* Board Tabs & Controls Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-900/10 px-3 py-2 dark:border-white/10">
        {/* Multi-board selector tabs */}
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {corkboards.map((board) => {
            const isActive = board.id === activeBoard.id;
            const isRenaming = renamingBoardId === board.id;
            return (
              <div
                key={board.id}
                className={`group flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  isActive
                    ? 'border-[#007AFF]/50 bg-[#007AFF] text-white shadow-sm'
                    : 'border-zinc-900/10 bg-zinc-900/[0.05] text-zinc-700 hover:bg-zinc-900/[0.1] dark:border-white/10 dark:bg-white/[0.07] dark:text-zinc-200 dark:hover:bg-white/[0.12]'
                }`}
              >
                {isRenaming ? (
                  <input
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={commitRenameBoard}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRenameBoard();
                      if (e.key === 'Escape') setRenamingBoardId(null);
                    }}
                    className="w-24 rounded bg-white/95 px-1 text-[11px] text-zinc-900 outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveBoardId(board.id);
                      setConfirmDeleteBoardId(null);
                    }}
                    onDoubleClick={() => {
                      setRenamingBoardId(board.id);
                      setRenameDraft(board.name);
                    }}
                    title="Double-click to rename board"
                    className="max-w-[130px] truncate"
                  >
                    {board.name}
                  </button>
                )}
                {isActive && corkboards.length > 1 && !isRenaming && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteBoardId(board.id)}
                    title="Remove this corkboard"
                    aria-label={`Remove ${board.name}`}
                    className="ml-0.5 rounded-full p-0.5 opacity-75 transition hover:bg-white/25 hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={handleCreateBoard}
            title="Create another corkboard"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-zinc-400/70 text-zinc-600 transition hover:border-[#007AFF] hover:text-[#007AFF] dark:border-white/25 dark:text-zinc-300 dark:hover:border-[#5AC8FA] dark:hover:text-[#5AC8FA]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          {confirmDeleteBoardId === activeBoard.id && (
            <div className="flex items-center gap-1 rounded-full border border-red-400/50 bg-red-500/10 px-2 py-0.5 text-[10.5px] text-red-700 dark:text-red-300">
              <span>Delete board?</span>
              <button
                type="button"
                onClick={() => handleDeleteBoard(activeBoard.id)}
                className="font-semibold underline"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteBoardId(null)}
                className="opacity-75 hover:opacity-100"
              >
                No
              </button>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Pin Scene Picker */}
          <div ref={pinMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setPinMenuOpen((o) => !o)}
              className="glass-btn px-2.5 py-1 text-[11px] font-medium"
            >
              <Pin className="h-3 w-3" />
              Pin Scene
              {unpinnedNotes.length > 0 && (
                <span className="ml-0.5 rounded-full bg-zinc-900/10 px-1.5 text-[10px] tabular-nums dark:bg-white/15">
                  {unpinnedNotes.length}
                </span>
              )}
            </button>

            {pinMenuOpen && (
              <div className="absolute right-0 top-full z-40 mt-1.5 w-64 overflow-hidden rounded-2xl border border-zinc-900/12 bg-white/96 p-2 shadow-xl backdrop-blur-xl dark:border-white/15 dark:bg-zinc-900/96">
                <input
                  value={pinSearch}
                  onChange={(e) => setPinSearch(e.target.value)}
                  placeholder="Find a scene to pin..."
                  className="mb-1.5 w-full rounded-lg border border-zinc-900/10 bg-zinc-900/[0.04] px-2.5 py-1.5 text-[11.5px] text-zinc-800 outline-none focus:border-[#007AFF]/60 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-100"
                />
                {unpinnedNotes.length === 0 ? (
                  <p className="px-2 py-3 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
                    All book scenes are already on this board.
                  </p>
                ) : (
                  <>
                    <div className="max-h-52 space-y-0.5 overflow-y-auto">
                      {unpinnedNotes.map((ref) => (
                        <button
                          key={ref.id}
                          type="button"
                          onClick={() => handlePinNote(ref.id)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] text-zinc-800 transition hover:bg-[#007AFF]/10 dark:text-zinc-100 dark:hover:bg-[#5AC8FA]/15"
                        >
                          <span className="truncate font-medium">{ref.name}</span>
                          <span className="shrink-0 text-[10px] text-zinc-400">
                            {ref.folderPath || 'Note'}
                          </span>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handlePinAllUnpinned}
                      className="mt-1.5 w-full rounded-lg bg-[#007AFF]/12 py-1 text-[11px] font-semibold text-[#0058B8] transition hover:bg-[#007AFF]/20 dark:bg-[#5AC8FA]/15 dark:text-[#7DD3FC]"
                    >
                      Pin all {unpinnedNotes.length} unpinned
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleAddStickyNote}
            className="glass-btn px-2.5 py-1 text-[11px] font-medium"
            title="Add a standalone sticky note"
          >
            <StickyNote className="h-3 w-3" />
            Sticky
          </button>
          <button
            type="button"
            onClick={handleAddGroup}
            className="glass-btn px-2.5 py-1 text-[11px] font-medium"
            title="Add a labeled group area to cluster sticky notes"
          >
            <FolderPlus className="h-3 w-3" />
            Group
          </button>
          <button
            type="button"
            onClick={() => {
              setStringMode((v) => !v);
              setStringFromId(null);
              setSelectedLinkId(null);
            }}
            className={`px-2.5 py-1 text-[11px] font-medium ${
              stringMode
                ? 'rounded-full border border-red-500/60 bg-red-600 text-white shadow-sm'
                : 'glass-btn'
            }`}
            title="Connect sticky notes with red string"
          >
            <Link2 className="h-3 w-3" />
            {stringMode ? (stringFromId ? 'Pick target' : 'String on') : 'String'}
          </button>
          <button
            type="button"
            onClick={handleLineUp}
            className="glass-btn px-2.5 py-1 text-[11px] font-medium"
            title="Arrange sticky notes in one straight horizontal line"
          >
            <AlignHorizontalJustifyStart className="h-3 w-3" />
            Line up
          </button>
          <button
            type="button"
            onClick={handleArrangeGrid}
            className="glass-btn px-2.5 py-1 text-[11px] font-medium"
            title="Arrange sticky notes into a neat grid"
          >
            <LayoutGrid className="h-3 w-3" />
            Grid
          </button>
          <div className="ml-0.5 flex items-center gap-0.5 border-l border-zinc-900/10 pl-1.5 dark:border-white/10">
            <button
              type="button"
              onClick={handleUndoBoard}
              disabled={!canUndoBoard}
              title="Undo (Ctrl/Cmd+Z)"
              aria-label="Undo corkboard action"
              className="glass-icon-btn h-7 w-7 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedoBoard}
              disabled={!canRedoBoard}
              title="Redo (Ctrl/Cmd+Shift+Z)"
              aria-label="Redo corkboard action"
              className="glass-icon-btn h-7 w-7 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Subtle secondary strip: Status highlight filter + board texture + zoom */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-900/10 bg-white/30 px-3 py-1.5 text-[10.5px] dark:border-white/10 dark:bg-zinc-950/25">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-full px-2 py-0.5 font-medium transition ${
              statusFilter === 'all'
                ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-900/[0.07] dark:text-zinc-300 dark:hover:bg-white/[0.1]'
            }`}
          >
            All · {activeBoard.cards.length}
          </button>
          {CHAPTER_STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(statusFilter === st ? 'all' : st)}
              className={`rounded-full px-2 py-0.5 font-medium transition ${
                statusFilter === st
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-900/[0.07] dark:text-zinc-300 dark:hover:bg-white/[0.1]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-full border border-zinc-900/10 bg-white/50 p-0.5 dark:border-white/10 dark:bg-zinc-900/50">
            {(['cork', 'linen', 'dots'] as const).map((tex) => (
              <button
                key={tex}
                type="button"
                onClick={() => updateActiveBoard((b) => ({...b, texture: tex}))}
                className={`rounded-full px-2 py-0.5 capitalize transition ${
                  texture === tex
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {tex}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                cancelCameraAnim(true);
                setZoom((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))));
              }}
              aria-label="Zoom out"
              className="rounded-md p-1 text-zinc-600 hover:bg-zinc-900/[0.08] dark:text-zinc-300 dark:hover:bg-white/[0.1]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-9 text-center tabular-nums text-zinc-600 dark:text-zinc-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => {
                cancelCameraAnim(true);
                setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))));
              }}
              aria-label="Zoom in"
              className="rounded-md p-1 text-zinc-600 hover:bg-zinc-900/[0.08] dark:text-zinc-300 dark:hover:bg-white/[0.1]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFitBoard}
              title="Fit all sticky notes to screen"
              aria-label="Fit board"
              className="ml-0.5 rounded-md p-1 text-zinc-600 hover:bg-zinc-900/[0.08] dark:text-zinc-300 dark:hover:bg-white/[0.1]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Freeform Corkboard Canvas */}
      <div
        ref={stageRef}
        onWheel={handleWheel}
        onPointerDown={(e) => {
          cancelCameraAnim(true);
          if (e.button !== 0) return;
          const target = e.target as HTMLElement | null;
          if (target?.closest('[data-cb-card], [data-cb-group], [data-cb-link], button, input, textarea, select')) {
            return;
          }
          setSelectedLinkId(null);
          if (stringMode && stringFromId) {
            setStringFromId(null);
            return;
          }
          dragRef.current = {
            kind: 'pan',
            startX: e.clientX,
            startY: e.clientY,
            origPanX: pan.x,
            origPanY: pan.y,
          };
          document.body.style.cursor = 'grabbing';
        }}
        className={`relative min-h-0 flex-1 overflow-hidden ${
          texture === 'cork' ? '' : 'bg-zinc-100/75 dark:bg-zinc-950/60'
        } cursor-grab`}
        style={boardTextureStyle(texture)}
      >
        {/* Subtle wooden rim vignette on cork texture */}
        {texture === 'cork' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 shadow-[inset_0_0_64px_rgba(52,30,10,0.45)]"
          />
        )}

        {/* World layer */}
        <div
          ref={worldLayerRef}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: '0 0',
            willChange: 'transform',
          }}
          className="absolute left-0 top-0"
        >
          {/* Group frames layer (sits visually behind sticky notes) */}
          {activeBoard.groups.map((group) => {
            const pal = STICKY_PALETTE[group.color];
            const isDragging = draggingGroupId === group.id;
            return (
              <div
                key={group.id}
                data-cb-group
                style={{
                  left: group.x,
                  top: group.y,
                  width: group.width,
                  height: group.height,
                }}
                className={`absolute rounded-3xl border-2 border-dashed ${pal.groupBg} ${pal.groupBorder} ${
                  isDragging ? 'ring-2 ring-[#007AFF]/50' : ''
                }`}
              >
                {/* Draggable group header bar */}
                <div
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    if ((e.target as HTMLElement | null)?.closest('input, button')) return;
                    e.stopPropagation();
                    const childStartPositions = activeBoard.cards
                      .filter((c) => {
                        const cx = c.x + CARD_W / 2;
                        const cy = c.y + CARD_H / 2;
                        return (
                          cx >= group.x &&
                          cx <= group.x + group.width &&
                          cy >= group.y &&
                          cy <= group.y + group.height
                        );
                      })
                      .map((c) => ({id: c.id, x: c.x, y: c.y}));
                    pushBoardHistory(activeBoard);
                    dragRef.current = {
                      kind: 'group',
                      groupId: group.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: group.x,
                      origY: group.y,
                      childStartPositions,
                    };
                    setDraggingGroupId(group.id);
                    document.body.style.userSelect = 'none';
                    document.body.style.cursor = 'grabbing';
                  }}
                  className="flex cursor-grab items-center justify-between gap-2 px-3 py-2 active:cursor-grabbing"
                >
                  <input
                    value={group.label}
                    onChange={(e) =>
                      updateActiveBoard(
                        (b) => ({
                          ...b,
                          groups: b.groups.map((g) =>
                            g.id === group.id ? {...g, label: e.target.value} : g
                          ),
                        }),
                        {coalesceKey: `grp-label:${group.id}`}
                      )
                    }
                    className="min-w-0 flex-1 rounded bg-white/75 px-2 py-0.5 text-xs font-bold tracking-tight text-zinc-900 outline-none focus:bg-white/95"
                  />
                  <div className="flex items-center gap-1">
                    {STICKY_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          updateActiveBoard((b) => ({
                            ...b,
                            groups: b.groups.map((g) =>
                              g.id === group.id ? {...g, color: col} : g
                            ),
                          }))
                        }
                        aria-label={`Set group color to ${col}`}
                        style={{backgroundColor: STICKY_PALETTE[col].dot}}
                        className={`h-3 w-3 rounded-full border border-black/20 ${
                          group.color === col ? 'ring-1 ring-zinc-900' : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveBoard((b) => ({
                          ...b,
                          groups: b.groups.filter((g) => g.id !== group.id),
                        }))
                      }
                      title="Delete group frame (keeps notes)"
                      aria-label="Delete group"
                      className="ml-1 rounded-full bg-white/75 p-1 text-zinc-800 hover:bg-red-500 hover:text-white"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Corner resize handle */}
                <button
                  type="button"
                  aria-label="Resize group"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    pushBoardHistory(activeBoard);
                    dragRef.current = {
                      kind: 'resize-group',
                      groupId: group.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origW: group.width,
                      origH: group.height,
                    };
                    document.body.style.userSelect = 'none';
                    document.body.style.cursor = 'nwse-resize';
                  }}
                  className="absolute bottom-1.5 right-1.5 h-5 w-5 cursor-nwse-resize rounded-br-xl border-b-2 border-r-2 border-zinc-900/35 hover:border-zinc-900/75"
                />
              </div>
            );
          })}

          {/* Red String Connections SVG Layer */}
          {(activeBoard.links ?? []).length > 0 && (
            <svg
              aria-label="Sticky note string connections"
              style={{position: 'absolute', left: 0, top: 0, width: 1, height: 1, overflow: 'visible', zIndex: 25, pointerEvents: 'none'}}
            >
              {(activeBoard.links ?? []).map((link) => {
                const from = activeBoard.cards.find((c) => c.id === link.fromCardId);
                const to = activeBoard.cards.find((c) => c.id === link.toCardId);
                if (!from || !to) return null;
                const fromPos = cardPosOverrides?.[from.id] ?? from;
                const toPos = cardPosOverrides?.[to.id] ?? to;
                const x1 = fromPos.x + CARD_W / 2;
                const y1 = fromPos.y;
                const x2 = toPos.x + CARD_W / 2;
                const y2 = toPos.y;
                const dist = Math.hypot(x2 - x1, y2 - y1);
                const sag = Math.min(72, Math.max(18, dist * 0.14));
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2 + sag;
                const d = `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
                const stroke = link.color || '#dc2626';
                const isSelected = selectedLinkId === link.id;
                const lx = 0.25 * x1 + 0.5 * mx + 0.25 * x2;
                const ly = 0.25 * y1 + 0.5 * my + 0.25 * y2;
                return (
                  <g
                    key={link.id}
                    data-cb-link
                    style={{pointerEvents: 'auto', cursor: 'pointer'}}
                    className={`transition-opacity duration-150 ${
                      isSelected ? 'opacity-100 hover:opacity-50' : 'opacity-100 hover:opacity-30'
                    }`}
                  >
                    {/* Drop shadow */}
                    <path
                      d={d}
                      fill="none"
                      stroke="rgba(0,0,0,0.28)"
                      strokeWidth={isSelected ? 6 : 4}
                      strokeLinecap="round"
                      transform="translate(0, 3)"
                    />
                    {/* Wide hit target */}
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={16}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLinkId(isSelected ? null : link.id);
                      }}
                    />
                    {/* Actual string yarn */}
                    <path
                      d={d}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isSelected ? 3.5 : 2.3}
                      strokeLinecap="round"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLinkId(isSelected ? null : link.id);
                      }}
                    />
                    {/* Knot dots on both pushpins */}
                    <circle cx={x1} cy={y1} r={3.2} fill={stroke} stroke="#fff" strokeWidth={0.9} />
                    <circle cx={x2} cy={y2} r={3.2} fill={stroke} stroke="#fff" strokeWidth={0.9} />
                    {link.label && (
                      <g
                        transform={`translate(${lx}, ${ly})`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedLinkId(isSelected ? null : link.id);
                        }}
                      >
                        <rect
                          x={-Math.max(24, link.label.length * 3.4 + 10)}
                          y={-10}
                          width={Math.max(48, link.label.length * 6.8 + 20)}
                          height={20}
                          rx={10}
                          fill="rgba(255,255,255,0.92)"
                          stroke={stroke}
                          strokeWidth={1.2}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={10}
                          fontWeight={600}
                          fill="#18181b"
                        >
                          {link.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          )}

          {/* Sticky Notes Layer */}
          {activeBoard.cards.map((card) => {
            const linkedRef = card.noteId ? noteMap.get(card.noteId) : undefined;
            const isLinked = Boolean(card.noteId);
            const isMissingNote = isLinked && !linkedRef;
            const pal = STICKY_PALETTE[card.color];
            const status: ChapterStatus = linkedRef?.node.status ?? 'Draft';
            const words = linkedRef ? countWordStats(linkedRef.node.content).words : 0;
            const target = linkedRef?.node.wordTarget ?? 0;
            const pct = target > 0 ? Math.min(100, Math.round((words / target) * 100)) : 0;
            const pov = linkedRef?.node.povCharacterId
              ? charMap.get(linkedRef.node.povCharacterId)
              : undefined;
            const snippet = linkedRef
              ? stripHtml(linkedRef.node.content).replace(/\s+/g, ' ').trim().slice(0, 120)
              : '';
            const isDimmed =
              statusFilter !== 'all' && (!linkedRef || status !== statusFilter);
            const isDragging = draggingCardId === card.id;
            const isActiveFile = linkedRef && linkedRef.id === activeFileId;

            const animPos = cardPosOverrides?.[card.id];
            const renderX = animPos ? animPos.x : card.x;
            const renderY = animPos ? animPos.y : card.y;
            const renderRot = animPos ? animPos.rotation : (card.rotation ?? 0);

            return (
              <article
                key={card.id}
                data-cb-card
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  if (
                    (e.target as HTMLElement | null)?.closest(
                      'button, input, textarea, select, option'
                    )
                  ) {
                    return;
                  }
                  if (cardAnimRafRef.current !== null) {
                    cancelCardAnim();
                  }
                  if (stringMode) {
                    e.stopPropagation();
                    handleStringCardClick(card.id);
                    return;
                  }
                  e.stopPropagation();
                  pushBoardHistory(activeBoard);
                  dragRef.current = {
                    kind: 'card',
                    cardId: card.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: renderX,
                    origY: renderY,
                  };
                  setDraggingCardId(card.id);
                  document.body.style.userSelect = 'none';
                  document.body.style.cursor = 'grabbing';
                }}
                style={{
                  left: renderX,
                  top: renderY,
                  width: CARD_W,
                  minHeight: CARD_H,
                  transform: `rotate(${isDragging ? 0 : renderRot}deg) scale(${
                    isDragging ? 1.04 : 1
                  })`,
                  zIndex: isDragging ? 40 : isActiveFile ? 20 : 10,
                }}
                className={`group absolute flex flex-col rounded-md border p-3.5 pt-4 transition-shadow ${
                  stringMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
                } ${pal.bg} ${pal.border} ${
                  stringFromId === card.id
                    ? 'shadow-[0_18px_36px_-10px_rgba(220,38,38,0.45)] ring-2 ring-red-600'
                    : isDragging
                      ? 'shadow-[0_24px_44px_-12px_rgba(0,0,0,0.48)] ring-2 ring-[#007AFF]'
                      : isActiveFile
                        ? 'shadow-[0_14px_26px_-10px_rgba(0,0,0,0.34)] ring-2 ring-[#007AFF]/70'
                        : 'shadow-[0_10px_22px_-10px_rgba(0,0,0,0.3)] hover:shadow-[0_16px_28px_-10px_rgba(0,0,0,0.38)]'
                } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
              >
                {/* Pushpin dot at top center */}
                <span
                  aria-hidden="true"
                  style={{backgroundColor: pal.pin}}
                  className="pointer-events-none absolute left-1/2 top-0 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 shadow-[0_3px_5px_rgba(0,0,0,0.4)]"
                />

                {/* Top row: linked indicator / status + unpin button */}
                <div className="mb-1.5 flex items-center justify-between gap-1.5">
                  {linkedRef ? (
                    <select
                      value={status}
                      onChange={(e) =>
                        onUpdateNoteMeta(linkedRef.id, {status: e.target.value as ChapterStatus})
                      }
                      aria-label={`Status for ${linkedRef.name}`}
                      className="cursor-pointer rounded-full border border-black/15 bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-zinc-900 outline-none"
                    >
                      {CHAPTER_STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt} className="bg-white text-zinc-900">
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/[0.08] px-2 py-0.5 text-[10px] font-semibold text-zinc-900">
                      <StickyNote className="h-2.5 w-2.5" />
                      {isMissingNote ? 'Missing note' : 'Sticky'}
                    </span>
                  )}

                  <div className="flex items-center gap-0.5">
                    {STICKY_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          updateActiveBoard((b) => ({
                            ...b,
                            cards: b.cards.map((c) => (c.id === card.id ? {...c, color: col} : c)),
                          }))
                        }
                        aria-label={`Color ${col}`}
                        style={{backgroundColor: STICKY_PALETTE[col].dot}}
                        className={`h-2.5 w-2.5 rounded-full border border-black/20 transition ${
                          card.color === col ? 'scale-125 ring-1 ring-black/40' : 'opacity-0 group-hover:opacity-80'
                        }`}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => handleRemoveCard(card)}
                      title={
                        isLinked
                          ? 'Take off this board (keeps the actual note)'
                          : 'Remove sticky note'
                      }
                      aria-label="Remove from board"
                      className="ml-1 rounded p-0.5 text-zinc-800 transition hover:bg-black/10 hover:text-zinc-950"
                    >
                      {isLinked ? <PinOff className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Title */}
                {linkedRef ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!justDraggedRef.current) onOpenNote(linkedRef.id);
                    }}
                    className="mb-1.5 flex items-start gap-1 text-left"
                  >
                    <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-700/80" />
                    <span
                      className="line-clamp-2 text-[13.5px] font-bold leading-snug text-zinc-900 hover:underline"
                      style={{fontFamily: 'var(--font-display)'}}
                    >
                      {linkedRef.name}
                    </span>
                  </button>
                ) : (
                  <input
                    value={card.title ?? ''}
                    onChange={(e) =>
                      updateActiveBoard(
                        (b) => ({
                          ...b,
                          cards: b.cards.map((c) =>
                            c.id === card.id ? {...c, title: e.target.value} : c
                          ),
                        }),
                        {coalesceKey: `card-title:${card.id}`}
                      )
                    }
                    placeholder="Sticky title..."
                    className="mb-1.5 w-full rounded bg-transparent text-[13.5px] font-bold text-zinc-950 placeholder:text-zinc-700/75 outline-none focus:bg-white/55"
                    style={{fontFamily: 'var(--font-display)'}}
                  />
                )}

                {/* Body / Synopsis */}
                <textarea
                  rows={4}
                  value={linkedRef ? (linkedRef.node.synopsis ?? '') : (card.body ?? '')}
                  onChange={(e) => {
                    if (linkedRef) {
                      onUpdateNoteMeta(linkedRef.id, {synopsis: e.target.value});
                    } else {
                      updateActiveBoard(
                        (b) => ({
                          ...b,
                          cards: b.cards.map((c) =>
                            c.id === card.id ? {...c, body: e.target.value} : c
                          ),
                        }),
                        {coalesceKey: `card-body:${card.id}`}
                      );
                    }
                  }}
                  placeholder={
                    linkedRef
                      ? snippet || 'Jot a quick synopsis for this scene...'
                      : 'Write a quick idea, beat, or reminder...'
                  }
                  className="mb-2 w-full flex-1 resize-none rounded bg-black/[0.04] px-2 py-1 text-[11.5px] leading-relaxed text-zinc-900 placeholder:text-zinc-700/75 outline-none focus:bg-white/60"
                />

                {/* Footer */}
                {linkedRef ? (
                  <div className="space-y-1.5 border-t border-black/10 pt-2">
                    {target > 0 && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 100 ? 'bg-emerald-600' : 'bg-[#007AFF]'
                          }`}
                          style={{width: `${pct}%`}}
                        />
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 text-[10.5px] text-zinc-900">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {pov ? (
                          <>
                            <CharacterAvatar
                              name={pov.name}
                              avatarUrl={pov.avatarUrl}
                              accentColor={pov.accentColor}
                              className="h-4 w-4 shrink-0 rounded-full"
                              textClassName="text-[7px]"
                            />
                            <span className="truncate font-medium">{pov.name}</span>
                          </>
                        ) : (
                          <span className="tabular-nums">{words.toLocaleString()} words</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenNote(linkedRef.id)}
                        className="shrink-0 font-semibold text-[#004999] hover:underline"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between border-t border-black/10 pt-2 text-[10.5px]">
                    <span className="font-medium text-zinc-800">Freeform note</span>
                    {!isMissingNote && (
                      <button
                        type="button"
                        onClick={() => handleConvertStickyToNote(card)}
                        className="inline-flex items-center gap-1 font-semibold text-[#004999] hover:underline"
                      >
                        <FilePlus2 className="h-3 w-3" />
                        To Note
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {/* Empty state */}
        {activeBoard.cards.length === 0 && activeBoard.groups.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <div className="rounded-2xl bg-white/80 px-6 py-5 shadow-lg backdrop-blur-md dark:bg-zinc-900/80">
              <StickyNote className="mx-auto mb-2 h-8 w-8 text-amber-600 dark:text-amber-400" />
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                This corkboard is clear
              </p>
              <p className="mt-1 max-w-xs text-xs text-zinc-600 dark:text-zinc-400">
                Use <strong>Pin Scene</strong> to tack chapters onto this board, or drop freeform{' '}
                <strong>Sticky</strong> notes and <strong>Group</strong> frames.
              </p>
            </div>
          </div>
        )}

        {/* Selected String Editor Bar */}
        {selectedLinkId &&
          (() => {
            const lk = (activeBoard.links ?? []).find((l) => l.id === selectedLinkId);
            if (!lk) return null;
            const stringColors = ['#dc2626', '#d97706', '#2563eb', '#059669', '#18181b'];
            return (
              <div
                data-cb-link
                className="absolute bottom-3 right-3 z-50 flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-900/15 bg-white/92 px-3 py-2 shadow-xl backdrop-blur-md dark:border-white/15 dark:bg-zinc-900/92"
              >
                <Link2 className="h-3.5 w-3.5 shrink-0" style={{color: lk.color || '#dc2626'}} />
                <input
                  value={lk.label ?? ''}
                  onChange={(e) =>
                    updateActiveBoard(
                      (b) => ({
                        ...b,
                        links: (b.links ?? []).map((x) =>
                          x.id === lk.id ? {...x, label: e.target.value} : x
                        ),
                      }),
                      {coalesceKey: `link-label:${lk.id}`}
                    )
                  }
                  placeholder="String label (e.g. causes, foreshadows)..."
                  className="w-48 rounded-lg border border-zinc-900/15 bg-white px-2 py-1 text-xs text-zinc-900 outline-none focus:border-[#007AFF] dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-50"
                />
                <div className="flex items-center gap-1">
                  {stringColors.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() =>
                        updateActiveBoard((b) => ({
                          ...b,
                          links: (b.links ?? []).map((x) =>
                            x.id === lk.id ? {...x, color: col} : x
                          ),
                        }))
                      }
                      aria-label={`Set string color ${col}`}
                      style={{backgroundColor: col}}
                      className={`h-4 w-4 rounded-full border border-white/80 transition ${
                        (lk.color || '#dc2626') === col ? 'scale-125 ring-2 ring-[#007AFF]' : ''
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    updateActiveBoard((b) => ({
                      ...b,
                      links: (b.links ?? []).filter((x) => x.id !== lk.id),
                    }));
                    setSelectedLinkId(null);
                    onNotice?.('Removed string connection.');
                  }}
                  title="Snip string"
                  className="rounded-lg p-1 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLinkId(null)}
                  aria-label="Close string editor"
                  className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-900/10 dark:hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })()}

        {/* Small status indicator showing non-destructive unpinning tip */}
        <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-medium text-white/90 backdrop-blur-md">
          <Check className="h-3 w-3 text-emerald-300" />
          {stringMode
            ? stringFromId
              ? 'Click a second sticky note to pin a string'
              : 'Click any sticky note to start a string'
            : 'Drag to arrange · Unpinning never deletes notes'}
        </div>
      </div>
    </div>
  );
}
