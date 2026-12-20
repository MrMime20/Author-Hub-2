import {useEffect, useRef, useState} from 'react';
import {
  ChevronRight,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  GripVertical,
  Pencil,
  Trash2,
} from 'lucide-react';
import type {CodexNode, DropPosition} from '../types.ts';

interface DropTargetState {
  id: string;
  position: DropPosition;
}

interface RowSnapshot {
  id: string;
  isFolder: boolean;
  isOpen: boolean;
  top: number;
  height: number;
}

interface PointerDragState {
  nodeId: string;
  label: string;
  isFolder: boolean;
  dragHeight: number;
  pointerX: number;
  pointerY: number;
  offsetX: number;
  offsetY: number;
  previewWidth: number;
  dropTarget: DropTargetState | null;
  rootDrop: boolean;
}

interface SharedDragContext {
  draggingId: string | null;
  dragHeight: number;
  dropTarget: DropTargetState | null;
  dragDisabled: boolean;
  beginDrag: (e: React.PointerEvent, node: CodexNode) => void;
}

interface FileTreeProps {
  nodes: CodexNode[];
  activeFileId: string | null;
  depth?: number;
  dragDisabled?: boolean;
  onSelectFile: (id: string) => void;
  onToggleFolder: (id: string) => void;
  onCreateNote: (parentFolderId: string | null) => void;
  onCreateFolder: (parentFolderId: string | null) => void;
  onRenameNode: (id: string, name: string) => void;
  onRequestDelete: (node: CodexNode) => void;
  onMoveNode: (dragId: string, targetId: string, position: DropPosition) => void;
  onMoveNodeToRoot?: (dragId: string) => void;
  /** Internal shared drag context for recursive folder levels */
  _drag?: SharedDragContext;
}

function collectDescendantIds(nodes: CodexNode[], targetId: string): Set<string> {
  const result = new Set<string>();
  const walk = (list: CodexNode[], inside: boolean) => {
    for (const node of list) {
      const nowInside = inside || node.id === targetId;
      if (nowInside) result.add(node.id);
      if (node.type === 'folder') walk(node.children, nowInside);
    }
  };
  walk(nodes, false);
  return result;
}

function findScrollParent(el: HTMLElement | null): HTMLElement | null {
  let cur = el?.parentElement ?? null;
  while (cur) {
    const style = window.getComputedStyle(cur);
    if (/(auto|scroll)/.test(style.overflowY)) return cur;
    cur = cur.parentElement;
  }
  return null;
}

export function FileTree({
  nodes,
  activeFileId,
  depth = 0,
  dragDisabled = false,
  onSelectFile,
  onToggleFolder,
  onCreateNote,
  onCreateFolder,
  onRenameNode,
  onRequestDelete,
  onMoveNode,
  onMoveNodeToRoot,
  _drag,
}: FileTreeProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [dragState, setDragState] = useState<PointerDragState | null>(null);

  const rootWrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const expandTimerRef = useRef<number | null>(null);
  const refreshSnapTimerRef = useRef<number | null>(null);
  const pendingExpandIdRef = useRef<string | null>(null);
  const dragRef = useRef<PointerDragState | null>(null);
  const snapshotRef = useRef<{
    rows: RowSnapshot[];
    treeLeft: number;
    treeRight: number;
    rootDropTop: number | null;
    rootDropBottom: number | null;
    scrollEl: HTMLElement | null;
    startScrollTop: number;
    excludedIds: Set<string>;
  } | null>(null);
  const pendingRef = useRef<{
    nodeId: string;
    label: string;
    isFolder: boolean;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    rowHeight: number;
    previewWidth: number;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const nodesRef = useRef(nodes);
  const onMoveNodeRef = useRef(onMoveNode);
  const onMoveNodeToRootRef = useRef(onMoveNodeToRoot);
  const onToggleFolderRef = useRef(onToggleFolder);
  nodesRef.current = nodes;
  onMoveNodeRef.current = onMoveNode;
  onMoveNodeToRootRef.current = onMoveNodeToRoot;
  onToggleFolderRef.current = onToggleFolder;

  const captureSnapshot = (sourceId: string) => {
    const container = rootWrapRef.current;
    if (!container) return;
    const scrollEl = findScrollParent(container);
    const excludedIds = collectDescendantIds(nodesRef.current, sourceId);
    const rowEls = Array.from(container.querySelectorAll<HTMLElement>('[data-tree-node-id]'));
    const rows: RowSnapshot[] = [];
    for (const el of rowEls) {
      const id = el.dataset.treeNodeId;
      if (!id || excludedIds.has(id)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.height < 4) continue;
      rows.push({
        id,
        isFolder: el.dataset.treeNodeFolder === 'true',
        isOpen: el.dataset.treeNodeOpen === 'true',
        top: rect.top,
        height: rect.height,
      });
    }
    const containerRect = container.getBoundingClientRect();
    const rootDropEl = container.querySelector<HTMLElement>('[data-tree-root-drop]');
    const rootRect = rootDropEl?.getBoundingClientRect() ?? null;

    snapshotRef.current = {
      rows,
      treeLeft: containerRect.left - 32,
      treeRight: containerRect.right + 32,
      rootDropTop: rootRect ? rootRect.top : null,
      rootDropBottom: rootRect ? rootRect.bottom : null,
      scrollEl,
      startScrollTop: scrollEl?.scrollTop ?? 0,
      excludedIds,
    };
  };

  const cancelAutoExpand = () => {
    if (expandTimerRef.current !== null) {
      window.clearTimeout(expandTimerRef.current);
      expandTimerRef.current = null;
    }
    pendingExpandIdRef.current = null;
  };

  const scheduleAutoExpand = (folderId: string) => {
    if (pendingExpandIdRef.current === folderId) return;
    cancelAutoExpand();
    pendingExpandIdRef.current = folderId;
    expandTimerRef.current = window.setTimeout(() => {
      onToggleFolderRef.current(folderId);
      expandTimerRef.current = null;
      pendingExpandIdRef.current = null;
      if (refreshSnapTimerRef.current !== null) window.clearTimeout(refreshSnapTimerRef.current);
      refreshSnapTimerRef.current = window.setTimeout(() => {
        if (dragRef.current) captureSnapshot(dragRef.current.nodeId);
      }, 280);
    }, 520);
  };

  // Global Pointer Event drag tracking with frozen snapshot hit-testing (zero jitter/oscillation)
  useEffect(() => {
    if (_drag) return;

    const hitTest = (
      clientX: number,
      clientY: number
    ): {dropTarget: DropTargetState | null; rootDrop: boolean; closedFolderId: string | null} => {
      const snap = snapshotRef.current;
      if (!snap) return {dropTarget: null, rootDrop: false, closedFolderId: null};

      if (clientX < snap.treeLeft || clientX > snap.treeRight) {
        return {dropTarget: null, rootDrop: false, closedFolderId: null};
      }

      const scrollDelta = (snap.scrollEl?.scrollTop ?? 0) - snap.startScrollTop;
      const y = clientY + scrollDelta;

      for (const row of snap.rows) {
        const bottom = row.top + row.height;
        if (y >= row.top - 2 && y <= bottom + 2) {
          const ratio = row.height > 0 ? (y - row.top) / row.height : 0.5;
          let position: DropPosition;
          if (row.isFolder) {
            if (ratio < 0.28) position = 'before';
            else if (ratio > 0.72) position = 'after';
            else position = 'inside';
          } else {
            position = ratio < 0.5 ? 'before' : 'after';
          }
          return {
            dropTarget: {id: row.id, position},
            rootDrop: false,
            closedFolderId: row.isFolder && !row.isOpen && position === 'inside' ? row.id : null,
          };
        }
      }

      if (snap.rows.length > 0) {
        const first = snap.rows[0];
        if (y < first.top) {
          return {
            dropTarget: {id: first.id, position: 'before'},
            rootDrop: false,
            closedFolderId: null,
          };
        }
        const last = snap.rows[snap.rows.length - 1];
        if (y > last.top + last.height) {
          return {
            dropTarget: null,
            rootDrop: true,
            closedFolderId: null,
          };
        }
      }

      if (snap.rootDropTop !== null && snap.rootDropBottom !== null && y >= snap.rootDropTop) {
        return {dropTarget: null, rootDrop: true, closedFolderId: null};
      }

      return {dropTarget: null, rootDrop: false, closedFolderId: null};
    };

    const handleMove = (e: PointerEvent) => {
      const pending = pendingRef.current;
      if (pending && !dragRef.current) {
        const dist = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
        if (dist < 3) return;
        captureSnapshot(pending.nodeId);
        const hit = hitTest(e.clientX, e.clientY);
        const initial: PointerDragState = {
          nodeId: pending.nodeId,
          label: pending.label,
          isFolder: pending.isFolder,
          dragHeight: pending.rowHeight,
          pointerX: e.clientX,
          pointerY: e.clientY,
          offsetX: pending.offsetX,
          offsetY: pending.offsetY,
          previewWidth: pending.previewWidth,
          dropTarget: hit.dropTarget,
          rootDrop: hit.rootDrop,
        };
        dragRef.current = initial;
        setDragState(initial);
        suppressClickRef.current = true;
        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'grabbing';
        if (hit.closedFolderId) scheduleAutoExpand(hit.closedFolderId);
        else cancelAutoExpand();
        return;
      }

      const active = dragRef.current;
      if (!active) return;

      const hit = hitTest(e.clientX, e.clientY);
      const next: PointerDragState = {
        ...active,
        pointerX: e.clientX,
        pointerY: e.clientY,
        dropTarget: hit.dropTarget,
        rootDrop: hit.rootDrop,
      };
      dragRef.current = next;
      setDragState(next);

      if (hit.closedFolderId) {
        scheduleAutoExpand(hit.closedFolderId);
      } else {
        cancelAutoExpand();
      }
    };

    const handleUp = () => {
      cancelAutoExpand();
      if (refreshSnapTimerRef.current !== null) {
        window.clearTimeout(refreshSnapTimerRef.current);
        refreshSnapTimerRef.current = null;
      }
      pendingRef.current = null;
      snapshotRef.current = null;
      const active = dragRef.current;
      if (!active) return;

      dragRef.current = null;
      setDragState(null);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';

      if (active.dropTarget && active.dropTarget.id !== active.nodeId) {
        onMoveNodeRef.current(active.nodeId, active.dropTarget.id, active.dropTarget.position);
      } else if (active.rootDrop && onMoveNodeToRootRef.current) {
        onMoveNodeToRootRef.current(active.nodeId);
      }

      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      cancelAutoExpand();
      if (refreshSnapTimerRef.current !== null) {
        window.clearTimeout(refreshSnapTimerRef.current);
      }
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [_drag]);

  const beginDrag = (e: React.PointerEvent, node: CodexNode) => {
    if (dragDisabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const rowEl = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-tree-node-id]');
    const rect = rowEl?.getBoundingClientRect();
    pendingRef.current = {
      nodeId: node.id,
      label: node.name,
      isFolder: node.type === 'folder',
      startX: e.clientX,
      startY: e.clientY,
      offsetX: rect ? Math.min(rect.width - 24, Math.max(12, e.clientX - rect.left)) : 20,
      offsetY: rect ? Math.min(rect.height - 6, Math.max(6, e.clientY - rect.top)) : 16,
      rowHeight: rect ? Math.max(28, Math.min(44, Math.round(rect.height))) : 34,
      previewWidth: rect ? Math.min(250, Math.max(160, Math.round(rect.width))) : 210,
    };
  };

  const drag: SharedDragContext = _drag ?? {
    draggingId: dragState?.nodeId ?? null,
    dragHeight: dragState?.dragHeight ?? 34,
    dropTarget: dragState?.dropTarget ?? null,
    dragDisabled,
    beginDrag,
  };

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  const startRename = (node: CodexNode) => {
    setEditingId(node.id);
    setDraftName(node.name);
  };

  const commitRename = () => {
    if (!editingId) return;
    const trimmed = draftName.trim();
    if (trimmed) {
      onRenameNode(editingId, trimmed);
    }
    setEditingId(null);
    setDraftName('');
  };

  if (nodes.length === 0 && depth === 0) {
    return (
      <div className="px-3 py-8 text-center text-xs leading-relaxed text-zinc-600/85 dark:text-zinc-300/75">
        No notes match. Create a new note or folder to begin.
      </div>
    );
  }

  return (
    <div ref={rootWrapRef} className={depth === 0 ? 'flex min-h-full flex-col' : ''}>
      <ul className="space-y-0.5" role={depth === 0 ? 'tree' : 'group'}>
        {nodes.map((node) => {
          const isActive = node.type === 'file' && node.id === activeFileId;
          const isEditing = editingId === node.id;
          const isDragging = drag.draggingId === node.id;
          const dropHere = drag.dropTarget?.id === node.id ? drag.dropTarget.position : null;
          const slotIndent = `${Math.min(depth, 6) * 14 + 4}px`;

          return (
            <li
              key={node.id}
              role="treeitem"
              aria-expanded={node.type === 'folder' ? node.isOpen : undefined}
              className="relative"
            >
              {/* Smooth live-opening placeholder gap BEFORE this row */}
              <div
                aria-hidden="true"
                className="tree-gap-slot"
                data-open={dropHere === 'before' ? 'true' : 'false'}
                style={{
                  height: dropHere === 'before' ? drag.dragHeight : 0,
                  marginLeft: slotIndent,
                  marginRight: 4,
                }}
              />

              {/* Smoothly collapse the dragged row in place so siblings glide up to fill the space */}
              <div className="tree-item-collapse" data-collapsed={isDragging ? 'true' : 'false'}>
                <div>
                  <div
                    data-tree-node-id={node.id}
                    data-tree-node-folder={node.type === 'folder' ? 'true' : 'false'}
                    data-tree-node-open={node.type === 'folder' && node.isOpen ? 'true' : 'false'}
                    data-active={isActive ? 'true' : 'false'}
                    data-drop-inside={dropHere === 'inside' ? 'true' : 'false'}
                    className={`tree-row group flex items-center justify-between gap-0.5 py-1 pr-1.5 text-[13.5px] ${
                      isDragging ? 'tree-row-dragging' : ''
                    } ${dropHere === 'inside' ? 'tree-row-drop-inside' : ''} ${
                      isActive
                        ? 'font-medium text-[#0058B8] dark:text-white'
                        : 'text-zinc-800/90 dark:text-zinc-200/90'
                    }`}
                    style={{paddingLeft: `${Math.min(depth, 6) * 14 + 2}px`}}
                    onClick={() => {
                      if (isEditing || suppressClickRef.current) return;
                      if (node.type === 'folder') {
                        onToggleFolder(node.id);
                      } else {
                        onSelectFile(node.id);
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      startRename(node);
                    }}
                  >
                    {/* Explicit touch-friendly drag handle */}
                    {!drag.dragDisabled && !isEditing ? (
                      <button
                        type="button"
                        onPointerDown={(e) => drag.beginDrag(e, node)}
                        onClick={(e) => e.stopPropagation()}
                        title={`Drag to reorder ${node.name}`}
                        aria-label={`Drag to reorder ${node.name}`}
                        style={{touchAction: 'none'}}
                        className="flex h-7 w-6 shrink-0 cursor-grab items-center justify-center rounded-md text-zinc-400/80 opacity-65 transition-all hover:bg-zinc-900/[0.07] hover:text-zinc-700 hover:opacity-100 active:cursor-grabbing sm:opacity-35 sm:group-hover:opacity-100 dark:text-zinc-500 dark:hover:bg-white/[0.1] dark:hover:text-zinc-200"
                      >
                        <GripVertical className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <span className="w-2 shrink-0" aria-hidden="true" />
                    )}

                    <div className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 py-0.5">
                      {node.type === 'folder' ? (
                        <>
                          <ChevronRight
                            className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] dark:text-zinc-400 ${
                              node.isOpen ? 'rotate-90' : 'rotate-0'
                            }`}
                          />
                          <span className="shrink-0 text-[#007AFF] transition-transform duration-200 dark:text-[#4EA8FF]">
                            {node.isOpen ? (
                              <FolderOpen className="h-4 w-4" />
                            ) : (
                              <Folder className="h-4 w-4" />
                            )}
                          </span>
                        </>
                      ) : (
                        <span
                          className={`ml-[14px] shrink-0 transition-colors duration-200 ${
                            isActive
                              ? 'text-[#007AFF] dark:text-[#5AC8FA]'
                              : 'text-zinc-500/80 dark:text-zinc-400/80'
                          }`}
                        >
                          <FileText className="h-4 w-4" />
                        </span>
                      )}

                      {isEditing ? (
                        <input
                          ref={inputRef}
                          type="text"
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          onBlur={commitRename}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename();
                            if (e.key === 'Escape') {
                              setEditingId(null);
                              setDraftName('');
                            }
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full min-w-0 rounded-md border border-[#007AFF]/60 bg-white/80 px-1.5 py-0.5 text-[13.5px] text-zinc-900 outline-none dark:bg-zinc-900/80 dark:text-zinc-100"
                          aria-label="Rename item"
                        />
                      ) : (
                        <span className="truncate">{node.name}</span>
                      )}
                    </div>

                    {!isEditing && (
                      <div
                        className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {node.type === 'folder' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onCreateNote(node.id)}
                              title="New note in folder"
                              aria-label={`New note in ${node.name}`}
                              className="tree-icon-btn h-6 w-6"
                            >
                              <FilePlus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onCreateFolder(node.id)}
                              title="New subfolder"
                              aria-label={`New subfolder in ${node.name}`}
                              className="tree-icon-btn h-6 w-6"
                            >
                              <FolderPlus className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => startRename(node)}
                          title="Rename"
                          aria-label={`Rename ${node.name}`}
                          className="tree-icon-btn h-6 w-6"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(node)}
                          title="Delete"
                          aria-label={`Delete ${node.name}`}
                          className="tree-icon-btn tree-icon-btn-danger h-6 w-6"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {node.type === 'folder' && (
                    <div className="folder-collapse" data-open={node.isOpen ? 'true' : 'false'}>
                      <div className="pt-0.5">
                        <FileTree
                          nodes={node.children}
                          activeFileId={activeFileId}
                          depth={depth + 1}
                          dragDisabled={drag.dragDisabled}
                          onSelectFile={onSelectFile}
                          onToggleFolder={onToggleFolder}
                          onCreateNote={onCreateNote}
                          onCreateFolder={onCreateFolder}
                          onRenameNode={onRenameNode}
                          onRequestDelete={onRequestDelete}
                          onMoveNode={onMoveNode}
                          _drag={drag}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Smooth live-opening placeholder gap AFTER this row */}
              <div
                aria-hidden="true"
                className="tree-gap-slot"
                data-open={dropHere === 'after' ? 'true' : 'false'}
                style={{
                  height: dropHere === 'after' ? drag.dragHeight : 0,
                  marginLeft: slotIndent,
                  marginRight: 4,
                }}
              />
            </li>
          );
        })}
      </ul>

      {/* Empty bottom area drops dragged items to root end with animated slot */}
      {depth === 0 && onMoveNodeToRoot && (
        <div
          data-tree-root-drop="true"
          className="relative mt-1 min-h-[48px] flex-1 rounded-lg px-1 pt-0.5"
        >
          <div
            aria-hidden="true"
            className="tree-gap-slot"
            data-open={dragState?.rootDrop ? 'true' : 'false'}
            style={{
              height: dragState?.rootDrop ? dragState.dragHeight : 0,
            }}
          />
        </div>
      )}

      {/* Floating glass drag preview following cursor smoothly */}
      {depth === 0 && dragState && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-0 z-50 flex items-center gap-2 rounded-xl border border-[#007AFF]/50 bg-white/94 px-3 py-1.5 text-[13px] font-medium text-zinc-900 shadow-[0_22px_48px_-14px_rgba(15,23,42,0.45)] backdrop-blur-2xl will-change-transform dark:border-[#5AC8FA]/55 dark:bg-zinc-900/94 dark:text-zinc-50"
          style={{
            width: dragState.previewWidth,
            transform: `translate3d(${dragState.pointerX - dragState.offsetX}px, ${
              dragState.pointerY - dragState.offsetY
            }px, 0) scale(1.03) rotate(0.8deg)`,
          }}
        >
          {dragState.isFolder ? (
            <Folder className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#4EA8FF]" />
          ) : (
            <FileText className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]" />
          )}
          <span className="truncate">{dragState.label}</span>
        </div>
      )}
    </div>
  );
}
