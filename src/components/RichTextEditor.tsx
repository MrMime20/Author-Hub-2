import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {ExternalLink, Unlink, X} from 'lucide-react';
import tinymce, {type Editor as TinyMCEEditor} from 'tinymce';

// Core model, theme, and icons
import 'tinymce/models/dom';
import 'tinymce/themes/silver';
import 'tinymce/icons/default';

// Core Editing plugins (13)
import 'tinymce/plugins/charmap';
import 'tinymce/plugins/code';
import 'tinymce/plugins/codesample';
import 'tinymce/plugins/directionality';
import 'tinymce/plugins/emoticons';
import 'tinymce/plugins/image';
import 'tinymce/plugins/importcss';
import 'tinymce/plugins/insertdatetime';
import 'tinymce/plugins/link';
import 'tinymce/plugins/media';
import 'tinymce/plugins/nonbreaking';
import 'tinymce/plugins/visualblocks';
import 'tinymce/plugins/visualchars';

// Productivity plugins (10)
import 'tinymce/plugins/autolink';
import 'tinymce/plugins/autoresize';
import 'tinymce/plugins/autosave';
import 'tinymce/plugins/fullscreen';
import 'tinymce/plugins/help';
import 'tinymce/plugins/preview';
import 'tinymce/plugins/quickbars';
import 'tinymce/plugins/save';
import 'tinymce/plugins/searchreplace';
import 'tinymce/plugins/wordcount';

// Document Organization plugins (6)
import 'tinymce/plugins/accordion';
import 'tinymce/plugins/anchor';
import 'tinymce/plugins/advlist';
import 'tinymce/plugins/lists';
import 'tinymce/plugins/pagebreak';
import 'tinymce/plugins/table';

import type {EditorSizeMode, LoreLinkTarget, LoreLinkType, ThemeMode} from '../types.ts';
import {sanitizeHtml} from '../utils/sanitize.ts';

// Pre-register English keyboard navigation help content so TinyMCE's help plugin
// never triggers a runtime script request that can 404 across base paths.
const HELP_KEYNAV_EN_HTML = `<h1>Begin keyboard navigation</h1>
<dl>
  <dt>Focus the Menu bar</dt>
  <dd>Windows or Linux: Alt+F9</dd>
  <dd>macOS: &#x2325;F9</dd>
  <dt>Focus the Toolbar</dt>
  <dd>Windows or Linux: Alt+F10</dd>
  <dd>macOS: &#x2325;F10</dd>
  <dt>Focus the footer</dt>
  <dd>Windows or Linux: Alt+F11</dd>
  <dd>macOS: &#x2325;F11</dd>
  <dt>Focus a contextual toolbar</dt>
  <dd>Windows, Linux or macOS: Ctrl+F9</dd>
</dl>
<p>Navigation will start at the first UI item, which will be highlighted, or underlined in the case of the first item in the Footer element path.</p>
<h1>Navigate between UI sections</h1>
<p>To move from one UI section to the next, press <strong>Tab</strong>.</p>
<p>To move from one UI section to the previous, press <strong>Shift+Tab</strong>.</p>
<p>The <strong>Tab</strong> order of these UI sections is:</p>
<ol>
  <li>Menu bar</li>
  <li>Each toolbar group</li>
  <li>Sidebar</li>
  <li>Element path in the footer</li>
  <li>Word count toggle button in the footer</li>
  <li>Branding link in the footer</li>
  <li>Editor resize handle in the footer</li>
</ol>
<p>If a UI section is not present, it is skipped.</p>
<p>If the footer has keyboard navigation focus, and there is no visible sidebar, pressing <strong>Shift+Tab</strong> moves focus to the first toolbar group, not the last.</p>
<h1>Navigate within UI sections</h1>
<p>To move from one UI element to the next, press the appropriate <strong>Arrow</strong> key.</p>
<p>The <strong>Left</strong> and <strong>Right</strong> arrow keys</p>
<ul>
  <li>move between menus in the menu bar.</li>
  <li>open a sub-menu in a menu.</li>
  <li>move between buttons in a toolbar group.</li>
  <li>move between items in the footer’s element path.</li>
</ul>
<p>The <strong>Down</strong> and <strong>Up</strong> arrow keys</p>
<ul>
  <li>move between menu items in a menu.</li>
  <li>move between items in a toolbar pop-up menu.</li>
</ul>
<p><strong>Arrow</strong> keys cycle within the focused UI section.</p>
<p>To close an open menu, an open sub-menu, or an open pop-up menu, press the <strong>Esc</strong> key.</p>
<p>If the current focus is at the ‘top’ of a particular UI section, pressing the <strong>Esc</strong> key also exits keyboard navigation entirely.</p>
<h1>Execute a menu item or toolbar button</h1>
<p>When the desired menu item or toolbar button is highlighted, press <strong>Return</strong>, <strong>Enter</strong>, or the <strong>Space bar</strong> to execute the item.</p>
<h1>Navigate non-tabbed dialogs</h1>
<p>In non-tabbed dialogs, the first interactive component takes focus when the dialog opens.</p>
<p>Navigate between interactive dialog components by pressing <strong>Tab</strong> or <strong>Shift+Tab</strong>.</p>
<h1>Navigate tabbed dialogs</h1>
<p>In tabbed dialogs, the first button in the tab menu takes focus when the dialog opens.</p>
<p>Navigate between interactive components of this dialog tab by pressing <strong>Tab</strong> or <strong>Shift+Tab</strong>.</p>
<p>Switch to another dialog tab by giving the tab menu focus and then pressing the appropriate <strong>Arrow</strong> key to cycle through the available tabs.</p>`;

if (!tinymce.Resource.has('tinymce.html-i18n.help-keynav.en')) {
  tinymce.Resource.add('tinymce.html-i18n.help-keynav.en', HELP_KEYNAV_EN_HTML);
}

const BASE_TINYMCE_PLUGINS = [
  // Core Editing
  'charmap',
  'code',
  'codesample',
  'directionality',
  'emoticons',
  'image',
  'importcss',
  'insertdatetime',
  'link',
  'media',
  'nonbreaking',
  'visualblocks',
  'visualchars',
  // Productivity
  'autolink',
  'autosave',
  'fullscreen',
  'help',
  'preview',
  'quickbars',
  'save',
  'searchreplace',
  'wordcount',
  // Document Organization
  'accordion',
  'anchor',
  'advlist',
  'lists',
  'pagebreak',
  'table',
];

const TINYMCE_TOOLBAR = [
  'save restoredraft undo redo',
  'blocks fontfamily fontsize',
  'bold italic underline strikethrough | forecolor backcolor removeformat',
  'alignleft aligncenter alignright alignjustify | ltr rtl',
  'bullist numlist outdent indent | accordion table pagebreak',
  'lorelink link anchor image media codesample | charmap emoticons insertdatetime nonbreaking',
  'searchreplace | visualblocks visualchars | code preview fullscreen help',
].join(' | ');

export interface TypingActivityEvent {
  noteId: string;
  kind: 'type' | 'paste' | 'cut' | 'undo';
  text: string;
  timestamp: number;
}

export interface RichTextEditorActions {
  captureSelectionQuote: () => string | null;
  wrapSelectionWithComment: (commentId: string) => void;
  scrollToComment: (commentId: string) => void;
  unwrapComment: (commentId: string) => void;
  captureNoteLinkSelection: () => string;
  insertNoteLink: (targetNoteId: string, label: string) => void;
  insertLoreLink: (target: LoreLinkTarget) => void;
  getPlainText: () => string;
  setContent: (html: string) => void;
  openSearchReplace: (term: string) => void;
}

const LORE_TYPE_LABEL: Record<LoreLinkType, string> = {
  note: 'Note',
  character: 'Character',
  world: 'World DB',
  map: 'Map',
  pin: 'Location',
  timeline: 'Timeline',
  event: 'Event',
  mindmap: 'Mind Map',
};

const LORE_TYPE_PREFIX: Record<LoreLinkType, string> = {
  note: 'Open note',
  character: 'Open character',
  world: 'Open World DB entry',
  map: 'Open map',
  pin: 'Open location pin',
  timeline: 'Open timeline',
  event: 'Open event',
  mindmap: 'Open mind map',
};

interface AnchorBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface ActiveLinkPopover {
  type: LoreLinkType;
  id: string;
  subId?: string;
  label: string;
  anchorBox: AnchorBox;
  anchorEl: HTMLAnchorElement;
}

interface HoverPreviewState {
  key: string;
  type: LoreLinkType;
  id: string;
  subId?: string;
  fallbackLabel: string;
  anchorBox: AnchorBox;
}

interface OverlayPos {
  left: number;
  top: number;
  placeAbove: boolean;
  ready: boolean;
}

const VIEWPORT_MARGIN = 12;
const ANCHOR_GAP = 8;

function computeOverlayPosition(
  anchorBox: AnchorBox,
  cardWidth: number,
  cardHeight: number
): OverlayPos {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const centerX = (anchorBox.left + anchorBox.right) / 2;
  const minLeft = VIEWPORT_MARGIN;
  const maxLeft = Math.max(VIEWPORT_MARGIN, vw - cardWidth - VIEWPORT_MARGIN);
  const left = Math.round(Math.max(minLeft, Math.min(maxLeft, centerX - cardWidth / 2)));

  const spaceBelow = vh - anchorBox.bottom - ANCHOR_GAP - VIEWPORT_MARGIN;
  const spaceAbove = anchorBox.top - ANCHOR_GAP - VIEWPORT_MARGIN;
  const placeAbove = spaceBelow < cardHeight && spaceAbove >= spaceBelow;

  const rawTop = placeAbove
    ? anchorBox.top - cardHeight - ANCHOR_GAP
    : anchorBox.bottom + ANCHOR_GAP;
  const maxTop = Math.max(VIEWPORT_MARGIN, vh - cardHeight - VIEWPORT_MARGIN);
  const top = Math.round(Math.max(VIEWPORT_MARGIN, Math.min(maxTop, rawTop)));

  return {left, top, placeAbove, ready: true};
}

const LORE_BADGE_STYLE: Record<LoreLinkType, string> = {
  note: 'bg-[#007AFF]/14 text-[#0058B8] dark:bg-[#5AC8FA]/18 dark:text-[#7DD3FC]',
  character: 'bg-violet-500/14 text-violet-700 dark:bg-violet-400/20 dark:text-violet-200',
  world: 'bg-emerald-500/14 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-200',
  map: 'bg-amber-500/16 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200',
  pin: 'bg-amber-500/16 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200',
  timeline: 'bg-rose-500/14 text-rose-700 dark:bg-rose-400/20 dark:text-rose-200',
  event: 'bg-rose-500/14 text-rose-700 dark:bg-rose-400/20 dark:text-rose-200',
  mindmap: 'bg-indigo-500/14 text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200',
};

interface RichTextEditorProps {
  noteId: string;
  initialContent: string;
  theme: ThemeMode;
  sizeMode: EditorSizeMode;
  activeCommentId?: string | null;
  actionsRef?: React.MutableRefObject<RichTextEditorActions | null>;
  onSelectComment?: (commentId: string) => void;
  onOpenNoteLink?: (targetNoteId: string) => void;
  onOpenLoreLink?: (target: {type: LoreLinkType; id: string; subId?: string}) => void;
  onRequestLoreLink?: (selectedText: string) => void;
  loreLinkTargets?: LoreLinkTarget[];
  wpmActive?: boolean;
  onTypingActivity?: (event: TypingActivityEvent) => void;
  onShortcut?: (action: 'focus' | 'escape' | 'wpm-toggle' | 'wpm-stop') => void;
  onChange: (noteId: string, html: string) => void;
  onSaveNow: (noteId: string, html: string) => void;
}

export function RichTextEditor({
  noteId,
  initialContent,
  theme,
  sizeMode,
  activeCommentId = null,
  actionsRef,
  onSelectComment,
  onOpenNoteLink,
  onOpenLoreLink,
  onRequestLoreLink,
  loreLinkTargets = [],
  wpmActive = false,
  onTypingActivity,
  onShortcut,
  onChange,
  onSaveNow,
}: RichTextEditorProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<TinyMCEEditor | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const savedLinkRangeRef = useRef<Range | null>(null);
  const noteIdRef = useRef(noteId);
  const initialContentRef = useRef(initialContent);
  const onChangeRef = useRef(onChange);
  const onSaveNowRef = useRef(onSaveNow);
  const onSelectCommentRef = useRef(onSelectComment);
  const onOpenNoteLinkRef = useRef(onOpenNoteLink);
  const onOpenLoreLinkRef = useRef(onOpenLoreLink);
  const onRequestLoreLinkRef = useRef(onRequestLoreLink);
  const loreLinkTargetsRef = useRef(loreLinkTargets);
  const wpmActiveRef = useRef(wpmActive);
  const emitTimerRef = useRef<number | null>(null);
  const onTypingActivityRef = useRef(onTypingActivity);
  const onShortcutRef = useRef(onShortcut);
  const [linkPopover, setLinkPopover] = useState<ActiveLinkPopover | null>(null);
  const [hoverPreview, setHoverPreview] = useState<HoverPreviewState | null>(null);
  const [mentionMenu, setMentionMenu] = useState<{
    query: string;
    anchorBox: {left: number; right: number; top: number; bottom: number};
    activeIndex: number;
    textNode: Text;
    startOffset: number;
    endOffset: number;
  } | null>(null);
  const [hoverPos, setHoverPos] = useState<OverlayPos>({left: -9999, top: -9999, placeAbove: false, ready: false});
  const [popoverPos, setPopoverPos] = useState<OverlayPos>({left: -9999, top: -9999, placeAbove: false, ready: false});
  const [mentionPos, setMentionPos] = useState<OverlayPos>({left: -9999, top: -9999, placeAbove: false, ready: false});
  const hoverCardRef = useRef<HTMLDivElement>(null);
  const popoverCardRef = useRef<HTMLDivElement>(null);
  const mentionCardRef = useRef<HTMLDivElement>(null);
  const mentionMenuRef = useRef(mentionMenu);
  mentionMenuRef.current = mentionMenu;
  const hoverShowTimerRef = useRef<number | null>(null);
  const hoverHideTimerRef = useRef<number | null>(null);
  const hoveredAnchorRef = useRef<HTMLAnchorElement | null>(null);
  const loreTargetMapRef = useRef<Map<string, LoreLinkTarget>>(new Map());

  const mentionMatches = useMemo(() => {
    if (!mentionMenu) return [] as LoreLinkTarget[];
    const q = mentionMenu.query.trim().toLowerCase();
    const list = loreLinkTargets.filter((t) => {
      if (!q) return true;
      return (
        t.label.toLowerCase().includes(q) ||
        (t.previewSubtitle ?? '').toLowerCase().includes(q) ||
        LORE_TYPE_LABEL[t.type].toLowerCase().includes(q)
      );
    });
    // Prefer starts-with matches, then exact alphabetical
    if (q) {
      list.sort((a, b) => {
        const aStarts = a.label.toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = b.label.toLowerCase().startsWith(q) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        return a.label.localeCompare(b.label);
      });
    }
    return list.slice(0, 8);
  }, [mentionMenu, loreLinkTargets]);
  const mentionMatchesRef = useRef(mentionMatches);
  mentionMatchesRef.current = mentionMatches;

  useLayoutEffect(() => {
    if (!hoverPreview) {
      setHoverPos((p) => (p.ready ? {...p, ready: false} : p));
      return;
    }
    const el = hoverCardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setHoverPos(computeOverlayPosition(hoverPreview.anchorBox, rect.width || 290, rect.height || 160));
  }, [hoverPreview]);

  useLayoutEffect(() => {
    if (!linkPopover) {
      setPopoverPos((p) => (p.ready ? {...p, ready: false} : p));
      return;
    }
    const el = popoverCardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPopoverPos(computeOverlayPosition(linkPopover.anchorBox, rect.width || 240, rect.height || 40));
  }, [linkPopover]);

  useLayoutEffect(() => {
    if (!mentionMenu) {
      setMentionPos((p) => (p.ready ? {...p, ready: false} : p));
      return;
    }
    const el = mentionCardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setMentionPos(computeOverlayPosition(mentionMenu.anchorBox, rect.width || 280, rect.height || 240));
  }, [mentionMenu, mentionMatches.length]);

  const clearHoverTimers = () => {
    if (hoverShowTimerRef.current !== null) {
      window.clearTimeout(hoverShowTimerRef.current);
      hoverShowTimerRef.current = null;
    }
    if (hoverHideTimerRef.current !== null) {
      window.clearTimeout(hoverHideTimerRef.current);
      hoverHideTimerRef.current = null;
    }
  };

  useEffect(() => {
    const map = new Map<string, LoreLinkTarget>();
    for (const t of loreLinkTargets) {
      map.set(`${t.type}:${t.id}:${t.subId ?? ''}`, t);
    }
    loreTargetMapRef.current = map;
  }, [loreLinkTargets]);

  useEffect(() => {
    return () => {
      clearHoverTimers();
    };
  }, []);

  onChangeRef.current = onChange;
  onSaveNowRef.current = onSaveNow;
  onSelectCommentRef.current = onSelectComment;
  onOpenNoteLinkRef.current = onOpenNoteLink;
  onOpenLoreLinkRef.current = onOpenLoreLink;
  onRequestLoreLinkRef.current = onRequestLoreLink;
  loreLinkTargetsRef.current = loreLinkTargets;
  wpmActiveRef.current = wpmActive;
  onTypingActivityRef.current = onTypingActivity;
  onShortcutRef.current = onShortcut;
  initialContentRef.current = initialContent;

  // Register imperative helpers for inline commenting
  useEffect(() => {
    if (!actionsRef) return;
    actionsRef.current = {
      captureSelectionQuote: () => {
        const editor = editorRef.current;
        if (!editor) return null;
        const sel = editor.selection;
        let text = sel.getContent({format: 'text'}).trim();
        let range = sel.getRng().cloneRange();

        // If cursor has no selection, fall back to the paragraph/block containing the cursor
        if (!text) {
          const block = editor.dom.getParent(sel.getNode(), 'p,li,h1,h2,h3,h4,blockquote');
          if (block && block.textContent && block.textContent.trim()) {
            const doc = editor.getDoc();
            range = doc.createRange();
            range.selectNodeContents(block);
            text = block.textContent.trim();
          }
        }
        if (!text) return null;
        savedRangeRef.current = range;
        return text.slice(0, 220);
      },
      wrapSelectionWithComment: (commentId: string) => {
        const editor = editorRef.current;
        const range = savedRangeRef.current;
        if (!editor || !range) return;
        const doc = editor.getDoc();
        editor.undoManager.transact(() => {
          const mark = doc.createElement('mark');
          mark.setAttribute('data-comment-id', commentId);
          try {
            range.surroundContents(mark);
          } catch {
            const fragment = range.extractContents();
            mark.appendChild(fragment);
            range.insertNode(mark);
          }
        });
        savedRangeRef.current = null;
        const clean = sanitizeHtml(editor.getContent());
        onChangeRef.current(noteIdRef.current, clean);
      },
      scrollToComment: (commentId: string) => {
        const editor = editorRef.current;
        if (!editor) return;
        const body = editor.getBody();
        if (!body) return;
        const marks = body.querySelectorAll<HTMLElement>(`mark[data-comment-id="${commentId}"]`);
        if (marks.length > 0) {
          marks[0].scrollIntoView({behavior: 'smooth', block: 'center'});
        }
      },
      unwrapComment: (commentId: string) => {
        const editor = editorRef.current;
        if (!editor) return;
        const body = editor.getBody();
        if (!body) return;
        const marks = body.querySelectorAll(`mark[data-comment-id="${commentId}"]`);
        if (marks.length === 0) return;
        editor.undoManager.transact(() => {
          marks.forEach((mark) => {
            const parent = mark.parentNode;
            if (!parent) return;
            while (mark.firstChild) {
              parent.insertBefore(mark.firstChild, mark);
            }
            parent.removeChild(mark);
          });
        });
        const clean = sanitizeHtml(editor.getContent());
        onChangeRef.current(noteIdRef.current, clean);
      },
      captureNoteLinkSelection: () => {
        const editor = editorRef.current;
        if (!editor) {
          savedLinkRangeRef.current = null;
          return '';
        }
        try {
          const rng = editor.selection.getRng().cloneRange();
          savedLinkRangeRef.current = rng;
          return rng.toString().trim();
        } catch {
          savedLinkRangeRef.current = null;
          return '';
        }
      },
      insertNoteLink: (targetNoteId: string, label: string) => {
        actionsRef.current?.insertLoreLink({type: 'note', id: targetNoteId, label});
      },
      insertLoreLink: (target: LoreLinkTarget) => {
        const editor = editorRef.current;
        if (!editor) return;
        editor.focus();
        const doc = editor.getDoc();
        const sel = editor.selection;
        const rng = savedLinkRangeRef.current ?? sel.getRng();
        savedLinkRangeRef.current = null;
        const selectedText = rng.toString().trim();
        const display = selectedText || target.label || 'Untitled';
        const href = target.subId
          ? `#lore:${target.type}:${target.id}:${target.subId}`
          : `#lore:${target.type}:${target.id}`;
        editor.undoManager.transact(() => {
          const anchor = doc.createElement('a');
          anchor.setAttribute('href', href);
          anchor.setAttribute('data-lore-type', target.type);
          anchor.setAttribute('data-lore-id', target.id);
          if (target.subId) {
            anchor.setAttribute('data-lore-sub-id', target.subId);
          }
          if (target.type === 'note') {
            anchor.setAttribute('data-note-link', target.id);
          }
          anchor.setAttribute('class', `lore-link lore-link-${target.type}`);
          anchor.setAttribute('title', `${LORE_TYPE_PREFIX[target.type]}: ${target.label}`);
          anchor.textContent = display;
          if (!rng.collapsed) {
            rng.deleteContents();
            rng.insertNode(anchor);
            const afterRng = doc.createRange();
            afterRng.setStartAfter(anchor);
            afterRng.collapse(true);
            sel.setRng(afterRng);
          } else {
            rng.insertNode(anchor);
            const space = doc.createTextNode('\u00A0');
            anchor.parentNode?.insertBefore(space, anchor.nextSibling);
            const afterRng = doc.createRange();
            afterRng.setStartAfter(space);
            afterRng.collapse(true);
            sel.setRng(afterRng);
          }
        });
        const clean = sanitizeHtml(editor.getContent());
        onChangeRef.current(noteIdRef.current, clean);
      },
      getPlainText: () => {
        const editor = editorRef.current;
        if (!editor) return '';
        return editor.getContent({format: 'text'}) ?? '';
      },
      setContent: (html: string) => {
        const editor = editorRef.current;
        if (!editor) return;
        const clean = sanitizeHtml(html);
        editor.setContent(clean);
        editor.undoManager.clear();
        editor.setDirty(false);
      },
      openSearchReplace: (term: string) => {
        const editor = editorRef.current;
        const trimmed = term.trim();
        if (!editor || !trimmed) return;
        try {
          editor.windowManager.close();
        } catch {
          // no dialog open
        }
        editor.focus();
        editor.execCommand('SearchReplace');
        window.setTimeout(() => {
          const input = document.querySelector<HTMLInputElement>(
            '.tox-dialog input[placeholder="Find"]'
          );
          if (!input) return;
          const nativeSetter = Object.getOwnPropertyDescriptor(
            window.HTMLInputElement.prototype,
            'value'
          )?.set;
          if (nativeSetter) {
            nativeSetter.call(input, trimmed);
          } else {
            input.value = trimmed;
          }
          input.dispatchEvent(new Event('input', {bubbles: true}));
          input.focus();
          input.select();
          window.setTimeout(() => {
            const buttons = Array.from(
              document.querySelectorAll<HTMLButtonElement>('.tox-dialog button.tox-button')
            );
            const findBtn = buttons.find((b) => b.textContent?.trim() === 'Find');
            findBtn?.click();
          }, 25);
        }, 50);
      },
    };
    return () => {
      actionsRef.current = null;
    };
  }, [actionsRef]);

  // Highlight the active comment mark inside TinyMCE body
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const body = editor.getBody();
    if (!body) return;
    body.querySelectorAll('mark[data-comment-id]').forEach((el) => {
      if (activeCommentId && el.getAttribute('data-comment-id') === activeCommentId) {
        el.setAttribute('data-comment-active', 'true');
      } else {
        el.removeAttribute('data-comment-active');
      }
    });
  }, [activeCommentId, noteId]);

  // Initialize (or re-configure on theme / sizeMode switch) TinyMCE instance
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    const isDark = theme === 'dark';
    const isFit = sizeMode === 'fit';
    const base = import.meta.env.BASE_URL.endsWith('/')
      ? import.meta.env.BASE_URL
      : `${import.meta.env.BASE_URL}/`;

    // Fresh textarea per init so React never fights TinyMCE DOM mutations
    host.innerHTML = '';
    const textarea = document.createElement('textarea');
    textarea.id = `lorecodex-editor-${noteIdRef.current}`;
    textarea.value = sanitizeHtml(initialContentRef.current);
    host.appendChild(textarea);

    const activePlugins = isFit
      ? BASE_TINYMCE_PLUGINS.join(' ')
      : [...BASE_TINYMCE_PLUGINS, 'autoresize'].join(' ');

    const commentStyles = isDark
      ? `mark[data-comment-id] { background-color: rgba(251, 191, 36, 0.24); color: inherit; border-bottom: 1.5px solid rgba(251, 191, 36, 0.72); border-radius: 3px; padding: 0 1px; cursor: pointer; }
         mark[data-comment-id][data-comment-active="true"] { background-color: rgba(251, 191, 36, 0.44); border-bottom-color: #fbbf24; }
         a.lore-link, a.lore-note-link, a[data-note-link], a[data-lore-type] { border-radius: 5px; padding: 1px 5px; text-decoration: none !important; cursor: pointer; font-weight: 500; border-bottom: 1.5px dashed currentColor; transition: filter 0.12s ease; }
         a.lore-link:hover, a.lore-note-link:hover, a[data-note-link]:hover, a[data-lore-type]:hover { filter: brightness(1.18); }
         a.lore-link-note, a.lore-note-link, a[data-note-link] { color: #7dd3fc !important; background-color: rgba(56, 189, 248, 0.16); }
         a.lore-link-character { color: #c4b5fd !important; background-color: rgba(167, 139, 250, 0.18); }
         a.lore-link-world { color: #6ee7b7 !important; background-color: rgba(52, 211, 153, 0.16); }
         a.lore-link-map, a.lore-link-pin { color: #fcd34d !important; background-color: rgba(251, 191, 36, 0.16); }
         a.lore-link-timeline, a.lore-link-event { color: #fda4af !important; background-color: rgba(251, 113, 133, 0.18); }
         a.lore-link-mindmap { color: #a5b4fc !important; background-color: rgba(129, 140, 248, 0.18); }`
      : `mark[data-comment-id] { background-color: rgba(251, 191, 36, 0.28); color: inherit; border-bottom: 1.5px solid rgba(217, 119, 6, 0.72); border-radius: 3px; padding: 0 1px; cursor: pointer; }
         mark[data-comment-id][data-comment-active="true"] { background-color: rgba(251, 191, 36, 0.56); border-bottom-color: #d97706; }
         a.lore-link, a.lore-note-link, a[data-note-link], a[data-lore-type] { border-radius: 5px; padding: 1px 5px; text-decoration: none !important; cursor: pointer; font-weight: 500; border-bottom: 1.5px dashed currentColor; transition: filter 0.12s ease; }
         a.lore-link:hover, a.lore-note-link:hover, a[data-note-link]:hover, a[data-lore-type]:hover { filter: brightness(0.95); }
         a.lore-link-note, a.lore-note-link, a[data-note-link] { color: #0058b8 !important; background-color: rgba(0, 122, 255, 0.11); }
         a.lore-link-character { color: #6d28d9 !important; background-color: rgba(124, 58, 237, 0.11); }
         a.lore-link-world { color: #047857 !important; background-color: rgba(16, 185, 129, 0.12); }
         a.lore-link-map, a.lore-link-pin { color: #b45309 !important; background-color: rgba(245, 158, 11, 0.14); }
         a.lore-link-timeline, a.lore-link-event { color: #be123c !important; background-color: rgba(244, 63, 94, 0.12); }
         a.lore-link-mindmap { color: #4338ca !important; background-color: rgba(99, 102, 241, 0.12); }`;

    tinymce
      .init({
        target: textarea,
        base_url: `${base}tinymce`,
        skin_url: `${base}tinymce/skins/ui/${isDark ? 'oxide-dark' : 'oxide'}`,
        content_css: [
          `${base}tinymce/skins/content/${isDark ? 'dark' : 'default'}/content.min.css`,
          `${base}tinymce/lorecodex-content.css`,
        ],
        content_style: isDark
          ? `html, body { background-color: #101524 !important; color: #f1f5f9 !important; caret-color: #5ac8fa; color-scheme: dark; } a { color: #60a5fa; } code { background-color: rgba(148,163,184,0.22); color: #f8fafc; } table td, table th { border-color: rgba(148,163,184,0.32); } .mce-content-body[data-mce-placeholder]:not(.mce-visualblocks)::before { color: rgba(148,163,184,0.72) !important; } ${commentStyles}`
          : `html, body { background-color: #ffffff !important; color: #18181b !important; caret-color: #0071e3; color-scheme: light; } a { color: #0066cc; } code { background-color: rgba(15,23,42,0.08); color: #18181b; } .mce-content-body[data-mce-placeholder]:not(.mce-visualblocks)::before { color: rgba(100,116,139,0.75) !important; } ${commentStyles}`,
        emoticons_database_url: `${base}tinymce/emoticons/emojis.min.js`,
        plugins: activePlugins,
        menubar: 'file edit view insert format tools table help',
        toolbar: TINYMCE_TOOLBAR,
        toolbar_mode: 'sliding',
        toolbar_sticky: !isFit,
        branding: false,
        promotion: false,
        width: '100%',
        height: isFit ? '100%' : undefined,
        min_height: isFit ? 220 : 460,
        resize: isFit ? false : true,
        autoresize_bottom_margin: 48,
        autosave_prefix: 'lorecodex-autosave-{path}{query}-{id}-',
        autosave_interval: '20s',
        autosave_retention: '60m',
        autosave_restore_when_empty: false,
        autosave_ask_before_unload: false,
        importcss_append: true,
        image_advtab: true,
        link_default_target: '_blank',
        nonbreaking_force_tab: true,
        quickbars_selection_toolbar: 'bold italic underline | lorelink quicklink h2 h3 blockquote',
        quickbars_insert_toolbar: 'quickimage quicktable accordion pagebreak',
        insertdatetime_formats: ['%Y-%m-%d', '%H:%M:%S', '%B %d, %Y', '%A, %B %d, %Y'],
        save_enablewhendirty: false,
        save_onsavecallback: (ed: TinyMCEEditor) => {
          const clean = sanitizeHtml(ed.getContent());
          onSaveNowRef.current(noteIdRef.current, clean);
        },
        setup: (editor) => {
          editor.ui.registry.addButton('lorelink', {
            icon: 'bookmark',
            tooltip: 'Link selected text to a character, location, event, timeline, mind map, World DB entry, or note',
            onAction: () => {
              const selected = actionsRef?.current?.captureNoteLinkSelection() ?? '';
              onRequestLoreLinkRef.current?.(selected);
            },
          });

          const registerLoreAutocompleter = (name: string, trigger: string) => {
            editor.ui.registry.addAutocompleter(name, {
              trigger,
              minChars: 0,
              columns: 1,
              matches: (_rng, text) => !text.includes('\n'),
              fetch: (pattern) => {
                const q = pattern.trim().toLowerCase();
                const all = loreLinkTargetsRef.current;
                const filtered = all
                  .filter((t) => {
                    if (!q) return true;
                    return (
                      t.label.toLowerCase().includes(q) ||
                      LORE_TYPE_LABEL[t.type].toLowerCase().includes(q)
                    );
                  })
                  .slice(0, 12);
                return Promise.resolve(
                  filtered.map((t) => ({
                    type: 'autocompleteitem' as const,
                    value: JSON.stringify(t),
                    text: `${t.label}  ·  ${LORE_TYPE_LABEL[t.type]}`,
                  }))
                );
              },
              onAction: (autocompleteApi, rng, value) => {
                try {
                  const target = JSON.parse(value) as LoreLinkTarget;
                  editor.selection.setRng(rng);
                  const doc = editor.getDoc();
                  const href = target.subId
                    ? `#lore:${target.type}:${target.id}:${target.subId}`
                    : `#lore:${target.type}:${target.id}`;
                  editor.undoManager.transact(() => {
                    const anchor = doc.createElement('a');
                    anchor.setAttribute('href', href);
                    anchor.setAttribute('data-lore-type', target.type);
                    anchor.setAttribute('data-lore-id', target.id);
                    if (target.subId) anchor.setAttribute('data-lore-sub-id', target.subId);
                    if (target.type === 'note') anchor.setAttribute('data-note-link', target.id);
                    anchor.setAttribute('class', `lore-link lore-link-${target.type}`);
                    anchor.setAttribute('title', `${LORE_TYPE_PREFIX[target.type]}: ${target.label}`);
                    anchor.textContent = target.label;
                    const activeRng = editor.selection.getRng();
                    activeRng.deleteContents();
                    activeRng.insertNode(anchor);
                    const space = doc.createTextNode('\u00A0');
                    anchor.parentNode?.insertBefore(space, anchor.nextSibling);
                    const afterRng = doc.createRange();
                    afterRng.setStartAfter(space);
                    afterRng.collapse(true);
                    editor.selection.setRng(afterRng);
                  });
                  onChangeRef.current(noteIdRef.current, sanitizeHtml(editor.getContent()));
                } catch {
                  // ignore malformed value
                }
                autocompleteApi.hide();
              },
            });
          };
          registerLoreAutocompleter('lorementions', '@');
          registerLoreAutocompleter('lorebrackets', '[[');

          editor.on('init', () => {
            if (cancelled) {
              editor.remove();
              return;
            }
            editorRef.current = editor;
            editor.setContent(sanitizeHtml(initialContentRef.current));
            // Force layout pass once mounted so Fit mode matches the exact editor box
            if (isFit && wrapRef.current) {
              const rect = wrapRef.current.getBoundingClientRect();
              const container = editor.getContainer();
              if (container && rect.height > 0) {
                container.style.height = '100%';
                container.style.width = '100%';
              }
            }
          });

          const parseLoreAnchor = (
            el: HTMLAnchorElement
          ): {type: LoreLinkType; id: string; subId?: string} | null => {
            const loreType = el.getAttribute('data-lore-type') as LoreLinkType | null;
            const loreId = el.getAttribute('data-lore-id');
            if (loreType && loreId) {
              return {
                type: loreType,
                id: loreId,
                subId: el.getAttribute('data-lore-sub-id') || undefined,
              };
            }
            const href = el.getAttribute('href') ?? '';
            if (href.startsWith('#lore:')) {
              const parts = href.slice('#lore:'.length).split(':');
              if (parts.length >= 2 && parts[0] && parts[1]) {
                return {type: parts[0] as LoreLinkType, id: parts[1], subId: parts[2] || undefined};
              }
            }
            const legacyNoteId =
              el.getAttribute('data-note-link') ||
              (href.startsWith('#lore-note:') ? href.slice('#lore-note:'.length).trim() : '');
            if (legacyNoteId) {
              return {type: 'note', id: legacyNoteId};
            }
            return null;
          };

          editor.on('click', (e: MouseEvent) => {
            const target = e.target as HTMLElement | null;
            const loreAnchor = target?.closest?.(
              'a[data-lore-type], a[href^="#lore:"], a[data-note-link], a[href^="#lore-note:"]'
            ) as HTMLAnchorElement | null;
            if (loreAnchor) {
              const parsed = parseLoreAnchor(loreAnchor);
              if (parsed) {
                clearHoverTimers();
                hoveredAnchorRef.current = null;
                setHoverPreview(null);
                if (e.metaKey || e.ctrlKey) {
                  e.preventDefault();
                  e.stopPropagation();
                  setLinkPopover(null);
                  if (onOpenLoreLinkRef.current) {
                    onOpenLoreLinkRef.current(parsed);
                  } else if (parsed.type === 'note' && onOpenNoteLinkRef.current) {
                    onOpenNoteLinkRef.current(parsed.id);
                  }
                  return;
                }
                const iframe = editor.getContentAreaContainer()?.querySelector('iframe');
                const iframeRect = iframe?.getBoundingClientRect();
                const anchorRect = loreAnchor.getBoundingClientRect();
                const anchorBox: AnchorBox = {
                  left: (iframeRect?.left ?? 0) + anchorRect.left,
                  right: (iframeRect?.left ?? 0) + anchorRect.right,
                  top: (iframeRect?.top ?? 0) + anchorRect.top,
                  bottom: (iframeRect?.top ?? 0) + anchorRect.bottom,
                };
                setLinkPopover({
                  ...parsed,
                  label: loreAnchor.textContent?.trim() || loreAnchor.getAttribute('title') || 'Link',
                  anchorBox,
                  anchorEl: loreAnchor,
                });
                return;
              }
            }
            setLinkPopover(null);
            const mark = target?.closest?.('mark[data-comment-id]') as HTMLElement | null;
            const cid = mark?.getAttribute('data-comment-id');
            if (cid && onSelectCommentRef.current) {
              onSelectCommentRef.current(cid);
            }
          });

          const LORE_ANCHOR_SELECTOR =
            'a[data-lore-type], a[href^="#lore:"], a[data-note-link], a[href^="#lore-note:"]';

          editor.on('mouseover', (e: MouseEvent) => {
            const target = e.target as HTMLElement | null;
            const loreAnchor = target?.closest?.(LORE_ANCHOR_SELECTOR) as HTMLAnchorElement | null;
            if (!loreAnchor) return;
            const parsed = parseLoreAnchor(loreAnchor);
            if (!parsed) return;
            if (hoverHideTimerRef.current !== null) {
              window.clearTimeout(hoverHideTimerRef.current);
              hoverHideTimerRef.current = null;
            }
            if (hoveredAnchorRef.current === loreAnchor) return;
            hoveredAnchorRef.current = loreAnchor;
            if (hoverShowTimerRef.current !== null) {
              window.clearTimeout(hoverShowTimerRef.current);
            }
            hoverShowTimerRef.current = window.setTimeout(() => {
              hoverShowTimerRef.current = null;
              if (hoveredAnchorRef.current !== loreAnchor) return;
              const iframe = editor.getContentAreaContainer()?.querySelector('iframe');
              const iframeRect = iframe?.getBoundingClientRect();
              const anchorRect = loreAnchor.getBoundingClientRect();
              const anchorBox: AnchorBox = {
                left: (iframeRect?.left ?? 0) + anchorRect.left,
                right: (iframeRect?.left ?? 0) + anchorRect.right,
                top: (iframeRect?.top ?? 0) + anchorRect.top,
                bottom: (iframeRect?.top ?? 0) + anchorRect.bottom,
              };
              setHoverPreview({
                key: `${parsed.type}:${parsed.id}:${parsed.subId ?? ''}:${Math.round(anchorBox.left)}:${Math.round(anchorBox.top)}`,
                ...parsed,
                fallbackLabel:
                  loreAnchor.textContent?.trim() || loreAnchor.getAttribute('title') || 'Link',
                anchorBox,
              });
            }, 220);
          });

          editor.on('mouseout', (e: MouseEvent) => {
            const target = e.target as HTMLElement | null;
            const loreAnchor = target?.closest?.(LORE_ANCHOR_SELECTOR) as HTMLAnchorElement | null;
            if (!loreAnchor) return;
            const related = e.relatedTarget as Node | null;
            if (related && loreAnchor.contains(related)) return;
            hoveredAnchorRef.current = null;
            if (hoverShowTimerRef.current !== null) {
              window.clearTimeout(hoverShowTimerRef.current);
              hoverShowTimerRef.current = null;
            }
            if (hoverHideTimerRef.current !== null) {
              window.clearTimeout(hoverHideTimerRef.current);
            }
            hoverHideTimerRef.current = window.setTimeout(() => {
              hoverHideTimerRef.current = null;
              setHoverPreview(null);
            }, 150);
          });

          editor.on('scroll blur', () => {
            clearHoverTimers();
            hoveredAnchorRef.current = null;
            setHoverPreview(null);
            setLinkPopover(null);
            setMentionMenu(null);
          });

          const updateMentionTrigger = () => {
            if (cancelled) return;
            const targets = loreLinkTargetsRef.current;
            if (!targets || targets.length === 0) {
              setMentionMenu(null);
              return;
            }
            const rng = editor.selection.getRng();
            if (!rng || !rng.collapsed || rng.startContainer.nodeType !== Node.TEXT_NODE) {
              setMentionMenu(null);
              return;
            }
            const textNode = rng.startContainer as Text;
            // Don't trigger inside existing lore links
            const parentEl = textNode.parentElement;
            if (parentEl && parentEl.closest('a')) {
              setMentionMenu(null);
              return;
            }
            const caretOffset = rng.startOffset;
            const before = (textNode.textContent ?? '').slice(0, caretOffset);
            const match = before.match(/(?:^|[\s([{"'“‘—–])@([^\n@]{0,28})$/);
            if (!match) {
              setMentionMenu(null);
              return;
            }
            const query = match[1];
            const startOffset = caretOffset - query.length - 1;
            const iframeEl = editor.getContainer().querySelector('iframe');
            const iframeRect = iframeEl ? iframeEl.getBoundingClientRect() : null;
            const caretRange = editor.getDoc().createRange();
            try {
              caretRange.setStart(textNode, Math.max(0, startOffset));
              caretRange.setEnd(textNode, caretOffset);
            } catch {
              setMentionMenu(null);
              return;
            }
            const rawRect = caretRange.getBoundingClientRect();
            const anchorBox = iframeRect
              ? {
                  left: iframeRect.left + rawRect.left,
                  right: iframeRect.left + Math.max(rawRect.right, rawRect.left + 8),
                  top: iframeRect.top + rawRect.top,
                  bottom: iframeRect.top + Math.max(rawRect.bottom, rawRect.top + 18),
                }
              : {
                  left: rawRect.left,
                  right: Math.max(rawRect.right, rawRect.left + 8),
                  top: rawRect.top,
                  bottom: Math.max(rawRect.bottom, rawRect.top + 18),
                };
            setMentionMenu((prev) => ({
              query,
              anchorBox,
              activeIndex: prev && prev.query === query ? prev.activeIndex : 0,
              textNode,
              startOffset,
              endOffset: caretOffset,
            }));
          };

          editor.on('click', () => {
            updateMentionTrigger();
          });

          const flushEmit = () => {
            if (emitTimerRef.current !== null) {
              window.clearTimeout(emitTimerRef.current);
              emitTimerRef.current = null;
            }
            if (cancelled) return;
            const clean = sanitizeHtml(editor.getContent());
            onChangeRef.current(noteIdRef.current, clean);
          };

          const scheduleEmit = () => {
            if (cancelled) return;
            if (emitTimerRef.current !== null) {
              window.clearTimeout(emitTimerRef.current);
            }
            emitTimerRef.current = window.setTimeout(() => {
              emitTimerRef.current = null;
              if (cancelled) return;
              const clean = sanitizeHtml(editor.getContent());
              onChangeRef.current(noteIdRef.current, clean);
            }, 130);
          };

          let recentSpecial: {kind: 'paste' | 'cut' | 'undo'; at: number} | null = null;
          const emitActivity = (kind: TypingActivityEvent['kind']) => {
            if (cancelled || !wpmActiveRef.current || !onTypingActivityRef.current) return;
            const text = editor.getContent({format: 'text'}) ?? '';
            onTypingActivityRef.current({
              noteId: noteIdRef.current,
              kind,
              text,
              timestamp: performance.now(),
            });
          };

          editor.on('paste', () => {
            recentSpecial = {kind: 'paste', at: performance.now()};
            window.setTimeout(() => {
              if (!cancelled) emitActivity('paste');
            }, 0);
          });

          editor.on('cut', () => {
            recentSpecial = {kind: 'cut', at: performance.now()};
            window.setTimeout(() => {
              if (!cancelled) emitActivity('cut');
            }, 0);
          });

          editor.on('Undo Redo', () => {
            recentSpecial = {kind: 'undo', at: performance.now()};
            emitActivity('undo');
          });

          editor.on('input', () => {
            scheduleEmit();
            updateMentionTrigger();
            const now = performance.now();
            if (recentSpecial && now - recentSpecial.at < 250) {
              const specialKind = recentSpecial.kind;
              recentSpecial = null;
              emitActivity(specialKind);
            } else {
              emitActivity('type');
            }
          });

          editor.on('change undo redo SetAttrib', scheduleEmit);
          editor.on('blur', flushEmit);
          editor.on('keydown', (e: KeyboardEvent) => {
            const activeMention = mentionMenuRef.current;
            const matches = mentionMatchesRef.current;
            if (activeMention && matches.length > 0) {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setMentionMenu((prev) =>
                  prev ? {...prev, activeIndex: (prev.activeIndex + 1) % matches.length} : null
                );
                return;
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setMentionMenu((prev) =>
                  prev
                    ? {...prev, activeIndex: (prev.activeIndex - 1 + matches.length) % matches.length}
                    : null
                );
                return;
              }
              if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault();
                const picked = matches[Math.min(activeMention.activeIndex, matches.length - 1)];
                if (picked) {
                  insertMentionTarget(picked, activeMention);
                }
                return;
              }
            }
            const mod = e.metaKey || e.ctrlKey;
            const key = e.key.toLowerCase();
            if (mod && e.shiftKey && (e.code === 'KeyF' || key === 'f')) {
              e.preventDefault();
              onShortcutRef.current?.('focus');
              return;
            }
            if (!mod && e.altKey && e.shiftKey && (e.code === 'KeyW' || key === 'w')) {
              e.preventDefault();
              onShortcutRef.current?.('wpm-toggle');
              return;
            }
            if (!mod && e.altKey && e.shiftKey && (e.code === 'KeyS' || key === 's')) {
              e.preventDefault();
              onShortcutRef.current?.('wpm-stop');
              return;
            }
            // Leave Ctrl/Cmd+K unhandled so TinyMCE's native Insert/Edit Link shortcut works.
            if (e.key === 'Escape') {
              clearHoverTimers();
              hoveredAnchorRef.current = null;
              setHoverPreview(null);
              setLinkPopover(null);
              setMentionMenu(null);
              onShortcutRef.current?.('escape');
            }
          });
        },
      })
      .catch((err) => {
        console.error('Failed to initialize TinyMCE:', err);
      });

    return () => {
      if (emitTimerRef.current !== null) {
        window.clearTimeout(emitTimerRef.current);
        emitTimerRef.current = null;
        if (editorRef.current) {
          const clean = sanitizeHtml(editorRef.current.getContent());
          onChangeRef.current(noteIdRef.current, clean);
        }
      }
      cancelled = true;
      if (editorRef.current) {
        editorRef.current.remove();
        editorRef.current = null;
      } else {
        tinymce.remove(`#${textarea.id}`);
      }
      host.innerHTML = '';
    };
  }, [theme, sizeMode]);

  // Keep TinyMCE container tightly synced to editor box size during window/sidebar resizing
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || sizeMode !== 'fit' || typeof ResizeObserver !== 'function') return;

    const ro = new ResizeObserver(() => {
      const container = editorRef.current?.getContainer();
      if (container) {
        container.style.height = '100%';
        container.style.width = '100%';
      }
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [sizeMode]);

  // Swap editor content cleanly when switching notes without tearing down TinyMCE
  useEffect(() => {
    if (noteIdRef.current === noteId) return;
    if (emitTimerRef.current !== null) {
      window.clearTimeout(emitTimerRef.current);
      emitTimerRef.current = null;
      if (editorRef.current) {
        const flushed = sanitizeHtml(editorRef.current.getContent());
        onChangeRef.current(noteIdRef.current, flushed);
      }
    }
    noteIdRef.current = noteId;
    savedRangeRef.current = null;
    savedLinkRangeRef.current = null;
    const editor = editorRef.current;
    if (!editor) return;
    const clean = sanitizeHtml(initialContent);
    if (editor.getContent() !== clean) {
      editor.setContent(clean);
      editor.undoManager.clear();
      editor.setDirty(false);
    }
  }, [noteId, initialContent]);

  const handleOpenPopover = () => {
    if (!linkPopover) return;
    const {type, id, subId} = linkPopover;
    setLinkPopover(null);
    if (onOpenLoreLinkRef.current) {
      onOpenLoreLinkRef.current({type, id, subId});
    } else if (type === 'note' && onOpenNoteLinkRef.current) {
      onOpenNoteLinkRef.current(id);
    }
  };

  const insertMentionTarget = (
    target: LoreLinkTarget,
    menu: {textNode: Text; startOffset: number; endOffset: number}
  ) => {
    const editor = editorRef.current;
    if (!editor) return;
    setMentionMenu(null);
    editor.focus();
    const doc = editor.getDoc();
    const sel = editor.selection;
    const href = target.subId
      ? `#lore:${target.type}:${target.id}:${target.subId}`
      : `#lore:${target.type}:${target.id}`;
    editor.undoManager.transact(() => {
      try {
        const rng = doc.createRange();
        const maxLen = menu.textNode.textContent?.length ?? 0;
        rng.setStart(menu.textNode, Math.min(menu.startOffset, maxLen));
        rng.setEnd(menu.textNode, Math.min(menu.endOffset, maxLen));
        rng.deleteContents();
        const anchor = doc.createElement('a');
        anchor.setAttribute('href', href);
        anchor.setAttribute('data-lore-type', target.type);
        anchor.setAttribute('data-lore-id', target.id);
        if (target.subId) {
          anchor.setAttribute('data-lore-sub-id', target.subId);
        }
        if (target.type === 'note') {
          anchor.setAttribute('data-note-link', target.id);
        }
        anchor.setAttribute('class', `lore-link lore-link-${target.type}`);
        anchor.setAttribute('title', `${LORE_TYPE_PREFIX[target.type]}: ${target.label}`);
        anchor.textContent = target.label || 'Untitled';
        rng.insertNode(anchor);
        const space = doc.createTextNode('\u00A0');
        anchor.parentNode?.insertBefore(space, anchor.nextSibling);
        const afterRng = doc.createRange();
        afterRng.setStartAfter(space);
        afterRng.collapse(true);
        sel.setRng(afterRng);
      } catch {
        // Fallback if text node was invalidated
        actionsRef?.current?.insertLoreLink(target);
      }
    });
    const clean = sanitizeHtml(editor.getContent());
    onChangeRef.current(noteIdRef.current, clean);
  };

  const handleUnlinkPopover = () => {
    const editor = editorRef.current;
    if (!editor || !linkPopover) return;
    const el = linkPopover.anchorEl;
    setLinkPopover(null);
    if (el && el.parentNode) {
      editor.undoManager.transact(() => {
        const parent = el.parentNode!;
        while (el.firstChild) {
          parent.insertBefore(el.firstChild, el);
        }
        parent.removeChild(el);
      });
      const clean = sanitizeHtml(editor.getContent());
      onChangeRef.current(noteIdRef.current, clean);
    }
  };

  return (
    <div
      ref={wrapRef}
      className={`authorhub-tinymce-wrap relative min-h-0 flex-1 bg-transparent ${
        sizeMode === 'fit'
          ? 'authorhub-tinymce-fit h-full overflow-hidden'
          : 'overflow-y-auto'
      }`}
    >
      <div
        ref={hostRef}
        className={sizeMode === 'fit' ? 'h-full w-full' : 'min-h-full w-full'}
      />

      {typeof document !== 'undefined' &&
        hoverPreview &&
        !linkPopover &&
        createPortal(
          (() => {
            const key = `${hoverPreview.type}:${hoverPreview.id}:${hoverPreview.subId ?? ''}`;
            const matched = loreTargetMapRef.current.get(key);
            const label = matched?.label || hoverPreview.fallbackLabel;
            const badgeTone = LORE_BADGE_STYLE[hoverPreview.type] ?? LORE_BADGE_STYLE.note;
            const animClass = hoverPos.ready
              ? hoverPos.placeAbove
                ? 'animate-lore-card-above'
                : 'animate-lore-card-below'
              : 'opacity-0 pointer-events-none';
            return (
              <div
                key={hoverPreview.key}
                ref={hoverCardRef}
                style={{
                  position: 'fixed',
                  left: `${hoverPos.left}px`,
                  top: `${hoverPos.top}px`,
                  maxWidth: 'calc(100vw - 24px)',
                }}
                onMouseEnter={() => {
                  if (hoverHideTimerRef.current !== null) {
                    window.clearTimeout(hoverHideTimerRef.current);
                    hoverHideTimerRef.current = null;
                  }
                }}
                onMouseLeave={() => {
                  hoverHideTimerRef.current = window.setTimeout(() => {
                    hoverHideTimerRef.current = null;
                    setHoverPreview(null);
                  }, 120);
                }}
                onMouseDown={(e) => e.preventDefault()}
                className={`z-[120] w-[290px] overflow-hidden rounded-2xl border border-white/75 bg-white/96 p-3 text-left shadow-2xl backdrop-blur-md dark:border-white/20 dark:bg-zinc-900/96 ${animClass}`}
              >
                <div className="flex items-start gap-2.5">
                  {matched?.previewImageUrl ? (
                    <img
                      src={matched.previewImageUrl}
                      alt=""
                      className="h-10 w-10 shrink-0 rounded-xl border border-zinc-900/10 object-cover dark:border-white/15"
                    />
                  ) : matched?.previewColor ? (
                    <span
                      aria-hidden="true"
                      className="mt-1 h-3 w-3 shrink-0 rounded-full ring-2 ring-white/80 dark:ring-zinc-900"
                      style={{backgroundColor: matched.previewColor}}
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide ${badgeTone}`}
                      >
                        {LORE_TYPE_LABEL[hoverPreview.type] ?? 'Link'}
                      </span>
                      {matched?.previewMeta && (
                        <span className="truncate text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                          {matched.previewMeta}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 truncate text-[13px] font-bold text-zinc-900 dark:text-zinc-50">
                      {label}
                    </div>
                    {matched?.previewSubtitle && (
                      <div className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {matched.previewSubtitle}
                      </div>
                    )}
                  </div>
                </div>

                {matched ? (
                  matched.previewSummary && (
                    <p className="mt-2 line-clamp-3 text-[11.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                      {matched.previewSummary}
                    </p>
                  )
                ) : (
                  <p className="mt-2 text-[11px] italic text-zinc-500 dark:text-zinc-400">
                    This linked item was not found in the current book.
                  </p>
                )}

                <div className="mt-2.5 flex items-center justify-between border-t border-zinc-900/10 pt-2 dark:border-white/10">
                  <span className="text-[10px] text-zinc-400">
                    Click or Ctrl/Cmd+Click to jump
                  </span>
                  {matched && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = {
                          type: hoverPreview.type,
                          id: hoverPreview.id,
                          subId: hoverPreview.subId,
                        };
                        clearHoverTimers();
                        hoveredAnchorRef.current = null;
                        setHoverPreview(null);
                        if (onOpenLoreLinkRef.current) {
                          onOpenLoreLinkRef.current(target);
                        } else if (target.type === 'note' && onOpenNoteLinkRef.current) {
                          onOpenNoteLinkRef.current(target.id);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#007AFF] px-2 py-0.5 text-[10.5px] font-semibold text-white hover:bg-[#0066D6]"
                    >
                      <ExternalLink className="h-2.5 w-2.5" />
                      Open
                    </button>
                  )}
                </div>
              </div>
            );
          })(),
          document.body
        )}

      {typeof document !== 'undefined' &&
        linkPopover &&
        createPortal(
          <div
            ref={popoverCardRef}
            style={{
              position: 'fixed',
              left: `${popoverPos.left}px`,
              top: `${popoverPos.top}px`,
              maxWidth: 'calc(100vw - 24px)',
            }}
            onMouseDown={(e) => e.preventDefault()}
            className={`z-[121] flex items-center gap-1 rounded-xl border border-white/70 bg-white/96 px-2 py-1 text-[11px] shadow-xl backdrop-blur-md dark:border-white/20 dark:bg-zinc-900/96 ${
              popoverPos.ready
                ? popoverPos.placeAbove
                  ? 'animate-lore-card-above'
                  : 'animate-lore-card-below'
                : 'opacity-0 pointer-events-none'
            }`}
          >
            <span className="max-w-[140px] truncate px-1 font-medium text-zinc-700 dark:text-zinc-200">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                {LORE_TYPE_LABEL[linkPopover.type] ?? 'Link'}
              </span>
              {linkPopover.label}
            </span>
            <button
              type="button"
              onClick={handleOpenPopover}
              className="inline-flex items-center gap-1 rounded-lg bg-[#007AFF] px-2 py-0.5 text-[11px] font-medium text-white hover:bg-[#0066D6]"
            >
              <ExternalLink className="h-3 w-3" />
              Open
            </button>
            <button
              type="button"
              onClick={handleUnlinkPopover}
              title="Remove link (keep text)"
              aria-label="Unlink text"
              className="inline-flex items-center justify-center rounded-lg p-1 text-zinc-500 hover:bg-red-500/10 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400"
            >
              <Unlink className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setLinkPopover(null)}
              aria-label="Dismiss link menu"
              className="inline-flex items-center justify-center rounded-lg p-1 text-zinc-400 hover:bg-zinc-900/10 dark:hover:bg-white/10"
            >
              <X className="h-3 w-3" />
            </button>
          </div>,
          document.body
        )}

      {typeof document !== 'undefined' &&
        mentionMenu &&
        createPortal(
          <div
            ref={mentionCardRef}
            style={{
              position: 'fixed',
              left: `${mentionPos.left}px`,
              top: `${mentionPos.top}px`,
              maxWidth: 'calc(100vw - 24px)',
            }}
            onMouseDown={(e) => e.preventDefault()}
            className={`z-[122] w-[280px] overflow-hidden rounded-2xl border border-white/75 bg-white/96 p-1.5 text-left shadow-2xl backdrop-blur-md dark:border-white/20 dark:bg-zinc-900/96 ${
              mentionPos.ready
                ? mentionPos.placeAbove
                  ? 'animate-lore-card-above'
                  : 'animate-lore-card-below'
                : 'opacity-0 pointer-events-none'
            }`}
          >
            <div className="flex items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
              <span>Link lore {mentionMenu.query ? `· "@${mentionMenu.query}"` : ''}</span>
              <span>↑↓ Enter</span>
            </div>
            {mentionMatches.length === 0 ? (
              <div className="px-2.5 py-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                No match for “@{mentionMenu.query}”
              </div>
            ) : (
              <div className="max-h-60 overflow-y-auto space-y-0.5">
                {mentionMatches.map((item, idx) => {
                  const active = idx === Math.min(mentionMenu.activeIndex, mentionMatches.length - 1);
                  const badgeTone = LORE_BADGE_STYLE[item.type] ?? LORE_BADGE_STYLE.note;
                  return (
                    <button
                      key={`${item.type}:${item.id}:${item.subId ?? ''}`}
                      type="button"
                      onMouseEnter={() =>
                        setMentionMenu((prev) => (prev ? {...prev, activeIndex: idx} : null))
                      }
                      onClick={() => insertMentionTarget(item, mentionMenu)}
                      className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition ${
                        active
                          ? 'bg-[#007AFF]/12 text-zinc-900 dark:bg-[#5AC8FA]/18 dark:text-white'
                          : 'text-zinc-700 hover:bg-zinc-900/[0.05] dark:text-zinc-200 dark:hover:bg-white/[0.07]'
                      }`}
                    >
                      {item.previewImageUrl ? (
                        <img
                          src={item.previewImageUrl}
                          alt=""
                          className="h-6 w-6 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{backgroundColor: item.previewColor || '#007AFF'}}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold">{item.label}</div>
                        {item.previewSubtitle && (
                          <div className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                            {item.previewSubtitle}
                          </div>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${badgeTone}`}
                      >
                        {LORE_TYPE_LABEL[item.type]}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
