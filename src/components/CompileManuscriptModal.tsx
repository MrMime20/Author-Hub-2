import {useMemo, useState} from 'react';
import {Check, Download, FileText, Printer, X} from 'lucide-react';
import type {CodexNode, FileNode} from '../types.ts';
import {countWordStats, stripHtml} from '../utils/storage.ts';

interface CompileManuscriptModalProps {
  open: boolean;
  projectTitle: string;
  projectSubtitle?: string;
  nodes: CodexNode[];
  onClose: () => void;
  onNotice: (text: string, tone?: 'info' | 'error') => void;
}

interface FlatCompileNote {
  node: FileNode;
  folderPath: string;
  words: number;
}

function flattenNotes(nodes: CodexNode[], path: string[] = []): FlatCompileNote[] {
  const out: FlatCompileNote[] = [];
  for (const n of nodes) {
    if (n.type === 'file') {
      out.push({
        node: n,
        folderPath: path.join(' / '),
        words: countWordStats(n.content).words,
      });
    } else {
      out.push(...flattenNotes(n.children, [...path, n.name]));
    }
  }
  return out;
}

function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const renderNode = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inner = Array.from(el.childNodes).map(renderNode).join('');
    if (tag === 'h1') return `\n# ${inner.trim()}\n\n`;
    if (tag === 'h2') return `\n## ${inner.trim()}\n\n`;
    if (tag === 'h3') return `\n### ${inner.trim()}\n\n`;
    if (tag === 'h4' || tag === 'h5' || tag === 'h6') return `\n#### ${inner.trim()}\n\n`;
    if (tag === 'p') return inner.trim() ? `${inner.trim()}\n\n` : '\n';
    if (tag === 'br') return '\n';
    if (tag === 'strong' || tag === 'b') return `**${inner}**`;
    if (tag === 'em' || tag === 'i') return `*${inner}*`;
    if (tag === 'blockquote') {
      return (
        inner
          .trim()
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n') + '\n\n'
      );
    }
    if (tag === 'li') return `- ${inner.trim()}\n`;
    if (tag === 'ul' || tag === 'ol') return `${inner}\n`;
    if (tag === 'hr') return `\n---\n\n`;
    return inner;
  };
  return Array.from(doc.body.childNodes)
    .map(renderNode)
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], {type: mime});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function CompileManuscriptModal({
  open,
  projectTitle,
  projectSubtitle,
  nodes,
  onClose,
  onNotice,
}: CompileManuscriptModalProps) {
  const flatNotes = useMemo(() => flattenNotes(nodes), [nodes]);
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => new Set());
  const [includeTitlePage, setIncludeTitlePage] = useState(true);
  const [includeHeadings, setIncludeHeadings] = useState(true);
  const [pageBreakBetween, setPageBreakBetween] = useState(true);

  const selectedNotes = useMemo(
    () => flatNotes.filter((n) => !excludedIds.has(n.node.id)),
    [flatNotes, excludedIds]
  );

  const totalWords = useMemo(
    () => selectedNotes.reduce((sum, item) => sum + item.words, 0),
    [selectedNotes]
  );

  if (!open) return null;

  const toggleNote = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const slug = projectTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'manuscript';

  const buildMarkdown = () => {
    const parts: string[] = [];
    if (includeTitlePage) {
      parts.push(`# ${projectTitle}`);
      if (projectSubtitle?.trim()) parts.push(`*${projectSubtitle.trim()}*`);
      parts.push('---');
    }
    for (const item of selectedNotes) {
      const body = htmlToMarkdown(item.node.content);
      if (includeHeadings) {
        parts.push(`## ${item.node.name}\n\n${body}`);
      } else {
        parts.push(body);
      }
    }
    return parts.filter(Boolean).join('\n\n').trim() + '\n';
  };

  const buildPrintableHtml = () => {
    const esc = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const sections = selectedNotes
      .map(
        (item, idx) => `
        <section class="${pageBreakBetween && idx > 0 ? 'chapter-break' : 'chapter'}">
          ${includeHeadings ? `<h2>${esc(item.node.name)}</h2>` : ''}
          <div>${item.node.content}</div>
        </section>`
      )
      .join('\n');

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(projectTitle)}</title>
<style>
  body { font-family: Georgia, "Times New Roman", serif; max-width: 700px; margin: 0 auto; padding: 48px 32px; color: #18181b; line-height: 1.72; font-size: 16px; }
  .title-page { text-align: center; padding: 120px 0 80px; page-break-after: always; }
  .title-page h1 { font-size: 38px; margin: 0 0 12px; letter-spacing: -0.02em; }
  .title-page p { font-style: italic; color: #52525b; font-size: 18px; margin: 0; }
  h2 { font-size: 24px; margin: 0 0 18px; page-break-after: avoid; }
  .chapter { margin-top: 40px; }
  .chapter-break { page-break-before: always; margin-top: 24px; }
  p { margin: 0 0 1em; }
  @media print { body { padding: 0; max-width: none; } }
</style>
</head>
<body>
  ${
    includeTitlePage
      ? `<div class="title-page"><h1>${esc(projectTitle)}</h1>${
          projectSubtitle?.trim() ? `<p>${esc(projectSubtitle.trim())}</p>` : ''
        }</div>`
      : ''
  }
  ${sections}
</body>
</html>`;
  };

  const handleDownloadMd = () => {
    if (selectedNotes.length === 0) {
      onNotice('Select at least one chapter to compile.', 'error');
      return;
    }
    downloadBlob(buildMarkdown(), `${slug}.md`, 'text/markdown;charset=utf-8');
    onNotice(`Exported ${slug}.md (${totalWords.toLocaleString()} words).`);
  };

  const handleDownloadHtml = () => {
    if (selectedNotes.length === 0) {
      onNotice('Select at least one chapter to compile.', 'error');
      return;
    }
    downloadBlob(buildPrintableHtml(), `${slug}.html`, 'text/html;charset=utf-8');
    onNotice(`Exported ${slug}.html (${totalWords.toLocaleString()} words).`);
  };

  const handlePrintPdf = () => {
    if (selectedNotes.length === 0) {
      onNotice('Select at least one chapter to compile.', 'error');
      return;
    }
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      onNotice('Could not open print preview here.', 'error');
      return;
    }
    doc.open();
    doc.write(buildPrintableHtml());
    doc.close();
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        onNotice('Printing is blocked in this view. Download HTML instead.', 'error');
      } finally {
        window.setTimeout(() => iframe.remove(), 1200);
      }
    }, 200);
  };

  const previewText = selectedNotes
    .slice(0, 3)
    .map((item) => {
      const snippet = stripHtml(item.node.content).replace(/\s+/g, ' ').trim().slice(0, 180);
      return `${includeHeadings ? `${item.node.name}\n` : ''}${snippet}${snippet.length >= 180 ? '…' : ''}`;
    })
    .join('\n\n');

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compile-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-white/18 dark:bg-zinc-900/95"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-900/10 px-5 py-3.5 dark:border-white/10">
          <div>
            <h3
              id="compile-modal-title"
              className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              Compile Manuscript
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {selectedNotes.length} of {flatNotes.length} notes ·{' '}
              {totalWords.toLocaleString()} words
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close compile dialog"
            className="glass-icon-btn h-7 w-7"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2">
          {/* Chapter Selection */}
          <div className="flex min-h-0 flex-col">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Include Chapters
              </span>
              <div className="flex gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setExcludedIds(new Set())}
                  className="text-[#0058B8] hover:underline dark:text-[#5AC8FA]"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setExcludedIds(new Set(flatNotes.map((n) => n.node.id)))}
                  className="text-zinc-500 hover:underline dark:text-zinc-400"
                >
                  None
                </button>
              </div>
            </div>
            <div className="max-h-72 space-y-1 overflow-y-auto rounded-2xl border border-zinc-900/8 bg-zinc-900/[0.03] p-2 dark:border-white/10 dark:bg-white/[0.04]">
              {flatNotes.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">No notes yet.</p>
              ) : (
                flatNotes.map((item) => {
                  const checked = !excludedIds.has(item.node.id);
                  return (
                    <button
                      key={item.node.id}
                      type="button"
                      onClick={() => toggleNote(item.node.id)}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left transition hover:bg-zinc-900/[0.05] dark:hover:bg-white/[0.08]"
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                          checked
                            ? 'border-[#007AFF] bg-[#007AFF] text-white'
                            : 'border-zinc-400/60 bg-transparent'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                          {item.node.name}
                        </div>
                        {item.folderPath && (
                          <div className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                            {item.folderPath}
                          </div>
                        )}
                      </div>
                      <span className="shrink-0 text-[10.5px] tabular-nums text-zinc-500">
                        {item.words.toLocaleString()}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Options & Preview */}
          <div className="space-y-4">
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Format Options
              </span>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={includeTitlePage}
                  onChange={(e) => setIncludeTitlePage(e.target.checked)}
                  className="accent-[#007AFF]"
                />
                Include title page
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={includeHeadings}
                  onChange={(e) => setIncludeHeadings(e.target.checked)}
                  className="accent-[#007AFF]"
                />
                Add chapter headings from note titles
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={pageBreakBetween}
                  onChange={(e) => setPageBreakBetween(e.target.checked)}
                  className="accent-[#007AFF]"
                />
                Page break between chapters (print/PDF)
              </label>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Preview
              </span>
              <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-zinc-900/8 bg-white/70 p-3 font-serif text-[11.5px] leading-relaxed text-zinc-700 dark:border-white/10 dark:bg-black/25 dark:text-zinc-300">
                {previewText || 'Select chapters to preview your compiled manuscript.'}
              </pre>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-zinc-900/10 px-5 py-3 dark:border-white/10">
          <button
            type="button"
            onClick={handleDownloadMd}
            className="glass-btn px-3.5 py-1.5 text-xs font-medium"
          >
            <FileText className="h-3.5 w-3.5" />
            Markdown (.md)
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="glass-btn px-3.5 py-1.5 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" />
            HTML (.html)
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>
    </div>
  );
}
