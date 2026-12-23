import {useMemo, useState} from 'react';
import {jsPDF} from 'jspdf';
import JSZip from 'jszip';
import {BookOpen, Check, Download, FileDown, FileText, Printer, X} from 'lucide-react';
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

function downloadBlob(content: Blob | string, filename: string, mime?: string) {
  const blob = content instanceof Blob ? content : new Blob([content], {type: mime ?? 'application/octet-stream'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const XHTML_VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const XHTML_DROP_TAGS = new Set(['script', 'style', 'iframe', 'object', 'form', 'svg']);
const XHTML_ALLOWED_ATTRS = new Set(['href', 'title', 'alt', 'src', 'class']);

function htmlToXhtmlBody(html: string): string {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  const serialize = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeXml(node.textContent ?? '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (XHTML_DROP_TAGS.has(tag)) return '';
    if (tag === 'span' && el.hasAttribute('data-note-ref')) {
      return Array.from(el.childNodes).map(serialize).join('');
    }
    const attrs: string[] = [];
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (!XHTML_ALLOWED_ATTRS.has(name)) continue;
      if ((name === 'href' || name === 'src') && /^\s*javascript:/i.test(attr.value)) continue;
      attrs.push(`${name}="${escapeXml(attr.value)}"`);
    }
    const attrStr = attrs.length > 0 ? ' ' + attrs.join(' ') : '';
    if (XHTML_VOID_TAGS.has(tag)) {
      return `<${tag}${attrStr} />`;
    }
    const children = Array.from(el.childNodes).map(serialize).join('');
    // Remap obsolete/non-standard tags cleanly for EPUB readers
    const outTag = tag === 'b' ? 'strong' : tag === 'i' ? 'em' : tag === 'font' || tag === 'center' ? 'span' : tag;
    return `<${outTag}${attrStr}>${children}</${outTag}>`;
  };
  const body = Array.from(doc.body.childNodes).map(serialize).join('').trim();
  return body || '<p></p>';
}

interface PdfBlock {
  kind: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'quote' | 'hr';
  text: string;
}

function normalizePdfText(raw: string): string {
  return raw
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2014/g, '—')
    .replace(/\u2013/g, '–')
    .replace(/\u2026/g, '...')
    .replace(/\s+/g, ' ')
    .trim();
}

function htmlToPdfBlocks(html: string): PdfBlock[] {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  const blocks: PdfBlock[] = [];

  const pushText = (kind: PdfBlock['kind'], raw: string) => {
    const text = normalizePdfText(raw);
    if (text || kind === 'hr') blocks.push({kind, text});
  };

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = normalizePdfText(node.textContent ?? '');
      if (t) blocks.push({kind: 'p', text: t});
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'script' || tag === 'style') return;
    if (tag === 'hr') {
      blocks.push({kind: 'hr', text: ''});
      return;
    }
    if (tag === 'h1') {
      pushText('h1', el.textContent ?? '');
      return;
    }
    if (tag === 'h2') {
      pushText('h2', el.textContent ?? '');
      return;
    }
    if (tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
      pushText('h3', el.textContent ?? '');
      return;
    }
    if (tag === 'blockquote') {
      const subParas = el.querySelectorAll('p');
      if (subParas.length > 0) {
        subParas.forEach((p) => pushText('quote', p.textContent ?? ''));
      } else {
        pushText('quote', el.textContent ?? '');
      }
      return;
    }
    if (tag === 'li') {
      pushText('li', el.textContent ?? '');
      return;
    }
    if (tag === 'p') {
      const innerParts = el.innerHTML.split(/<br\s*\/?>/i);
      if (innerParts.length > 1) {
        for (const part of innerParts) {
          const tmp = doc.createElement('div');
          tmp.innerHTML = part;
          pushText('p', tmp.textContent ?? '');
        }
      } else {
        pushText('p', el.textContent ?? '');
      }
      return;
    }
    if (tag === 'ul' || tag === 'ol' || tag === 'div' || tag === 'section' || tag === 'article' || tag === 'main') {
      Array.from(el.childNodes).forEach(walk);
      return;
    }
    pushText('p', el.textContent ?? '');
  };

  Array.from(doc.body.childNodes).forEach(walk);
  return blocks;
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
  const [epubBusy, setEpubBusy] = useState(false);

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

  const handleDownloadEpub = async () => {
    if (selectedNotes.length === 0) {
      onNotice('Select at least one chapter to compile.', 'error');
      return;
    }
    setEpubBusy(true);
    try {
      const zip = new JSZip();
      // EPUB spec requires mimetype to be the first file and stored uncompressed
      zip.file('mimetype', 'application/epub+zip', {compression: 'STORE'});
      zip.file(
        'META-INF/container.xml',
        `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
      );

      const safeTitle = escapeXml(projectTitle.trim() || 'Untitled Manuscript');
      const safeSubtitle = projectSubtitle?.trim() ? escapeXml(projectSubtitle.trim()) : '';
      const bookId = `urn:uuid:${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `book-${Date.now()}`}`;
      const modified = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

      const css = `body {
  font-family: Georgia, "Palatino Linotype", "Book Antiqua", serif;
  line-height: 1.65;
  margin: 1.2em;
  color: #1c1917;
}
.title-page {
  text-align: center;
  margin-top: 28%;
}
.title-page h1 {
  font-size: 2em;
  margin: 0 0 0.4em;
  letter-spacing: -0.01em;
}
.title-page p.subtitle {
  font-style: italic;
  color: #57534e;
  font-size: 1.1em;
  margin: 0 0 1.4em;
}
.title-page p.meta {
  font-size: 0.85em;
  color: #78716c;
}
h1.chapter-title {
  font-size: 1.55em;
  margin: 1em 0 0.9em;
  padding-bottom: 0.35em;
  border-bottom: 1px solid #d6d3d1;
  page-break-after: avoid;
}
p {
  margin: 0 0 0.9em;
  text-align: left;
}
blockquote {
  margin: 1.1em 1.5em;
  padding-left: 0.9em;
  border-left: 2px solid #a8a29e;
  font-style: italic;
  color: #44403c;
}
hr {
  border: 0;
  border-top: 1px solid #d6d3d1;
  margin: 1.6em 25%;
}
nav ol {
  list-style: none;
  padding-left: 0;
}
nav li {
  margin: 0.45em 0;
}`;
      zip.file('OEBPS/styles.css', css);

      const manifestItems: string[] = [
        '<item id="styles" href="styles.css" media-type="text/css"/>',
        '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
        '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>',
      ];
      const spineItems: string[] = [];
      const navEntries: Array<{id: string; href: string; label: string}> = [];

      if (includeTitlePage) {
        const titleXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en" lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body>
  <div class="title-page">
    <h1>${safeTitle}</h1>
    ${safeSubtitle ? `<p class="subtitle">${safeSubtitle}</p>` : ''}
    <p class="meta">${selectedNotes.length} ${selectedNotes.length === 1 ? 'chapter' : 'chapters'} · ${totalWords.toLocaleString()} words</p>
  </div>
</body>
</html>`;
        zip.file('OEBPS/title.xhtml', titleXhtml);
        manifestItems.push('<item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>');
        spineItems.push('<itemref idref="title"/>');
        navEntries.push({id: 'title', href: 'title.xhtml', label: 'Title Page'});
      }

      selectedNotes.forEach((item, idx) => {
        const num = String(idx + 1).padStart(3, '0');
        const id = `chap-${num}`;
        const href = `chapter-${num}.xhtml`;
        const chapterTitle = escapeXml(item.node.name.trim() || `Chapter ${idx + 1}`);
        const xhtmlBody = htmlToXhtmlBody(item.node.content || '');
        const chapterXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en" lang="en">
<head>
  <meta charset="utf-8" />
  <title>${chapterTitle}</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body>
  <section>
    ${includeHeadings ? `<h1 class="chapter-title">${chapterTitle}</h1>` : ''}
    ${xhtmlBody}
  </section>
</body>
</html>`;
        zip.file(`OEBPS/${href}`, chapterXhtml);
        manifestItems.push(`<item id="${id}" href="${href}" media-type="application/xhtml+xml"/>`);
        spineItems.push(`<itemref idref="${id}"/>`);
        navEntries.push({id, href, label: chapterTitle});
      });

      const navXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head>
  <meta charset="utf-8" />
  <title>Table of Contents</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Table of Contents</h1>
    <ol>
      ${navEntries.map((entry) => `<li><a href="${entry.href}">${entry.label}</a></li>`).join('\n      ')}
    </ol>
  </nav>
</body>
</html>`;
      zip.file('OEBPS/nav.xhtml', navXhtml);

      const ncx = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${bookId}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${safeTitle}</text></docTitle>
  <navMap>
    ${navEntries
      .map(
        (entry, i) => `<navPoint id="navPoint-${i + 1}" playOrder="${i + 1}">
      <navLabel><text>${entry.label}</text></navLabel>
      <content src="${entry.href}"/>
    </navPoint>`
      )
      .join('\n    ')}
  </navMap>
</ncx>`;
      zip.file('OEBPS/toc.ncx', ncx);

      const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="en">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="book-id">${bookId}</dc:identifier>
    <dc:title>${safeTitle}</dc:title>
    ${safeSubtitle ? `<dc:description>${safeSubtitle}</dc:description>` : ''}
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${spineItems.join('\n    ')}
  </spine>
</package>`;
      zip.file('OEBPS/content.opf', opf);

      const blob = await zip.generateAsync({
        type: 'blob',
        mimeType: 'application/epub+zip',
        compression: 'DEFLATE',
      });
      downloadBlob(blob, `${slug}.epub`);
      onNotice(`Exported ${slug}.epub (${selectedNotes.length} chapters, ${totalWords.toLocaleString()} words).`);
    } catch {
      onNotice('Could not generate EPUB. Try HTML, PDF, or Markdown instead.', 'error');
    } finally {
      setEpubBusy(false);
    }
  };

  const handleDownloadPdf = () => {
    if (selectedNotes.length === 0) {
      onNotice('Select at least one chapter to compile.', 'error');
      return;
    }
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'pt',
        format: 'letter',
        compress: true,
      });

      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const marginX = 64;
      const marginTop = 64;
      const marginBottom = 60;
      const maxW = pageW - marginX * 2;
      let y = marginTop;

      const ensureSpace = (needed: number) => {
        if (y + needed > pageH - marginBottom) {
          doc.addPage();
          y = marginTop;
        }
      };

      // Optional Title Page
      if (includeTitlePage) {
        doc.setTextColor(24, 24, 27);
        doc.setFont('times', 'bold');
        doc.setFontSize(28);
        const titleLines = doc.splitTextToSize(normalizePdfText(projectTitle) || 'Untitled Manuscript', maxW);
        let titleY = pageH * 0.38;
        doc.text(titleLines, pageW / 2, titleY, {align: 'center'});
        titleY += titleLines.length * 34 + 10;

        if (projectSubtitle?.trim()) {
          doc.setFont('times', 'italic');
          doc.setFontSize(14);
          doc.setTextColor(82, 82, 91);
          const subLines = doc.splitTextToSize(normalizePdfText(projectSubtitle), maxW - 48);
          doc.text(subLines, pageW / 2, titleY, {align: 'center'});
          titleY += subLines.length * 20 + 18;
        }

        doc.setDrawColor(190, 190, 198);
        doc.setLineWidth(0.75);
        doc.line(pageW / 2 - 44, titleY, pageW / 2 + 44, titleY);

        doc.setFont('times', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(113, 113, 122);
        doc.text(
          `${selectedNotes.length} ${selectedNotes.length === 1 ? 'chapter' : 'chapters'} · ${totalWords.toLocaleString()} words`,
          pageW / 2,
          titleY + 20,
          {align: 'center'}
        );

        doc.addPage();
        y = marginTop;
      }

      // Chapters
      selectedNotes.forEach((item, idx) => {
        if (idx > 0) {
          if (pageBreakBetween) {
            doc.addPage();
            y = marginTop;
          } else {
            y += 28;
            ensureSpace(56);
          }
        }

        if (includeHeadings) {
          doc.setTextColor(24, 24, 27);
          doc.setFont('times', 'bold');
          doc.setFontSize(18);
          const headLines = doc.splitTextToSize(normalizePdfText(item.node.name) || 'Untitled', maxW);
          ensureSpace(headLines.length * 24 + 28);
          doc.text(headLines, marginX, y);
          y += headLines.length * 24 + 4;
          doc.setDrawColor(212, 212, 216);
          doc.setLineWidth(0.6);
          doc.line(marginX, y, marginX + 48, y);
          y += 18;
        }

        const blocks = htmlToPdfBlocks(item.node.content);
        for (const block of blocks) {
          if (block.kind === 'hr') {
            ensureSpace(24);
            doc.setDrawColor(200, 200, 208);
            doc.setLineWidth(0.6);
            doc.line(pageW / 2 - 36, y + 6, pageW / 2 + 36, y + 6);
            y += 20;
            continue;
          }

          if (block.kind === 'h1' || block.kind === 'h2' || block.kind === 'h3') {
            const size = block.kind === 'h1' ? 16 : block.kind === 'h2' ? 14 : 12.5;
            const lh = size * 1.35;
            y += 8;
            doc.setFont('times', 'bold');
            doc.setFontSize(size);
            doc.setTextColor(24, 24, 27);
            const lines = doc.splitTextToSize(block.text, maxW);
            ensureSpace(lines.length * lh + 12);
            doc.text(lines, marginX, y);
            y += lines.length * lh + 6;
            continue;
          }

          if (block.kind === 'quote') {
            const size = 11;
            const lh = 16.5;
            doc.setFont('times', 'italic');
            doc.setFontSize(size);
            doc.setTextColor(63, 63, 70);
            const lines = doc.splitTextToSize(block.text, maxW - 36);
            for (const line of lines) {
              ensureSpace(lh);
              doc.setDrawColor(161, 161, 170);
              doc.setLineWidth(1.5);
              doc.line(marginX + 10, y - 9, marginX + 10, y + 4);
              doc.text(line, marginX + 24, y);
              y += lh;
            }
            y += 8;
            continue;
          }

          if (block.kind === 'li') {
            const size = 11.5;
            const lh = 17.5;
            doc.setFont('times', 'normal');
            doc.setFontSize(size);
            doc.setTextColor(28, 28, 32);
            const lines = doc.splitTextToSize(block.text, maxW - 22);
            lines.forEach((line: string, liIdx: number) => {
              ensureSpace(lh);
              if (liIdx === 0) doc.text('•', marginX + 6, y);
              doc.text(line, marginX + 20, y);
              y += lh;
            });
            y += 4;
            continue;
          }

          // Paragraph
          const size = 11.5;
          const lh = 18;
          doc.setFont('times', 'normal');
          doc.setFontSize(size);
          doc.setTextColor(28, 28, 32);
          const lines = doc.splitTextToSize(block.text, maxW);
          for (const line of lines) {
            ensureSpace(lh);
            doc.text(line, marginX, y);
            y += lh;
          }
          y += 8;
        }
      });

      // Subtle footer page numbers (skip title page if present)
      const totalPages = doc.getNumberOfPages();
      const firstNumberedPage = includeTitlePage ? 2 : 1;
      for (let p = firstNumberedPage; p <= totalPages; p++) {
        doc.setPage(p);
        doc.setFont('times', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(128, 128, 136);
        const label = String(p - firstNumberedPage + 1);
        doc.text(label, pageW / 2, pageH - 32, {align: 'center'});
      }

      doc.save(`${slug}.pdf`);
      onNotice(`Downloaded ${slug}.pdf (${totalWords.toLocaleString()} words).`);
    } catch {
      onNotice('Could not generate PDF. Try downloading HTML or Markdown.', 'error');
    }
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
        onNotice('Printing is blocked in this view. Use Download PDF instead.', 'error');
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
        className="animate-glass-modal flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-md dark:border-white/18 dark:bg-zinc-900/95"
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

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-900/10 px-5 py-3 dark:border-white/10">
          <button
            type="button"
            onClick={handlePrintPdf}
            className="glass-btn px-3 py-1.5 text-xs font-medium"
            title="Open system print dialog"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <div className="flex flex-wrap items-center gap-2">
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
              onClick={handleDownloadEpub}
              disabled={epubBusy}
              className="glass-btn px-3.5 py-1.5 text-xs font-medium disabled:opacity-60"
            >
              <BookOpen className="h-3.5 w-3.5" />
              {epubBusy ? 'Building EPUB…' : 'EPUB (.epub)'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
            >
              <FileDown className="h-3.5 w-3.5" />
              Download PDF (.pdf)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
