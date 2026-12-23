import type {MapEvent, StoryMap} from '../types.ts';

/**
 * Parse a signed integer year out of a freeform timeline date label
 * (e.g. "1420 AC", "Year -300", "450 BCE", "312").
 */
export function parseYearFromDateLabel(label?: string): number | null {
  if (!label) return null;
  const trimmed = label.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/(-?\d{1,6})/);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;
  if (num > 0 && /\b(bc|bce|before)\b/i.test(trimmed)) return -Math.round(num);
  return Math.round(num);
}

/**
 * Format a map event's year + optional era label into a clean Timeline dateLabel.
 */
export function formatMapEventDateLabel(
  ev: Pick<MapEvent, 'year' | 'yearOffset'>,
  map?: Pick<StoryMap, 'eraBeforeLabel' | 'eraAfterLabel'>
): string {
  const before = map?.eraBeforeLabel?.trim() || 'BCE';
  const after = map?.eraAfterLabel?.trim() || '';
  const absYr = Math.abs(Math.round(ev.year));
  const era = ev.year < 0 ? ` ${before}` : after ? ` ${after}` : '';
  const pct = ev.yearOffset && ev.yearOffset > 0 ? ` (${Math.round(ev.yearOffset * 100)}%)` : '';
  return `${absYr}${era}${pct}`;
}
