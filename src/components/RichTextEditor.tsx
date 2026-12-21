import {useEffect, useRef} from 'react';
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

import type {EditorSizeMode, ThemeMode} from '../types.ts';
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
  'link anchor image media codesample | charmap emoticons insertdatetime nonbreaking',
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
  captureNoteLinkSelection: () => void;
  insertNoteLink: (targetNoteId: string, label: string) => void;
  getPlainText: () => string;
  setContent: (html: string) => void;
}

interface RichTextEditorProps {
  noteId: string;
  initialContent: string;
  theme: ThemeMode;
  sizeMode: EditorSizeMode;
  activeCommentId?: string | null;
  actionsRef?: React.MutableRefObject<RichTextEditorActions | null>;
  onSelectComment?: (commentId: string) => void;
  onOpenNoteLink?: (targetNoteId: string) => void;
  onTypingActivity?: (event: TypingActivityEvent) => void;
  onShortcut?: (action: 'focus' | 'quickSwitcher' | 'escape') => void;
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
  const onTypingActivityRef = useRef(onTypingActivity);
  const onShortcutRef = useRef(onShortcut);

  onChangeRef.current = onChange;
  onSaveNowRef.current = onSaveNow;
  onSelectCommentRef.current = onSelectComment;
  onOpenNoteLinkRef.current = onOpenNoteLink;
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
          return;
        }
        try {
          savedLinkRangeRef.current = editor.selection.getRng().cloneRange();
        } catch {
          savedLinkRangeRef.current = null;
        }
      },
      insertNoteLink: (targetNoteId: string, label: string) => {
        const editor = editorRef.current;
        if (!editor) return;
        editor.focus();
        const doc = editor.getDoc();
        const sel = editor.selection;
        const rng = savedLinkRangeRef.current ?? sel.getRng();
        savedLinkRangeRef.current = null;
        const selectedText = rng.toString().trim();
        const display = selectedText || label || 'Untitled Note';
        editor.undoManager.transact(() => {
          const anchor = doc.createElement('a');
          anchor.setAttribute('href', `#lore-note:${targetNoteId}`);
          anchor.setAttribute('data-note-link', targetNoteId);
          anchor.setAttribute('class', 'lore-note-link');
          anchor.setAttribute('title', `Open note: ${label}`);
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
      ? `mark[data-comment-id] { background-color: rgba(251, 191, 36, 0.24); color: inherit; border-bottom: 1.5px solid rgba(251, 191, 36, 0.72); border-radius: 3px; padding: 0 1px; cursor: pointer; } mark[data-comment-id][data-comment-active="true"] { background-color: rgba(251, 191, 36, 0.44); border-bottom-color: #fbbf24; } a.lore-note-link, a[data-note-link] { color: #7dd3fc !important; background-color: rgba(56, 189, 248, 0.14); border-bottom: 1px dashed rgba(125, 211, 252, 0.75); border-radius: 5px; padding: 1px 5px; text-decoration: none !important; cursor: pointer; font-weight: 500; } a.lore-note-link:hover, a[data-note-link]:hover { background-color: rgba(56, 189, 248, 0.26); }`
      : `mark[data-comment-id] { background-color: rgba(251, 191, 36, 0.28); color: inherit; border-bottom: 1.5px solid rgba(217, 119, 6, 0.72); border-radius: 3px; padding: 0 1px; cursor: pointer; } mark[data-comment-id][data-comment-active="true"] { background-color: rgba(251, 191, 36, 0.56); border-bottom-color: #d97706; } a.lore-note-link, a[data-note-link] { color: #0058b8 !important; background-color: rgba(0, 122, 255, 0.1); border-bottom: 1px dashed rgba(0, 113, 227, 0.65); border-radius: 5px; padding: 1px 5px; text-decoration: none !important; cursor: pointer; font-weight: 500; } a.lore-note-link:hover, a[data-note-link]:hover { background-color: rgba(0, 122, 255, 0.2); }`;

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
        quickbars_selection_toolbar: 'bold italic underline | quicklink h2 h3 blockquote',
        quickbars_insert_toolbar: 'quickimage quicktable accordion pagebreak',
        insertdatetime_formats: ['%Y-%m-%d', '%H:%M:%S', '%B %d, %Y', '%A, %B %d, %Y'],
        save_enablewhendirty: false,
        save_onsavecallback: (ed: TinyMCEEditor) => {
          const clean = sanitizeHtml(ed.getContent());
          onSaveNowRef.current(noteIdRef.current, clean);
        },
        setup: (editor) => {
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

          editor.on('click', (e: MouseEvent) => {
            const target = e.target as HTMLElement | null;
            const noteLink = target?.closest?.(
              'a[data-note-link], a[href^="#lore-note:"]'
            ) as HTMLAnchorElement | null;
            if (noteLink) {
              const targetId =
                noteLink.getAttribute('data-note-link') ||
                (noteLink.getAttribute('href')?.startsWith('#lore-note:')
                  ? noteLink.getAttribute('href')!.slice('#lore-note:'.length).trim()
                  : '');
              if (targetId && onOpenNoteLinkRef.current) {
                e.preventDefault();
                e.stopPropagation();
                onOpenNoteLinkRef.current(targetId);
                return;
              }
            }
            const mark = target?.closest?.('mark[data-comment-id]') as HTMLElement | null;
            const cid = mark?.getAttribute('data-comment-id');
            if (cid && onSelectCommentRef.current) {
              onSelectCommentRef.current(cid);
            }
          });

          const emit = () => {
            if (cancelled) return;
            const clean = sanitizeHtml(editor.getContent());
            onChangeRef.current(noteIdRef.current, clean);
          };

          let recentSpecial: {kind: 'paste' | 'cut' | 'undo'; at: number} | null = null;
          const emitActivity = (kind: TypingActivityEvent['kind']) => {
            if (cancelled || !onTypingActivityRef.current) return;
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
            emit();
            const now = performance.now();
            if (recentSpecial && now - recentSpecial.at < 250) {
              const specialKind = recentSpecial.kind;
              recentSpecial = null;
              emitActivity(specialKind);
            } else {
              emitActivity('type');
            }
          });

          editor.on('change undo redo SetAttrib', emit);
          editor.on('keyup', emit);
          editor.on('keydown', (e: KeyboardEvent) => {
            const mod = e.metaKey || e.ctrlKey;
            const key = e.key.toLowerCase();
            if (mod && e.shiftKey && (e.code === 'KeyF' || key === 'f')) {
              e.preventDefault();
              onShortcutRef.current?.('focus');
              return;
            }
            if (mod && !e.shiftKey && (e.code === 'KeyK' || key === 'k')) {
              e.preventDefault();
              onShortcutRef.current?.('quickSwitcher');
              return;
            }
            if (e.key === 'Escape') {
              onShortcutRef.current?.('escape');
            }
          });
        },
      })
      .catch((err) => {
        console.error('Failed to initialize TinyMCE:', err);
      });

    return () => {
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

  return (
    <div
      ref={wrapRef}
      className={`authorhub-tinymce-wrap min-h-0 flex-1 bg-transparent ${
        sizeMode === 'fit'
          ? 'authorhub-tinymce-fit h-full overflow-hidden'
          : 'overflow-y-auto'
      }`}
    >
      <div
        ref={hostRef}
        className={sizeMode === 'fit' ? 'h-full w-full' : 'min-h-full w-full'}
      />
    </div>
  );
}
