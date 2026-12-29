import type {Project} from '../types.ts';
import type {WorldDictionary} from './dictionaries.ts';
import type {FlatNoteRef} from './storage.ts';

export const BOOK_EXPORT_FORMAT = 'author-hub-book';
export const READER_SNAPSHOT_FORMAT = 'author-hub-reader';

export interface SingleBookExportEnvelope {
  format: typeof BOOK_EXPORT_FORMAT;
  version: 1;
  exportedAt: string;
  project: Project;
  dictionaries?: WorldDictionary[];
}

export interface SharedChapter {
  id: string;
  name: string;
  folderPath: string;
  content: string;
}

export interface ReaderSharePayload {
  format: typeof READER_SNAPSHOT_FORMAT;
  version: 1;
  title: string;
  subtitle?: string;
  noCopy: boolean;
  watermark?: string;
  createdAt: string;
  chapters: SharedChapter[];
}

function makeFreshId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'book'
  );
}

function triggerJsonDownload(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportSingleBookJson(
  project: Project,
  dictionaries?: WorldDictionary[]
): void {
  const envelope: SingleBookExportEnvelope = {
    format: BOOK_EXPORT_FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    project,
    ...(dictionaries && dictionaries.length > 0 ? {dictionaries} : {}),
  };
  const date = new Date().toISOString().slice(0, 10);
  triggerJsonDownload(envelope, `${slugify(project.title)}-${date}.authorbook.json`);
}

export interface ParsedSingleBookBundle {
  project: Project;
  dictionaries?: unknown[];
}

export function parseSingleBookBundle(
  rawText: string,
  existingTitles: string[] = []
): ParsedSingleBookBundle | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<SingleBookExportEnvelope>;
    if (parsed?.format !== BOOK_EXPORT_FORMAT || !parsed.project || typeof parsed.project !== 'object') {
      return null;
    }
    const src = parsed.project as Project;
    if (!src.title || !Array.isArray(src.nodes)) return null;

    const now = new Date().toISOString();
    const titleLowerSet = new Set(existingTitles.map((t) => t.trim().toLowerCase()));
    const title = titleLowerSet.has(src.title.trim().toLowerCase())
      ? `${src.title} (Imported)`
      : src.title;

    // Deep clone and give the imported book a brand new project ID so it never overwrites existing data
    const cloned = JSON.parse(JSON.stringify(src)) as Project;
    cloned.id = makeFreshId('book');
    cloned.title = title;
    cloned.linkedProjectIds = [];
    cloned.pinned = false;
    cloned.createdAt = now;
    cloned.updatedAt = now;
    return {
      project: cloned,
      dictionaries: Array.isArray(parsed.dictionaries) ? parsed.dictionaries : undefined,
    };
  } catch {
    return null;
  }
}

export function parseSingleBookJson(rawText: string, existingTitles: string[] = []): Project | null {
  return parseSingleBookBundle(rawText, existingTitles)?.project ?? null;
}

export function buildReaderSharePayload(opts: {
  title: string;
  subtitle?: string;
  notes: FlatNoteRef[];
  noCopy: boolean;
  watermark?: string;
}): ReaderSharePayload {
  return {
    format: READER_SNAPSHOT_FORMAT,
    version: 1,
    title: opts.title,
    subtitle: opts.subtitle?.trim() || undefined,
    noCopy: opts.noCopy,
    watermark: opts.watermark?.trim() || undefined,
    createdAt: new Date().toISOString(),
    chapters: opts.notes.map((ref) => ({
      id: ref.id,
      name: ref.name,
      folderPath: ref.folderPath,
      content: ref.node.content || '',
    })),
  };
}

export function payloadToFlatNoteRefs(payload: ReaderSharePayload): FlatNoteRef[] {
  const now = payload.createdAt || new Date().toISOString();
  return payload.chapters.map((ch) => ({
    id: ch.id,
    name: ch.name,
    folderPath: ch.folderPath,
    node: {
      id: ch.id,
      type: 'file',
      name: ch.name,
      content: ch.content,
      createdAt: now,
      updatedAt: now,
    },
  }));
}

export function exportReaderSnapshotJson(payload: ReaderSharePayload): void {
  const date = new Date().toISOString().slice(0, 10);
  triggerJsonDownload(payload, `${slugify(payload.title)}-reader-${date}.authorread.json`);
}

export function parseReaderSnapshotJson(rawText: string): ReaderSharePayload | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<ReaderSharePayload>;
    if (
      parsed?.format !== READER_SNAPSHOT_FORMAT ||
      typeof parsed.title !== 'string' ||
      !Array.isArray(parsed.chapters)
    ) {
      return null;
    }
    return {
      format: READER_SNAPSHOT_FORMAT,
      version: 1,
      title: parsed.title,
      subtitle: typeof parsed.subtitle === 'string' ? parsed.subtitle : undefined,
      noCopy: Boolean(parsed.noCopy),
      watermark: typeof parsed.watermark === 'string' ? parsed.watermark : undefined,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      chapters: parsed.chapters
        .filter((c): c is SharedChapter => Boolean(c && typeof c.name === 'string'))
        .map((c, idx) => ({
          id: typeof c.id === 'string' ? c.id : `ch_${idx}`,
          name: c.name,
          folderPath: typeof c.folderPath === 'string' ? c.folderPath : '',
          content: typeof c.content === 'string' ? c.content : '',
        })),
    };
  } catch {
    return null;
  }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const pad = b64u.length % 4 === 0 ? '' : '='.repeat(4 - (b64u.length % 4));
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function encodeReaderShareHash(payload: ReaderSharePayload): Promise<string> {
  const rawBytes = new TextEncoder().encode(JSON.stringify(payload));
  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      await writer.write(rawBytes);
      await writer.close();
      const compressedBuf = await new Response(cs.readable).arrayBuffer();
      return `#read=1.${bytesToBase64Url(new Uint8Array(compressedBuf))}`;
    } catch {
      // fall through to uncompressed base64url
    }
  }
  return `#read=0.${bytesToBase64Url(rawBytes)}`;
}

export async function decodeReaderShareHash(hash: string): Promise<ReaderSharePayload | null> {
  if (!hash || !hash.startsWith('#read=')) return null;
  const body = hash.slice('#read='.length);
  const dotIdx = body.indexOf('.');
  if (dotIdx !== 1) return null;
  const mode = body[0];
  const encoded = body.slice(2);
  if (!encoded) return null;

  try {
    const bytes = base64UrlToBytes(encoded);
    let jsonText = '';
    if (mode === '1' && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      await writer.write(new Uint8Array(bytes));
      await writer.close();
      const decompressedBuf = await new Response(ds.readable).arrayBuffer();
      jsonText = new TextDecoder().decode(decompressedBuf);
    } else if (mode === '0') {
      jsonText = new TextDecoder().decode(bytes);
    } else {
      return null;
    }
    return parseReaderSnapshotJson(jsonText);
  } catch {
    return null;
  }
}

export function buildShareUrl(hash: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}${hash}`;
}
