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

interface PointerDragState {
  nodeId: string;
  label: string;
  isFolder: boolean;
  pointerX: number;
  pointerY: number;
  dropTarget: DropTargetState | null;
  rootDrop: boolean;
}

interface SharedDragContext {
  draggingId: string | null;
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

  const inputRef = useRef<HTMLInputElement>(null);
  const expandTimerRef = useRef<number | null>(null);
  const pendingExpandIdRef = useRef<string | null>(null);
  const dragRef = useRef<PointerDragState | null>(null);
  const pendingRef = useRef<{
    nodeId: string;
    label: string;
    isFolder: boolean;
    startX: number;
    startY: number;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const onMoveNodeRef = useRef(onMoveNode);
  const onMoveNodeToRootRef = useRef(onMoveNodeToRoot);
  const onToggleFolderRef = useRef(onToggleFolder);
  onMoveNodeRef.current = onMoveNode;
  onMoveNodeToRootRef.current = onMoveNodeToRoot;
  onToggleFolderRef.current = onToggleFolder;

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
    }, 550);
  };

  // Global Pointer Event drag tracking (works smoothly on mouse, trackpad, and touch)
  useEffect(() => {
    if (_drag) return;

    const hitTest = (
      clientX: number,
      clientY: number,
      sourceId: string
    ): {dropTarget: DropTargetState | null; rootDrop: boolean; closedFolderId: string | null} => {
      const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
      if (!el) return {dropTarget: null, rootDrop: false, closedFolderId: null};

      const row = el.closest<HTMLElement>('[data-tree-node-id]');
      if (row) {
        const targetId = row.dataset.treeNodeId;
        const isFolder = row.dataset.treeNodeFolder === 'true';
        const isOpen = row.dataset.treeNodeOpen === 'true';
        if (targetId && targetId !== sourceId) {
          const rect = row.getBoundingClientRect();
          const ratio = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5;
          let position: DropPosition;
          if (isFolder) {
            if (ratio < 0.28) position = 'before';
            else if (ratio > 0.72) position = 'after';
            else position = 'inside';
          } else {
            position = ratio < 0.5 ? 'before' : 'after';
          }
          return {
            dropTarget: {id: targetId, position},
            rootDrop: false,
            closedFolderId: isFolder && !isOpen && position === 'inside' ? targetId : null,
          };
        }
        return {dropTarget: null, rootDrop: false, closedFolderId: null};
      }

      if (el.closest('[data-tree-root-drop]')) {
        return {dropTarget: null, rootDrop: true, closedFolderId: null};
      }
      return {dropTarget: null, rootDrop: false, closedFolderId: null};
    };

    const handleMove = (e: PointerEvent) => {
      const pending = pendingRef.current;
      if (pending && !dragRef.current) {
        const dist = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
        if (dist < 3) return;
        const hit = hitTest(e.clientX, e.clientY, pending.nodeId);
        const initial: PointerDragState = {
          nodeId: pending.nodeId,
          label: pending.label,
          isFolder: pending.isFolder,
          pointerX: e.clientX,
          pointerY: e.clientY,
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

      const hit = hitTest(e.clientX, e.clientY, active.nodeId);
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
      pendingRef.current = null;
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
    pendingRef.current = {
      nodeId: node.id,
      label: node.name,
      isFolder: node.type === 'folder',
      startX: e.clientX,
      startY: e.clientY,
    };
  };

  const drag: SharedDragContext = _drag ?? {
    draggingId: dragState?.nodeId ?? null,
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
    <div className={depth === 0 ? 'flex min-h-full flex-col' : ''}>
      <ul className="space-y-0.5" role={depth === 0 ? 'tree' : 'group'}>
        {nodes.map((node) => {
          const isActive = node.type === 'file' && node.id === activeFileId;
          const isEditing = editingId === node.id;
          const isDragging = drag.draggingId === node.id;
          const dropHere = drag.dropTarget?.id === node.id ? drag.dropTarget.position : null;

          return (
            <li
              key={node.id}
              role="treeitem"
              aria-expanded={node.type === 'folder' ? node.isOpen : undefined}
              className="relative"
            >
              {/* Hairline insertion indicator (above row) */}
              {dropHere === 'before' && (
                <div
                  aria-hidden="true"
                  className="tree-drop-line"
                  style={{
                    top: -1,
                    left: `${Math.min(depth, 6) * 14 + 8}px`,
                    right: 6,
                  }}
                />
              )}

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

                <div className="flex min-w-0 flex-1 items-center gap-1.5 cursor-pointer py-0.5">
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
                    className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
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

              {/* Hairline insertion indicator (below row) */}
              {dropHere === 'after' && (
                <div
                  aria-hidden="true"
                  className="tree-drop-line"
                  style={{
                    bottom: -1,
                    left: `${Math.min(depth, 6) * 14 + 8}px`,
                    right: 6,
                  }}
                />
              )}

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
            </li>
          );
        })}
      </ul>

      {/* Empty bottom area drops dragged items to root end */}
      {depth === 0 && onMoveNodeToRoot && (
        <div
          data-tree-root-drop="true"
          className={`relative mt-1 min-h-[44px] flex-1 rounded-lg transition-colors ${
            dragState?.rootDrop ? 'bg-[#007AFF]/10' : ''
          }`}
        >
          {dragState?.rootDrop && (
            <div
              aria-hidden="true"
              className="tree-drop-line"
              style={{top: 2, left: 8, right: 6}}
            />
          )}
        </div>
      )}

      {/* Floating pill drag preview following cursor or touch finger */}
      {depth === 0 && dragState && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-0 z-50 flex max-w-[240px] items-center gap-2 rounded-xl border border-[#007AFF]/50 bg-white/92 px-3 py-1.5 text-[13px] font-medium text-zinc-900 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.45)] backdrop-blur-2xl dark:border-[#5AC8FA]/55 dark:bg-zinc-900/92 dark:text-zinc-50"
          style={{
            transform: `translate3d(${dragState.pointerX + 14}px, ${
              dragState.pointerY - 18
            }px, 0) scale(1.02)`,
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
