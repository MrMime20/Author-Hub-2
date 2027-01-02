import type {
  CalendarDateRef,
  CalendarEra,
  CalendarHoliday,
  CalendarMonth,
  CalendarSeason,
  ChapterStatus,
  CodexNode,
  CodexState,
  Corkboard,
  CorkboardCard,
  CorkboardGroup,
  CorkboardLink,
  MapPinIcon,
  MapRegion,
  Project,
  ProjectStatus,
  StickyNoteColor,
  WorldCalendar,
} from '../types.ts';
import {normalizeImageFrame} from './imageFrame.ts';

const ALLOWED_TAGS = new Set([
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'P',
  'BR',
  'DIV',
  'SPAN',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'S',
  'STRIKE',
  'DEL',
  'INS',
  'SUB',
  'SUP',
  'MARK',
  'SMALL',
  'UL',
  'OL',
  'LI',
  'DL',
  'DT',
  'DD',
  'BLOCKQUOTE',
  'CODE',
  'PRE',
  'A',
  'HR',
  'IMG',
  'FIGURE',
  'FIGCAPTION',
  'VIDEO',
  'AUDIO',
  'SOURCE',
  'IFRAME',
  'TABLE',
  'THEAD',
  'TBODY',
  'TFOOT',
  'TR',
  'TH',
  'TD',
  'CAPTION',
  'COLGROUP',
  'COL',
  'DETAILS',
  'SUMMARY',
  'ADDRESS',
  'TIME',
  'ABBR',
  'CITE',
  'Q',
]);

const DROPPED_SUBTREE_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'OBJECT',
  'EMBED',
  'FORM',
  'INPUT',
  'BUTTON',
  'TEXTAREA',
  'SELECT',
  'BASE',
  'META',
  'LINK',
]);

const ALLOWED_GLOBAL_ATTRS = new Set([
  'class',
  'id',
  'name',
  'title',
  'dir',
  'lang',
  'role',
  'align',
  'tabindex',
]);

const TAG_ALLOWED_ATTRS: Record<string, Set<string>> = {
  A: new Set(['href', 'target', 'rel', 'download']),
  IMG: new Set(['src', 'alt', 'width', 'height', 'loading', 'decoding']),
  VIDEO: new Set(['src', 'poster', 'width', 'height', 'controls', 'autoplay', 'loop', 'muted', 'playsinline']),
  AUDIO: new Set(['src', 'controls', 'autoplay', 'loop', 'muted']),
  SOURCE: new Set(['src', 'type', 'media']),
  IFRAME: new Set(['src', 'width', 'height', 'title', 'allow', 'allowfullscreen', 'loading', 'frameborder']),
  TABLE: new Set(['border', 'cellpadding', 'cellspacing', 'width', 'height']),
  TH: new Set(['colspan', 'rowspan', 'scope', 'width', 'height', 'headers']),
  TD: new Set(['colspan', 'rowspan', 'width', 'height', 'headers']),
  COL: new Set(['span', 'width']),
  COLGROUP: new Set(['span', 'width']),
  OL: new Set(['start', 'reversed', 'type']),
  DETAILS: new Set(['open']),
  PRE: new Set(['data-language']),
  TIME: new Set(['datetime']),
};

const ALLOWED_LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const ALLOWED_MEDIA_PROTOCOLS = new Set(['http:', 'https:', 'data:']);
const ALLOWED_STATUSES = new Set<ProjectStatus>(['Outlining', 'Drafting', 'Revising', 'Complete']);
const ALLOWED_CHAPTER_STATUSES = new Set<ChapterStatus>(['Outline', 'Draft', 'Revised', 'Final']);

function isSafeUrl(raw: string, allowRelative: boolean, allowedProtocols: Set<string>): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (allowRelative && (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./'))) {
    return true;
  }
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === 'data:') {
      return /^data:(image|audio|video)\//i.test(trimmed);
    }
    return allowedProtocols.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function sanitizeCoverUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return trimmed;
  } catch {
    return undefined;
  }
  return undefined;
}

function sanitizeColor(raw: unknown): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim();
  }
  return '#3b6ea5';
}

function sanitizeStyle(rawStyle: string): string {
  const cleaned: string[] = [];
  for (const declaration of rawStyle.split(';')) {
    const colonIdx = declaration.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = declaration.slice(0, colonIdx).trim().toLowerCase();
    const val = declaration.slice(colonIdx + 1).trim();
    if (!prop || !val) continue;
    if (!/^[a-z-]+$/.test(prop)) continue;
    if (/expression|javascript:|vbscript:|@import|behavior\s*:/i.test(val)) continue;
    if (/url\s*\(/i.test(val)) continue;
    cleaned.push(`${prop}: ${val}`);
  }
  return cleaned.join('; ');
}

function sanitizeNode(node: Node, doc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return doc.createTextNode(node.textContent ?? '');
  }
  if (node.nodeType === Node.COMMENT_NODE) {
    const text = node.textContent ?? '';
    if (text.trim() === 'pagebreak') {
      return doc.createComment(' pagebreak ');
    }
    return null;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toUpperCase();

  if (DROPPED_SUBTREE_TAGS.has(tag)) {
    return null;
  }

  if (!ALLOWED_TAGS.has(tag)) {
    const frag = doc.createDocumentFragment();
    for (const child of Array.from(el.childNodes)) {
      const cleanChild = sanitizeNode(child, doc);
      if (cleanChild) frag.appendChild(cleanChild);
    }
    return frag;
  }

  const cleanEl = doc.createElement(tag.toLowerCase());
  const extraAttrs = TAG_ALLOWED_ATTRS[tag];

  for (const attr of Array.from(el.attributes)) {
    const name = attr.name.toLowerCase();
    const value = attr.value;

    if (name.startsWith('on')) continue;

    if (name === 'style') {
      const safe = sanitizeStyle(value);
      if (safe) cleanEl.setAttribute('style', safe);
      continue;
    }

    if (name.startsWith('data-') || name.startsWith('aria-')) {
      cleanEl.setAttribute(name, value);
      continue;
    }

    if (name === 'href' && tag === 'A') {
      if (isSafeUrl(value, true, ALLOWED_LINK_PROTOCOLS)) {
        cleanEl.setAttribute('href', value);
        if (!value.startsWith('#')) {
          cleanEl.setAttribute('rel', 'noopener noreferrer');
        }
      }
      continue;
    }

    if (name === 'src' && (tag === 'IMG' || tag === 'VIDEO' || tag === 'AUDIO' || tag === 'SOURCE')) {
      if (isSafeUrl(value, true, ALLOWED_MEDIA_PROTOCOLS)) {
        cleanEl.setAttribute('src', value);
      }
      continue;
    }

    if (name === 'src' && tag === 'IFRAME') {
      if (isSafeUrl(value, false, new Set(['https:']))) {
        cleanEl.setAttribute('src', value);
      }
      continue;
    }

    if (name === 'poster' && tag === 'VIDEO') {
      if (isSafeUrl(value, true, ALLOWED_MEDIA_PROTOCOLS)) {
        cleanEl.setAttribute('poster', value);
      }
      continue;
    }

    if (ALLOWED_GLOBAL_ATTRS.has(name) || extraAttrs?.has(name)) {
      cleanEl.setAttribute(name, value);
    }
  }

  for (const child of Array.from(el.childNodes)) {
    const cleanChild = sanitizeNode(child, doc);
    if (cleanChild) cleanEl.appendChild(cleanChild);
  }

  return cleanEl;
}

const SANITIZE_HTML_CACHE_MAX = 150;
const sanitizeHtmlCache = new Map<string, string>();

export function sanitizeHtml(input: string): string {
  if (!input) return '';
  if (input.length <= 200_000) {
    const cached = sanitizeHtmlCache.get(input);
    if (cached !== undefined) {
      sanitizeHtmlCache.delete(input);
      sanitizeHtmlCache.set(input, cached);
      return cached;
    }
  }
  const parser = new DOMParser();
  const parsed = parser.parseFromString(input, 'text/html');
  const outDoc = document.implementation.createHTMLDocument('');
  const container = outDoc.createElement('div');

  for (const child of Array.from(parsed.body.childNodes)) {
    const clean = sanitizeNode(child, outDoc);
    if (clean) container.appendChild(clean);
  }

  const result = container.innerHTML;
  if (input.length <= 200_000) {
    if (sanitizeHtmlCache.size >= SANITIZE_HTML_CACHE_MAX) {
      const oldest = sanitizeHtmlCache.keys().next().value;
      if (oldest !== undefined) sanitizeHtmlCache.delete(oldest);
    }
    sanitizeHtmlCache.set(input, result);
  }
  return result;
}

function validateCommentReply(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.text !== 'string') return null;
  return {
    id: r.id,
    text: r.text.trim().slice(0, 1200),
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
  };
}

function validateDocumentComment(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  if (typeof c.id !== 'string' || typeof c.text !== 'string') return null;
  const replies = Array.isArray(c.replies)
    ? c.replies
        .map(validateCommentReply)
        .filter((r): r is NonNullable<ReturnType<typeof validateCommentReply>> => r !== null)
    : [];
  return {
    id: c.id,
    quote: typeof c.quote === 'string' ? c.quote.trim().slice(0, 400) : '',
    text: c.text.trim().slice(0, 2000),
    resolved: Boolean(c.resolved),
    replies,
    createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
  };
}

function validateNode(raw: unknown): CodexNode | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.id !== 'string' || typeof candidate.name !== 'string') {
    return null;
  }
  const safeName = candidate.name.trim().slice(0, 120) || 'Untitled';
  if (candidate.type === 'file') {
    const comments = Array.isArray(candidate.comments)
      ? candidate.comments
          .map(validateDocumentComment)
          .filter((c): c is NonNullable<ReturnType<typeof validateDocumentComment>> => c !== null)
      : [];
    const linkedNoteIds = Array.isArray(candidate.linkedNoteIds)
      ? Array.from(
          new Set(
            candidate.linkedNoteIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
          )
        )
      : undefined;
    const linkedWorldEntryIds = Array.isArray(candidate.linkedWorldEntryIds)
      ? Array.from(
          new Set(
            candidate.linkedWorldEntryIds.filter(
              (id): id is string => typeof id === 'string' && id.length > 0
            )
          )
        )
      : undefined;
    const snapshots = Array.isArray(candidate.snapshots)
      ? candidate.snapshots
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
          .filter((s) => typeof s.id === 'string' && typeof s.content === 'string')
          .slice(-30)
          .map((s) => ({
            id: s.id as string,
            label:
              typeof s.label === 'string' && s.label.trim()
                ? s.label.trim().slice(0, 80)
                : 'Snapshot',
            content: sanitizeHtml(s.content as string),
            words:
              typeof s.words === 'number' && Number.isFinite(s.words)
                ? Math.max(0, Math.round(s.words))
                : 0,
            createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
          }))
      : undefined;
    const chapterStatus =
      typeof candidate.status === 'string' &&
      ALLOWED_CHAPTER_STATUSES.has(candidate.status as ChapterStatus)
        ? (candidate.status as ChapterStatus)
        : undefined;
    const wordTarget =
      typeof candidate.wordTarget === 'number' &&
      Number.isFinite(candidate.wordTarget) &&
      candidate.wordTarget > 0
        ? Math.round(candidate.wordTarget)
        : undefined;
    const synopsis =
      typeof candidate.synopsis === 'string' && candidate.synopsis.trim()
        ? candidate.synopsis.trim().slice(0, 600)
        : undefined;
    const povCharacterId =
      typeof candidate.povCharacterId === 'string' && candidate.povCharacterId.trim()
        ? candidate.povCharacterId.trim()
        : undefined;
    return {
      id: candidate.id,
      name: safeName,
      type: 'file',
      content: typeof candidate.content === 'string' ? sanitizeHtml(candidate.content) : '',
      ...(chapterStatus ? {status: chapterStatus} : {}),
      ...(wordTarget ? {wordTarget} : {}),
      ...(synopsis ? {synopsis} : {}),
      ...(povCharacterId ? {povCharacterId} : {}),
      comments,
      ...(linkedNoteIds && linkedNoteIds.length > 0 ? {linkedNoteIds} : {}),
      ...(linkedWorldEntryIds && linkedWorldEntryIds.length > 0 ? {linkedWorldEntryIds} : {}),
      ...(snapshots && snapshots.length > 0 ? {snapshots} : {}),
      updatedAt:
        typeof candidate.updatedAt === 'string' ? candidate.updatedAt : new Date().toISOString(),
    };
  }
  if (candidate.type === 'folder') {
    const children = Array.isArray(candidate.children)
      ? candidate.children.map(validateNode).filter((n): n is CodexNode => n !== null)
      : [];
    return {
      id: candidate.id,
      name: safeName,
      type: 'folder',
      isOpen: typeof candidate.isOpen === 'boolean' ? candidate.isOpen : true,
      children,
    };
  }
  return null;
}

const ALLOWED_CHARACTER_ROLES = new Set([
  'Protagonist',
  'Deuteragonist',
  'Antagonist',
  'Supporting',
  'Mentor',
  'Minor',
  'Other',
]);

const ALLOWED_LINK_TYPES = new Set(['character', 'timeline', 'map', 'note']);

function validateCharacterLink(raw: unknown): {
  id: string;
  targetType: 'character' | 'timeline' | 'map' | 'note';
  targetId: string;
  label: string;
} | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  if (typeof c.id !== 'string' || typeof c.targetId !== 'string') return null;
  const targetType =
    typeof c.targetType === 'string' && ALLOWED_LINK_TYPES.has(c.targetType)
      ? (c.targetType as 'character' | 'timeline' | 'map' | 'note')
      : 'character';
  return {
    id: c.id,
    targetType,
    targetId: c.targetId,
    label: typeof c.label === 'string' ? c.label.trim().slice(0, 60) : '',
  };
}

function validateCustomMetadataCategory(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  if (typeof c.id !== 'string' || typeof c.name !== 'string') return null;
  const name = c.name.trim().slice(0, 60);
  if (!name) return null;
  const tags = Array.isArray(c.tags)
    ? Array.from(
        new Set(
          c.tags
            .filter((t): t is string => typeof t === 'string')
            .map((t) => t.trim().slice(0, 40))
            .filter(Boolean)
        )
      )
    : [];
  return {
    id: c.id,
    name,
    tags,
    color: sanitizeColor(c.color),
  };
}

function sanitizeStringRecord(raw: unknown, maxLen = 200): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'string' && v.trim()) {
      out[k] = v.trim().slice(0, maxLen);
    }
  }
  return out;
}

function sanitizeStringArrayRecord(raw: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(v)) {
      const cleaned = Array.from(
        new Set(
          v
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim().slice(0, 40))
            .filter(Boolean)
        )
      );
      if (cleaned.length > 0) out[k] = cleaned;
    }
  }
  return out;
}

function validateCalendarDateRef(raw: unknown): CalendarDateRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.calendarId !== 'string' || !r.calendarId.trim()) return null;
  if (typeof r.eraId !== 'string' || !r.eraId.trim()) return null;
  const eraYear =
    typeof r.eraYear === 'number' && Number.isFinite(r.eraYear) ? Math.round(r.eraYear) : 1;
  const monthIndex =
    typeof r.monthIndex === 'number' && Number.isFinite(r.monthIndex)
      ? Math.max(1, Math.min(200, Math.round(r.monthIndex)))
      : 1;
  const day =
    typeof r.day === 'number' && Number.isFinite(r.day)
      ? Math.max(1, Math.min(500, Math.round(r.day)))
      : 1;
  const worldYear =
    typeof r.worldYear === 'number' && Number.isFinite(r.worldYear) ? Math.round(r.worldYear) : 0;
  return {
    calendarId: r.calendarId.trim(),
    eraId: r.eraId.trim(),
    eraYear,
    monthIndex,
    day,
    worldYear,
  };
}

function validateCalendarEra(raw: unknown): CalendarEra | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  if (typeof e.id !== 'string' || !e.id.trim()) return null;
  const name =
    typeof e.name === 'string' && e.name.trim() ? e.name.trim().slice(0, 80) : 'Untitled Era';
  const abbrev = typeof e.abbrev === 'string' ? e.abbrev.trim().slice(0, 16) : '';
  const startYear =
    typeof e.startYear === 'number' && Number.isFinite(e.startYear) ? Math.round(e.startYear) : 1;
  const endYear =
    typeof e.endYear === 'number' && Number.isFinite(e.endYear) ? Math.round(e.endYear) : undefined;
  const displayMode =
    e.displayMode === 'ascending' || e.displayMode === 'descending' || e.displayMode === 'world'
      ? e.displayMode
      : 'ascending';
  const displayStartNumber =
    typeof e.displayStartNumber === 'number' && Number.isFinite(e.displayStartNumber)
      ? Math.round(e.displayStartNumber)
      : undefined;
  const seasons: CalendarSeason[] = Array.isArray(e.seasons)
    ? e.seasons
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .filter((s) => typeof s.id === 'string' && s.id.trim())
        .slice(0, 24)
        .map((s) => ({
          id: (s.id as string).trim(),
          name:
            typeof s.name === 'string' && s.name.trim() ? s.name.trim().slice(0, 40) : 'Season',
          color: sanitizeColor(s.color),
          ...(typeof s.notes === 'string' && s.notes.trim()
            ? {notes: s.notes.trim().slice(0, 240)}
            : {}),
        }))
    : [];
  const validSeasonIds = new Set(seasons.map((s) => s.id));
  const months: CalendarMonth[] = Array.isArray(e.months)
    ? e.months
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .filter((m) => typeof m.id === 'string' && m.id.trim())
        .slice(0, 60)
        .map((m) => ({
          id: (m.id as string).trim(),
          name:
            typeof m.name === 'string' && m.name.trim() ? m.name.trim().slice(0, 48) : 'Month',
          ...(typeof m.shortName === 'string' && m.shortName.trim()
            ? {shortName: m.shortName.trim().slice(0, 10)}
            : {}),
          days:
            typeof m.days === 'number' && Number.isFinite(m.days)
              ? Math.max(1, Math.min(200, Math.round(m.days)))
              : 30,
          ...(typeof m.seasonId === 'string' && validSeasonIds.has(m.seasonId)
            ? {seasonId: m.seasonId}
            : {}),
        }))
    : [];
  const validMonthIds = new Set(months.map((m) => m.id));
  const weekdays = Array.isArray(e.weekdays)
    ? e.weekdays
        .filter((w): w is string => typeof w === 'string')
        .map((w) => w.trim().slice(0, 20))
        .filter(Boolean)
        .slice(0, 20)
    : [];
  let leapRule: CalendarEra['leapRule'] = undefined;
  if (e.leapRule && typeof e.leapRule === 'object') {
    const lr = e.leapRule as Record<string, unknown>;
    if (typeof lr.monthId === 'string' && validMonthIds.has(lr.monthId)) {
      leapRule = {
        enabled: Boolean(lr.enabled),
        everyYears:
          typeof lr.everyYears === 'number' && Number.isFinite(lr.everyYears)
            ? Math.max(1, Math.min(10000, Math.round(lr.everyYears)))
            : 4,
        monthId: lr.monthId,
        extraDays:
          typeof lr.extraDays === 'number' && Number.isFinite(lr.extraDays)
            ? Math.max(1, Math.min(60, Math.round(lr.extraDays)))
            : 1,
      };
    }
  }
  const holidays: CalendarHoliday[] = Array.isArray(e.holidays)
    ? e.holidays
        .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
        .filter(
          (h) =>
            typeof h.id === 'string' &&
            h.id.trim() &&
            typeof h.monthId === 'string' &&
            validMonthIds.has(h.monthId)
        )
        .slice(0, 100)
        .map((h) => ({
          id: (h.id as string).trim(),
          name:
            typeof h.name === 'string' && h.name.trim() ? h.name.trim().slice(0, 60) : 'Holiday',
          monthId: h.monthId as string,
          day:
            typeof h.day === 'number' && Number.isFinite(h.day)
              ? Math.max(1, Math.min(200, Math.round(h.day)))
              : 1,
          color: sanitizeColor(h.color),
          ...(typeof h.description === 'string' && h.description.trim()
            ? {description: h.description.trim().slice(0, 240)}
            : {}),
        }))
    : [];
  return {
    id: e.id.trim(),
    name,
    abbrev,
    startYear,
    ...(endYear !== undefined ? {endYear} : {}),
    displayMode,
    ...(displayStartNumber !== undefined ? {displayStartNumber} : {}),
    color: sanitizeColor(e.color),
    ...(typeof e.description === 'string' && e.description.trim()
      ? {description: e.description.trim().slice(0, 400)}
      : {}),
    months,
    seasons,
    weekdays,
    ...(leapRule ? {leapRule} : {}),
    ...(holidays.length > 0 ? {holidays} : {}),
  };
}

function validateWorldCalendar(raw: unknown): WorldCalendar | null {
  if (!raw || typeof raw !== 'object') {
    console.warn('[CalendarSanitize] Dropped non-object calendar entry:', raw);
    return null;
  }
  const c = raw as Record<string, unknown>;
  if (typeof c.id !== 'string' || !c.id.trim()) {
    console.warn('[CalendarSanitize] Dropped calendar missing valid id:', c.name);
    return null;
  }
  const now = new Date().toISOString();
  const eras = Array.isArray(c.eras)
    ? c.eras.map(validateCalendarEra).filter((era): era is CalendarEra => era !== null)
    : [];
  if (Array.isArray(c.eras) && eras.length < c.eras.length) {
    console.warn(
      `[CalendarSanitize] Dropped ${c.eras.length - eras.length} invalid era(s) in calendar "${c.name ?? c.id}".`
    );
  }
  if (eras.length === 0) {
    console.warn('[CalendarSanitize] Dropped calendar with zero valid eras:', c.name ?? c.id);
    return null;
  }
  const currentDate = validateCalendarDateRef(c.currentDate);
  return {
    id: c.id.trim(),
    name:
      typeof c.name === 'string' && c.name.trim() ? c.name.trim().slice(0, 100) : 'Custom Calendar',
    ...(typeof c.description === 'string' && c.description.trim()
      ? {description: c.description.trim().slice(0, 400)}
      : {}),
    eras,
    ...(c.isDefault ? {isDefault: true} : {}),
    ...(currentDate ? {currentDate} : {}),
    ...(typeof c.seriesSharedKey === 'string' && c.seriesSharedKey.trim()
      ? {seriesSharedKey: c.seriesSharedKey.trim().slice(0, 100)}
      : {}),
    createdAt: typeof c.createdAt === 'string' ? c.createdAt : now,
    updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : now,
  };
}

function validateCharacter(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  if (typeof c.id !== 'string' || typeof c.name !== 'string') return null;
  const now = new Date().toISOString();
  const str = (val: unknown, max = 2000): string =>
    typeof val === 'string' ? val.trim().slice(0, max) : '';
  const role =
    typeof c.role === 'string' && ALLOWED_CHARACTER_ROLES.has(c.role)
      ? (c.role as import('../types.ts').CharacterRole)
      : 'Supporting';
  const links = Array.isArray(c.links)
    ? c.links
        .map(validateCharacterLink)
        .filter((l): l is NonNullable<ReturnType<typeof validateCharacterLink>> => l !== null)
    : [];
  return {
    id: c.id,
    name: str(c.name, 120) || 'Unnamed Character',
    alias: str(c.alias, 120),
    role,
    age: str(c.age, 60),
    birthDate: str(c.birthDate, 80),
    deathDate: str(c.deathDate, 80),
    ...(validateCalendarDateRef(c.birthCalendarDate)
      ? {birthCalendarDate: validateCalendarDateRef(c.birthCalendarDate)!}
      : {}),
    ...(validateCalendarDateRef(c.deathCalendarDate)
      ? {deathCalendarDate: validateCalendarDateRef(c.deathCalendarDate)!}
      : {}),
    pronouns: str(c.pronouns, 60),
    species: str(c.species, 80),
    occupation: str(c.occupation, 120),
    faction: str(c.faction, 120),
    origin: str(c.origin, 120),
    status: str(c.status, 60) || 'Alive',
    height: str(c.height, 60),
    eyeColor: str(c.eyeColor, 60),
    hairColor: str(c.hairColor, 60),
    alignment: str(c.alignment, 80),
    appearance: str(c.appearance, 4000),
    personality: str(c.personality, 4000),
    abilities: str(c.abilities, 4000),
    goals: str(c.goals, 4000),
    backstory: str(c.backstory, 8000),
    voiceNotes: str(c.voiceNotes, 4000),
    relationshipsNote: str(c.relationshipsNote, 4000),
    customFields: sanitizeStringRecord(c.customFields, 300),
    customTags: sanitizeStringArrayRecord(c.customTags),
    avatarUrl: sanitizeCoverUrl(c.avatarUrl),
    ...(normalizeImageFrame(c.avatarFrame) ? {avatarFrame: normalizeImageFrame(c.avatarFrame)} : {}),
    accentColor: sanitizeColor(c.accentColor),
    pinned: Boolean(c.pinned),
    links,
    ...(typeof c.seriesSharedKey === 'string' && c.seriesSharedKey.trim()
      ? {seriesSharedKey: c.seriesSharedKey.trim().slice(0, 100)}
      : {}),
    createdAt: typeof c.createdAt === 'string' ? c.createdAt : now,
    updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : now,
  };
}

function validateTimelinePeriod(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.id !== 'string' || typeof p.name !== 'string') return null;
  return {
    id: p.id,
    name: p.name.trim().slice(0, 80) || 'Untitled Period',
    rangeLabel: typeof p.rangeLabel === 'string' ? p.rangeLabel.trim().slice(0, 60) : '',
    color: sanitizeColor(p.color),
    collapsed: Boolean(p.collapsed),
  };
}

function validateTimelineEvent(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const ev = raw as Record<string, unknown>;
  if (typeof ev.id !== 'string' || typeof ev.title !== 'string') return null;
  const now = new Date().toISOString();
  const strList = (val: unknown, max = 40): string[] =>
    Array.isArray(val)
      ? Array.from(
          new Set(
            val
              .filter((x): x is string => typeof x === 'string')
              .map((x) => x.trim().slice(0, max))
              .filter(Boolean)
          )
        )
      : [];
  return {
    id: ev.id,
    title: ev.title.trim().slice(0, 140) || 'Untitled Event',
    dateLabel: typeof ev.dateLabel === 'string' ? ev.dateLabel.trim().slice(0, 80) : '',
    ...(validateCalendarDateRef(ev.calendarDate)
      ? {calendarDate: validateCalendarDateRef(ev.calendarDate)!}
      : {}),
    summary: typeof ev.summary === 'string' ? ev.summary.trim().slice(0, 500) : '',
    notes: typeof ev.notes === 'string' ? ev.notes.trim().slice(0, 6000) : '',
    periodId: typeof ev.periodId === 'string' ? ev.periodId : '',
    labels: strList(ev.labels, 40),
    color: sanitizeColor(ev.color),
    characterIds: strList(ev.characterIds, 80),
    connectedEventIds: strList(ev.connectedEventIds, 80),
    ...(typeof ev.linkedNoteId === 'string' && ev.linkedNoteId.trim()
      ? {linkedNoteId: ev.linkedNoteId.trim()}
      : {}),
    ...(typeof ev.linkedMapId === 'string' && ev.linkedMapId.trim()
      ? {linkedMapId: ev.linkedMapId.trim()}
      : {}),
    ...(typeof ev.linkedPinId === 'string' && ev.linkedPinId.trim()
      ? {linkedPinId: ev.linkedPinId.trim()}
      : {}),
    ...(typeof ev.linkedMapEventId === 'string' && ev.linkedMapEventId.trim()
      ? {linkedMapEventId: ev.linkedMapEventId.trim()}
      : {}),
    createdAt: typeof ev.createdAt === 'string' ? ev.createdAt : now,
    updatedAt: typeof ev.updatedAt === 'string' ? ev.updatedAt : now,
  };
}

function validateTimeline(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  if (typeof t.id !== 'string' || typeof t.name !== 'string') return null;
  const now = new Date().toISOString();
  const periods = Array.isArray(t.periods)
    ? t.periods
        .map(validateTimelinePeriod)
        .filter((p): p is NonNullable<ReturnType<typeof validateTimelinePeriod>> => p !== null)
    : [];
  const events = Array.isArray(t.events)
    ? t.events
        .map(validateTimelineEvent)
        .filter((e): e is NonNullable<ReturnType<typeof validateTimelineEvent>> => e !== null)
    : [];
  const labels = Array.isArray(t.labels)
    ? Array.from(
        new Set(
          t.labels
            .filter((x): x is string => typeof x === 'string')
            .map((x) => x.trim().slice(0, 40))
            .filter(Boolean)
        )
      )
    : [];
  return {
    id: t.id,
    name: t.name.trim().slice(0, 100) || 'Main Timeline',
    description: typeof t.description === 'string' ? t.description.trim().slice(0, 240) : '',
    periods,
    events,
    labels,
    ...(typeof t.seriesSharedKey === 'string' && t.seriesSharedKey.trim()
      ? {seriesSharedKey: t.seriesSharedKey.trim().slice(0, 100)}
      : {}),
    createdAt: typeof t.createdAt === 'string' ? t.createdAt : now,
    updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : now,
  };
}

const ALLOWED_EDGE_STYLES = new Set(['solid', 'dashed', 'dotted', 'bold', 'arrow']);

function validateMindMap(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.id !== 'string' || typeof m.name !== 'string') return null;
  const now = new Date().toISOString();
  const categories = Array.isArray(m.categories)
    ? m.categories
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .filter((c) => typeof c.id === 'string' && typeof c.name === 'string')
        .map((c) => ({
          id: c.id as string,
          name: (c.name as string).trim().slice(0, 40) || 'Category',
          color: sanitizeColor(c.color),
        }))
    : [];
  const nodes = Array.isArray(m.nodes)
    ? m.nodes
        .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
        .filter((n) => typeof n.id === 'string' && typeof n.label === 'string')
        .map((n) => ({
          id: n.id as string,
          label: (n.label as string).trim().slice(0, 100) || 'Node',
          notes: typeof n.notes === 'string' ? n.notes.trim().slice(0, 1500) : '',
          categoryId: typeof n.categoryId === 'string' ? n.categoryId : categories[0]?.id ?? 'cat-idea',
          x: typeof n.x === 'number' && Number.isFinite(n.x) ? n.x : 400,
          y: typeof n.y === 'number' && Number.isFinite(n.y) ? n.y : 260,
          pinned: Boolean(n.pinned),
          linkedCharacterId: typeof n.linkedCharacterId === 'string' ? n.linkedCharacterId : undefined,
          linkedEventId: typeof n.linkedEventId === 'string' ? n.linkedEventId : undefined,
          linkedTimelineId: typeof n.linkedTimelineId === 'string' ? n.linkedTimelineId : undefined,
          linkedWorldEntryId:
            typeof n.linkedWorldEntryId === 'string' ? n.linkedWorldEntryId : undefined,
        }))
    : [];
  const edges = Array.isArray(m.edges)
    ? m.edges
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .filter(
          (e) =>
            typeof e.id === 'string' &&
            typeof e.fromId === 'string' &&
            typeof e.toId === 'string'
        )
        .map((e) => ({
          id: e.id as string,
          fromId: e.fromId as string,
          toId: e.toId as string,
          style: (typeof e.style === 'string' && ALLOWED_EDGE_STYLES.has(e.style)
            ? e.style
            : 'solid') as import('../types.ts').MindMapEdgeStyle,
          color: sanitizeColor(e.color),
          label: typeof e.label === 'string' ? e.label.trim().slice(0, 60) : '',
        }))
    : [];
  return {
    id: m.id,
    name: m.name.trim().slice(0, 100) || 'Untitled Mind Map',
    categories,
    nodes,
    edges,
    createdAt: typeof m.createdAt === 'string' ? m.createdAt : now,
    updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : now,
  };
}

function validateStoryMap(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.id !== 'string' || typeof m.name !== 'string') return null;
  const imageUrl = sanitizeCoverUrl(m.imageUrl);
  if (!imageUrl) return null;
  const now = new Date().toISOString();
  const clampPct = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 50;
  const allowedPinIcons = new Set<MapPinIcon>([
    'pin',
    'city',
    'castle',
    'mountain',
    'forest',
    'port',
    'temple',
    'camp',
    'danger',
    'star',
    'swords',
    'shield',
    'crown',
    'flag',
    'scroll',
    'compass',
    'eye',
    'moon',
    'sun',
    'lightning',
    'waves',
    'gem',
    'book',
    'tent',
    'wheat',
    'tower',
    'coins',
    'sparkles',
    'heart',
    'ghost',
    'feather',
    'leaf',
    'bug',
    'droplet',
    'snowflake',
    'globe',
    'key',
    'scale',
    'crosshair',
  ]);
  const locations = Array.isArray(m.locations)
    ? m.locations
        .filter((l): l is Record<string, unknown> => Boolean(l && typeof l === 'object'))
        .filter((l) => typeof l.id === 'string' && typeof l.name === 'string')
        .map((l) => {
          const customImageUrl = sanitizeCoverUrl(l.customImageUrl);
          return {
            id: l.id as string,
            name: (l.name as string).trim().slice(0, 80) || 'Location',
            kind: typeof l.kind === 'string' ? l.kind.trim().slice(0, 40) : '',
            ...(typeof l.icon === 'string' && allowedPinIcons.has(l.icon as MapPinIcon)
              ? {icon: l.icon as MapPinIcon}
              : {}),
            ...(typeof l.customEmoji === 'string' && l.customEmoji.trim()
              ? {customEmoji: l.customEmoji.trim().slice(0, 16)}
              : {}),
            ...(customImageUrl ? {customImageUrl} : {}),
            ...(normalizeImageFrame(l.customImageFrame)
              ? {customImageFrame: normalizeImageFrame(l.customImageFrame)}
              : {}),
            notes: typeof l.notes === 'string' ? l.notes.trim().slice(0, 1000) : '',
            x: clampPct(l.x),
            y: clampPct(l.y),
            color: sanitizeColor(l.color),
            ...(typeof l.showLabel === 'boolean' ? {showLabel: l.showLabel} : {}),
            linkedWorldEntryId:
              typeof l.linkedWorldEntryId === 'string' && l.linkedWorldEntryId
                ? l.linkedWorldEntryId
                : undefined,
            ...(Array.isArray(l.linkedNoteIds)
              ? {
                  linkedNoteIds: l.linkedNoteIds
                    .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                    .slice(0, 50),
                }
              : {}),
          };
        })
    : [];
  const events: import('../types.ts').MapEvent[] = Array.isArray(m.events)
    ? m.events
        .filter((ev): ev is Record<string, unknown> => Boolean(ev && typeof ev === 'object'))
        .filter((ev) => typeof ev.id === 'string' && typeof ev.title === 'string')
        .map((ev) => {
          const customImageUrl = sanitizeCoverUrl(ev.customImageUrl);
          const year =
            typeof ev.year === 'number' && Number.isFinite(ev.year) ? Math.round(ev.year) : 0;
          const yearOffset =
            typeof ev.yearOffset === 'number' && Number.isFinite(ev.yearOffset)
              ? Math.max(0, Math.min(0.9999, ev.yearOffset))
              : undefined;
          return {
            id: ev.id as string,
            title: (ev.title as string).trim().slice(0, 100) || 'Map Event',
            ...(typeof ev.kind === 'string' && ev.kind.trim()
              ? {kind: ev.kind.trim().slice(0, 40)}
              : {}),
            year,
            ...(yearOffset !== undefined && yearOffset > 0 ? {yearOffset} : {}),
            ...(validateCalendarDateRef(ev.calendarDate)
              ? {calendarDate: validateCalendarDateRef(ev.calendarDate)!}
              : {}),
            x: clampPct(ev.x),
            y: clampPct(ev.y),
            color: sanitizeColor(ev.color),
            ...(typeof ev.icon === 'string' && allowedPinIcons.has(ev.icon as MapPinIcon)
              ? {icon: ev.icon as MapPinIcon}
              : {}),
            ...(typeof ev.customEmoji === 'string' && ev.customEmoji.trim()
              ? {customEmoji: ev.customEmoji.trim().slice(0, 16)}
              : {}),
            ...(customImageUrl ? {customImageUrl} : {}),
            ...(normalizeImageFrame(ev.customImageFrame)
              ? {customImageFrame: normalizeImageFrame(ev.customImageFrame)}
              : {}),
            ...(typeof ev.notes === 'string' && ev.notes.trim()
              ? {notes: ev.notes.trim().slice(0, 1000)}
              : {}),
            ...(typeof ev.pauseOnEvent === 'boolean' ? {pauseOnEvent: ev.pauseOnEvent} : {}),
            ...(typeof ev.showLabel === 'boolean' ? {showLabel: ev.showLabel} : {}),
            ...(typeof ev.linkedWorldEntryId === 'string' && ev.linkedWorldEntryId
              ? {linkedWorldEntryId: ev.linkedWorldEntryId}
              : {}),
            ...(Array.isArray(ev.linkedNoteIds)
              ? {
                  linkedNoteIds: ev.linkedNoteIds
                    .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                    .slice(0, 50),
                }
              : {}),
            ...(typeof ev.linkedTimelineId === 'string' && ev.linkedTimelineId.trim()
              ? {linkedTimelineId: ev.linkedTimelineId.trim()}
              : {}),
            ...(typeof ev.linkedTimelineEventId === 'string' && ev.linkedTimelineEventId.trim()
              ? {linkedTimelineEventId: ev.linkedTimelineEventId.trim()}
              : {}),
          };
        })
    : [];
  const regions: MapRegion[] = Array.isArray(m.regions)
    ? m.regions
        .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
        .filter((r) => typeof r.id === 'string' && typeof r.name === 'string' && Array.isArray(r.points))
        .map((r) => ({
          id: r.id as string,
          name: (r.name as string).trim().slice(0, 80) || 'Region',
          color: sanitizeColor(r.color),
          ...(typeof r.opacity === 'number' && Number.isFinite(r.opacity)
            ? {opacity: Math.max(0.05, Math.min(0.85, r.opacity))}
            : {}),
          points: (r.points as unknown[])
            .filter((pt): pt is Record<string, unknown> => Boolean(pt && typeof pt === 'object'))
            .map((pt) => ({x: clampPct(pt.x), y: clampPct(pt.y)})),
          ...(typeof r.notes === 'string' && r.notes.trim()
            ? {notes: r.notes.trim().slice(0, 1000)}
            : {}),
          ...(typeof r.showLabel === 'boolean' ? {showLabel: r.showLabel} : {}),
          ...(typeof r.linkedWorldEntryId === 'string' && r.linkedWorldEntryId
            ? {linkedWorldEntryId: r.linkedWorldEntryId}
            : {}),
        }))
        .filter((r) => r.points.length >= 3)
    : [];
  const tokens = Array.isArray(m.tokens)
    ? m.tokens
        .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
        .filter((t) => typeof t.id === 'string' && typeof t.characterId === 'string')
        .map((t) => ({
          id: t.id as string,
          characterId: t.characterId as string,
          x: clampPct(t.x),
          y: clampPct(t.y),
          note: typeof t.note === 'string' ? t.note.trim().slice(0, 300) : '',
          ...(typeof t.showLabel === 'boolean' ? {showLabel: t.showLabel} : {}),
        }))
    : [];
  const paths = Array.isArray(m.paths)
    ? m.paths
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
        .filter((p) => typeof p.id === 'string' && typeof p.name === 'string')
        .map((p) => {
          const legacyChar = typeof p.characterId === 'string' && p.characterId ? p.characterId : undefined;
          const travelerIds = Array.isArray(p.travelerIds)
            ? Array.from(
                new Set(
                  p.travelerIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
                )
              )
            : legacyChar
              ? [legacyChar]
              : [];
          return {
            id: p.id as string,
            name: (p.name as string).trim().slice(0, 80) || 'Journey',
            color: sanitizeColor(p.color),
            dashed: Boolean(p.dashed),
            characterId: legacyChar,
            travelerIds,
            parentPathId: typeof p.parentPathId === 'string' ? p.parentPathId : undefined,
            parentPointIndex:
              typeof p.parentPointIndex === 'number' && Number.isInteger(p.parentPointIndex)
                ? p.parentPointIndex
                : undefined,
            rejoinPathId: typeof p.rejoinPathId === 'string' ? p.rejoinPathId : undefined,
            rejoinPointIndex:
              typeof p.rejoinPointIndex === 'number' && Number.isInteger(p.rejoinPointIndex)
                ? p.rejoinPointIndex
                : undefined,
            ...(typeof p.showLabel === 'boolean' ? {showLabel: p.showLabel} : {}),
            notes: typeof p.notes === 'string' ? p.notes.trim().slice(0, 1000) : '',
            points: Array.isArray(p.points)
              ? p.points
                  .filter((pt): pt is Record<string, unknown> => Boolean(pt && typeof pt === 'object'))
                  .map((pt) => {
                    const offsetRaw =
                      typeof pt.yearOffset === 'number' && Number.isFinite(pt.yearOffset)
                        ? Math.max(0, Math.min(0.9999, pt.yearOffset))
                        : undefined;
                    return {
                      x: clampPct(pt.x),
                      y: clampPct(pt.y),
                      year:
                        typeof pt.year === 'number' && Number.isFinite(pt.year)
                          ? Math.round(pt.year)
                          : undefined,
                      ...(offsetRaw !== undefined && offsetRaw > 0 ? {yearOffset: Number(offsetRaw.toFixed(4))} : {}),
                      label:
                        typeof pt.label === 'string' && pt.label.trim()
                          ? pt.label.trim().slice(0, 60)
                          : undefined,
                      ...(typeof pt.showLabel === 'boolean' ? {showLabel: pt.showLabel} : {}),
                    };
                  })
              : [],
          };
        })
    : [];
  const subYearFormat: import('../types.ts').StoryMap['subYearFormat'] =
    m.subYearFormat === 'percent' ||
    m.subYearFormat === 'custom' ||
    m.subYearFormat === 'months' ||
    m.subYearFormat === 'quarters'
      ? m.subYearFormat
      : undefined;
  const subYearDivisions =
    typeof m.subYearDivisions === 'number' && Number.isFinite(m.subYearDivisions)
      ? Math.max(2, Math.min(36, Math.round(m.subYearDivisions)))
      : undefined;
  const subYearLabels = Array.isArray(m.subYearLabels)
    ? m.subYearLabels
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.trim().slice(0, 28))
        .filter(Boolean)
        .slice(0, 36)
    : undefined;
  return {
    id: m.id,
    name: m.name.trim().slice(0, 100) || 'Untitled Map',
    description: typeof m.description === 'string' ? m.description.trim().slice(0, 240) : '',
    imageUrl,
    eraBeforeLabel:
      typeof m.eraBeforeLabel === 'string' ? m.eraBeforeLabel.trim().slice(0, 24) : '',
    eraAfterLabel:
      typeof m.eraAfterLabel === 'string' ? m.eraAfterLabel.trim().slice(0, 24) : '',
    ...(subYearFormat ? {subYearFormat} : {}),
    ...(subYearDivisions ? {subYearDivisions} : {}),
    ...(subYearLabels && subYearLabels.length > 0 ? {subYearLabels} : {}),
    ...(typeof m.calendarId === 'string' && m.calendarId.trim()
      ? {calendarId: m.calendarId.trim()}
      : {}),
    ...(typeof m.scaleWidth === 'number' && Number.isFinite(m.scaleWidth) && m.scaleWidth > 0
      ? {scaleWidth: m.scaleWidth}
      : {}),
    ...(m.scaleUnit === 'mi' || m.scaleUnit === 'km'
      ? {scaleUnit: m.scaleUnit as 'mi' | 'km'}
      : {}),
    locations,
    ...(events.length > 0 ? {events} : {}),
    ...(regions.length > 0 ? {regions} : {}),
    tokens,
    paths,
    ...(typeof m.seriesSharedKey === 'string' && m.seriesSharedKey.trim()
      ? {seriesSharedKey: m.seriesSharedKey.trim().slice(0, 100)}
      : {}),
    createdAt: typeof m.createdAt === 'string' ? m.createdAt : now,
    updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : now,
  };
}

const ALLOWED_MARKOV_CATS = new Set(['Character', 'Place', 'Other']);

function validateMarkovList(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const l = raw as Record<string, unknown>;
  if (typeof l.id !== 'string' || typeof l.name !== 'string') return null;
  const entries = Array.isArray(l.entries)
    ? l.entries
        .filter((e): e is string => typeof e === 'string')
        .map((e) => e.trim().slice(0, 60))
        .filter(Boolean)
    : [];
  const category =
    typeof l.category === 'string' && ALLOWED_MARKOV_CATS.has(l.category)
      ? (l.category as import('../types.ts').MarkovListCategory)
      : 'Character';
  return {
    id: l.id,
    name: l.name.trim().slice(0, 80) || 'Custom List',
    category,
    entries,
  };
}

const ALLOWED_WORLD_KINDS = new Set([
  'species',
  'material',
  'spell',
  'place',
  'faction',
  'item',
  'culture',
]);

function validateWorldEntryCategory(raw: unknown): import('../types.ts').WorldEntryCategory | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  if (typeof c.id !== 'string' || !c.id.trim()) return null;
  if (typeof c.label !== 'string' || !c.label.trim()) return null;
  const subtypes = Array.isArray(c.subtypes)
    ? Array.from(
        new Set(
          c.subtypes
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim().slice(0, 40))
            .filter(Boolean)
        )
      ).slice(0, 30)
    : undefined;
  return {
    id: c.id.trim().slice(0, 64),
    label: c.label.trim().slice(0, 40),
    color: sanitizeColor(c.color),
    ...(subtypes && subtypes.length > 0 ? {subtypes} : {}),
  };
}

function validateWorldEntry(raw: unknown, customKindIds?: Set<string>) {
  if (!raw || typeof raw !== 'object') return null;
  const w = raw as Record<string, unknown>;
  if (typeof w.id !== 'string' || typeof w.name !== 'string') return null;
  const now = new Date().toISOString();
  const rawKind = typeof w.kind === 'string' ? w.kind.trim() : '';
  const kind =
    rawKind && (ALLOWED_WORLD_KINDS.has(rawKind) || customKindIds?.has(rawKind))
      ? (rawKind as import('../types.ts').WorldEntryKind)
      : 'species';
  const tags = Array.isArray(w.tags)
    ? Array.from(
        new Set(
          w.tags
            .filter((t): t is string => typeof t === 'string')
            .map((t) => t.trim().slice(0, 40))
            .filter(Boolean)
        )
      )
    : [];
  const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  return {
    id: w.id,
    kind,
    name: str(w.name, 120) || 'Untitled Entry',
    subtype: str(w.subtype, 60),
    rarity: str(w.rarity, 40),
    origin: str(w.origin, 140),
    summary: str(w.summary, 400),
    properties: str(w.properties, 3000),
    costOrDrawback: str(w.costOrDrawback, 2000),
    notes: str(w.notes, 5000),
    tags,
    color: sanitizeColor(w.color),
    pinned: Boolean(w.pinned),
    imageUrl: sanitizeCoverUrl(w.imageUrl),
    ...(normalizeImageFrame(w.imageFrame) ? {imageFrame: normalizeImageFrame(w.imageFrame)} : {}),
    ...(typeof w.seriesSharedKey === 'string' && w.seriesSharedKey.trim()
      ? {seriesSharedKey: w.seriesSharedKey.trim().slice(0, 100)}
      : {}),
    createdAt: typeof w.createdAt === 'string' ? w.createdAt : now,
    updatedAt: typeof w.updatedAt === 'string' ? w.updatedAt : now,
  };
}

function validateWritingSession(raw: unknown): import('../types.ts').WritingSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (typeof s.id !== 'string' || typeof s.fileId !== 'string') return null;
  const now = new Date().toISOString();
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const durationSec = Math.max(0.1, Number(num(s.durationSec).toFixed(1)));
  const startWords = Math.max(0, Math.round(num(s.startWords)));
  const endWords = Math.max(0, Math.round(num(s.endWords)));
  const wordsWritten = Math.round(num(s.wordsWritten));
  const wpm = Math.max(0, Number(num(s.wpm).toFixed(1)));
  return {
    id: s.id,
    fileId: s.fileId,
    fileName: typeof s.fileName === 'string' && s.fileName.trim() ? s.fileName.trim().slice(0, 120) : 'Untitled Note',
    startedAt: typeof s.startedAt === 'string' ? s.startedAt : now,
    endedAt: typeof s.endedAt === 'string' ? s.endedAt : now,
    durationSec,
    startWords,
    endWords,
    wordsWritten,
    wpm,
  };
}

function validateProject(raw: unknown): Project | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.id !== 'string' || typeof candidate.title !== 'string') {
    return null;
  }
  const nodes = Array.isArray(candidate.nodes)
    ? candidate.nodes.map(validateNode).filter((n): n is CodexNode => n !== null)
    : [];
  const characters = Array.isArray(candidate.characters)
    ? candidate.characters
        .map(validateCharacter)
        .filter((ch): ch is NonNullable<ReturnType<typeof validateCharacter>> => ch !== null)
    : [];
  const customMetadataCategories = Array.isArray(candidate.customMetadataCategories)
    ? candidate.customMetadataCategories
        .map(validateCustomMetadataCategory)
        .filter(
          (cat): cat is NonNullable<ReturnType<typeof validateCustomMetadataCategory>> =>
            cat !== null
        )
    : [];
  const timelines = Array.isArray(candidate.timelines)
    ? candidate.timelines
        .map(validateTimeline)
        .filter((tl): tl is NonNullable<ReturnType<typeof validateTimeline>> => tl !== null)
    : [];
  const calendars = Array.isArray(candidate.calendars)
    ? candidate.calendars
        .map(validateWorldCalendar)
        .filter((cal): cal is WorldCalendar => cal !== null)
    : undefined;
  const mindMaps = Array.isArray(candidate.mindMaps)
    ? candidate.mindMaps
        .map(validateMindMap)
        .filter((mm): mm is NonNullable<ReturnType<typeof validateMindMap>> => mm !== null)
    : [];
  const maps = Array.isArray(candidate.maps)
    ? candidate.maps
        .map(validateStoryMap)
        .filter((mp): mp is NonNullable<ReturnType<typeof validateStoryMap>> => mp !== null)
    : [];
  const markovLists = Array.isArray(candidate.markovLists)
    ? candidate.markovLists
        .map(validateMarkovList)
        .filter((ml): ml is NonNullable<ReturnType<typeof validateMarkovList>> => ml !== null)
    : [];
  const savedIdeas = Array.isArray(candidate.savedIdeas)
    ? Array.from(
        new Set(
          candidate.savedIdeas
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim().slice(0, 400))
            .filter(Boolean)
        )
      )
    : [];
  const worldCategories = Array.isArray(candidate.worldCategories)
    ? candidate.worldCategories
        .map(validateWorldEntryCategory)
        .filter(
          (cat): cat is import('../types.ts').WorldEntryCategory => cat !== null
        )
    : undefined;
  const customWorldKindIds = new Set((worldCategories ?? []).map((c) => c.id));
  const worldEntries = Array.isArray(candidate.worldEntries)
    ? candidate.worldEntries
        .map((we) => validateWorldEntry(we, customWorldKindIds))
        .filter((we): we is NonNullable<ReturnType<typeof validateWorldEntry>> => we !== null)
    : [];
  const writingSessions = Array.isArray(candidate.writingSessions)
    ? candidate.writingSessions
        .map(validateWritingSession)
        .filter((ws): ws is NonNullable<ReturnType<typeof validateWritingSession>> => ws !== null)
    : [];
  const status =
    typeof candidate.status === 'string' && ALLOWED_STATUSES.has(candidate.status as ProjectStatus)
      ? (candidate.status as ProjectStatus)
      : 'Drafting';
  const now = new Date().toISOString();
  return {
    id: candidate.id,
    title: candidate.title.trim().slice(0, 120) || 'Untitled Book',
    subtitle:
      typeof candidate.subtitle === 'string' ? candidate.subtitle.trim().slice(0, 200) : '',
    category:
      typeof candidate.category === 'string' && candidate.category.trim()
        ? candidate.category.trim().slice(0, 40)
        : 'General',
    status,
    coverUrl: sanitizeCoverUrl(candidate.coverUrl),
    ...(normalizeImageFrame(candidate.coverFrame)
      ? {coverFrame: normalizeImageFrame(candidate.coverFrame)}
      : {}),
    accentColor: sanitizeColor(candidate.accentColor),
    pinned: Boolean(candidate.pinned),
    activeFile: typeof candidate.activeFile === 'string' ? candidate.activeFile : null,
    nodes,
    characters,
    customMetadataCategories,
    timelines,
    ...(calendars && calendars.length > 0 ? {calendars} : {}),
    mindMaps,
    maps,
    ...(Array.isArray(candidate.corkboards)
      ? {
          corkboards: candidate.corkboards
            .map((raw): Corkboard | null => {
              if (!raw || typeof raw !== 'object') return null;
              const b = raw as Record<string, unknown>;
              if (typeof b.id !== 'string' || !b.id) return null;
              const validColors = new Set<StickyNoteColor>([
                'cream',
                'butter',
                'mint',
                'sky',
                'blush',
                'lavender',
              ]);
              const pickColor = (v: unknown, fallback: StickyNoteColor): StickyNoteColor =>
                typeof v === 'string' && validColors.has(v as StickyNoteColor)
                  ? (v as StickyNoteColor)
                  : fallback;
              const cards: CorkboardCard[] = Array.isArray(b.cards)
                ? b.cards
                    .map((rc): CorkboardCard | null => {
                      if (!rc || typeof rc !== 'object') return null;
                      const c = rc as Record<string, unknown>;
                      if (typeof c.id !== 'string' || !c.id) return null;
                      return {
                        id: c.id,
                        ...(typeof c.noteId === 'string' && c.noteId ? {noteId: c.noteId} : {}),
                        ...(typeof c.title === 'string' ? {title: c.title.slice(0, 120)} : {}),
                        ...(typeof c.body === 'string' ? {body: c.body.slice(0, 1000)} : {}),
                        color: pickColor(c.color, 'butter'),
                        x: typeof c.x === 'number' && Number.isFinite(c.x) ? c.x : 40,
                        y: typeof c.y === 'number' && Number.isFinite(c.y) ? c.y : 40,
                        ...(typeof c.rotation === 'number' && Number.isFinite(c.rotation)
                          ? {rotation: Math.max(-8, Math.min(8, c.rotation))}
                          : {}),
                      };
                    })
                    .filter((x): x is CorkboardCard => x !== null)
                : [];
              const groups: CorkboardGroup[] = Array.isArray(b.groups)
                ? b.groups
                    .map((rg): CorkboardGroup | null => {
                      if (!rg || typeof rg !== 'object') return null;
                      const g = rg as Record<string, unknown>;
                      if (typeof g.id !== 'string' || !g.id) return null;
                      return {
                        id: g.id,
                        label:
                          typeof g.label === 'string' && g.label.trim()
                            ? g.label.trim().slice(0, 60)
                            : 'Group',
                        color: pickColor(g.color, 'cream'),
                        x: typeof g.x === 'number' && Number.isFinite(g.x) ? g.x : 20,
                        y: typeof g.y === 'number' && Number.isFinite(g.y) ? g.y : 20,
                        width:
                          typeof g.width === 'number' && Number.isFinite(g.width)
                            ? Math.max(220, Math.min(2600, g.width))
                            : 420,
                        height:
                          typeof g.height === 'number' && Number.isFinite(g.height)
                            ? Math.max(180, Math.min(2200, g.height))
                            : 300,
                      };
                    })
                    .filter((x): x is CorkboardGroup => x !== null)
                : [];
              const cardIds = new Set(cards.map((c) => c.id));
              const links: CorkboardLink[] = Array.isArray(b.links)
                ? b.links
                    .map((rl): CorkboardLink | null => {
                      if (!rl || typeof rl !== 'object') return null;
                      const lk = rl as Record<string, unknown>;
                      if (
                        typeof lk.id !== 'string' ||
                        typeof lk.fromCardId !== 'string' ||
                        typeof lk.toCardId !== 'string' ||
                        !cardIds.has(lk.fromCardId) ||
                        !cardIds.has(lk.toCardId) ||
                        lk.fromCardId === lk.toCardId
                      ) {
                        return null;
                      }
                      return {
                        id: lk.id,
                        fromCardId: lk.fromCardId,
                        toCardId: lk.toCardId,
                        ...(typeof lk.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(lk.color.trim())
                          ? {color: lk.color.trim()}
                          : {}),
                        ...(typeof lk.label === 'string' && lk.label.trim()
                          ? {label: lk.label.trim().slice(0, 60)}
                          : {}),
                      };
                    })
                    .filter((x): x is CorkboardLink => x !== null)
                : [];
              const texture =
                b.texture === 'cork' || b.texture === 'linen' || b.texture === 'dots'
                  ? b.texture
                  : undefined;
              const nowIso = new Date().toISOString();
              return {
                id: b.id,
                name:
                  typeof b.name === 'string' && b.name.trim()
                    ? b.name.trim().slice(0, 60)
                    : 'Main Board',
                cards,
                groups,
                ...(links.length > 0 ? {links} : {}),
                ...(texture ? {texture} : {}),
                createdAt: typeof b.createdAt === 'string' ? b.createdAt : nowIso,
                updatedAt: typeof b.updatedAt === 'string' ? b.updatedAt : nowIso,
              };
            })
            .filter((b): b is Corkboard => b !== null),
        }
      : {}),
    markovLists,
    savedIdeas,
    worldEntries,
    ...(worldCategories && worldCategories.length > 0 ? {worldCategories} : {}),
    writingSessions,
    ...(typeof candidate.wordGoal === 'number' &&
    Number.isFinite(candidate.wordGoal) &&
    candidate.wordGoal > 0
      ? {wordGoal: Math.round(candidate.wordGoal)}
      : {}),
    ...(typeof candidate.dailyWordGoal === 'number' &&
    Number.isFinite(candidate.dailyWordGoal) &&
    candidate.dailyWordGoal > 0
      ? {dailyWordGoal: Math.round(candidate.dailyWordGoal)}
      : {}),
    ...(typeof candidate.seriesName === 'string' && candidate.seriesName.trim()
      ? {seriesName: candidate.seriesName.trim().slice(0, 80)}
      : {}),
    ...(Array.isArray(candidate.linkedProjectIds)
      ? {
          linkedProjectIds: Array.from(
            new Set(
              candidate.linkedProjectIds.filter(
                (id): id is string => typeof id === 'string' && Boolean(id) && id !== candidate.id
              )
            )
          ),
        }
      : {}),
    ...(typeof candidate.scratchpad === 'string'
      ? {scratchpad: candidate.scratchpad.slice(0, 40000)}
      : {}),
    createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : now,
    updatedAt: typeof candidate.updatedAt === 'string' ? candidate.updatedAt : now,
  };
}

export function parseImportedState(jsonText: string): CodexState | null {
  try {
    const raw = JSON.parse(jsonText) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') return null;
    const theme = raw.theme === 'light' ? 'light' : 'dark';

    // New multi-project format
    if (Array.isArray(raw.projects)) {
      const projects = raw.projects
        .map(validateProject)
        .filter((p): p is Project => p !== null);
      const activeProjectId =
        typeof raw.activeProjectId === 'string' &&
        projects.some((p) => p.id === raw.activeProjectId)
          ? raw.activeProjectId
          : null;
      const activeProj = projects.find((p) => p.id === activeProjectId) ?? null;
      let wallpapers: CodexState['wallpapers'] = undefined;
      if (raw.wallpapers && typeof raw.wallpapers === 'object') {
        const w = raw.wallpapers as Record<string, unknown>;
        const light = sanitizeCoverUrl(w.light);
        const dark = sanitizeCoverUrl(w.dark);
        if (light || dark) {
          const opacityRaw =
            typeof w.panelOpacity === 'number' && Number.isFinite(w.panelOpacity)
              ? Math.max(20, Math.min(95, Math.round(w.panelOpacity)))
              : undefined;
          wallpapers = {
            light: light ?? '/src/assets/images/author_hub_daylight_waves_1797776130499.jpg',
            dark: dark ?? '/src/assets/images/author_hub_dark_mesh_1797773204191.jpg',
            customLight: sanitizeCoverUrl(w.customLight),
            customDark: sanitizeCoverUrl(w.customDark),
            ...(normalizeImageFrame(w.lightFrame) ? {lightFrame: normalizeImageFrame(w.lightFrame)} : {}),
            ...(normalizeImageFrame(w.darkFrame) ? {darkFrame: normalizeImageFrame(w.darkFrame)} : {}),
            ...(opacityRaw !== undefined ? {panelOpacity: opacityRaw} : {}),
            ...(typeof w.autoContrastText === 'boolean'
              ? {autoContrastText: w.autoContrastText}
              : {}),
          };
        }
      }
      return {
        theme,
        activeProjectId,
        activeFile: activeProj?.activeFile ?? null,
        nodes: activeProj?.nodes ?? [],
        projects,
        wallpapers,
      };
    }

    // Legacy single-workspace backup format: migrate seamlessly into one project
    if (Array.isArray(raw.nodes)) {
      const nodes = raw.nodes.map(validateNode).filter((n): n is CodexNode => n !== null);
      const activeFile = typeof raw.activeFile === 'string' ? raw.activeFile : null;
      const now = new Date().toISOString();
      const migrated: Project = {
        id: `project-imported-${Date.now()}`,
        title: 'Imported Book',
        subtitle: 'Restored from a previous Author Hub backup',
        category: 'General',
        status: 'Drafting',
        coverUrl: '/src/assets/images/cover_citadel_dawn_1797774738746.jpg',
        accentColor: '#3b6ea5',
        pinned: false,
        activeFile,
        nodes,
        createdAt: now,
        updatedAt: now,
      };
      return {
        theme,
        activeProjectId: null,
        activeFile: migrated.activeFile,
        nodes: migrated.nodes,
        projects: [migrated],
      };
    }

    return null;
  } catch {
    return null;
  }
}
