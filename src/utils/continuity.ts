import type {CharacterProfile, StoryMap, Timeline} from '../types.ts';

export type ContinuitySeverity = 'error' | 'warning' | 'info';

export type ContinuityCategory =
  | 'lifespan'
  | 'travel'
  | 'location'
  | 'links';

export interface ContinuityIssue {
  id: string;
  severity: ContinuitySeverity;
  category: ContinuityCategory;
  title: string;
  detail: string;
  targetType: 'character' | 'timeline' | 'map';
  targetId: string;
  secondaryId?: string;
}

/**
 * Parse a loose fantasy/historical year string into a signed number.
 * Supports examples like: "-400", "400 BC", "120 BCE", "350 AD", "Year 1024", "1024.5", "0042".
 */
export function parseLooseYear(raw?: string): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isNegativeEra = /\b(bc|bce|bf|before|b\.c\.?)\b/i.test(trimmed);
  const match = trimmed.match(/([+-]?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;
  if (isNegativeEra && num > 0) return -num;
  return num;
}

function isLikelyDeceased(char: CharacterProfile): boolean {
  const s = (char.status ?? '').toLowerCase();
  return /\b(dead|deceased|killed|slain|fallen|executed|perished)\b/.test(s);
}

function hasMagicTravelHint(text: string): boolean {
  return /\b(teleport|portal|warp|magic|spell|dragon|airship|griffin|griffon|pegasus|blink|gate|wyvern|flight|fly)\b/i.test(
    text
  );
}

function pathTravelerIds(path: StoryMap['paths'][number]): string[] {
  if (path.travelerIds && path.travelerIds.length > 0) return path.travelerIds;
  return path.characterId ? [path.characterId] : [];
}

function formatYearShort(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

export function runContinuityChecks(params: {
  characters: CharacterProfile[];
  timelines: Timeline[];
  maps: StoryMap[];
}): ContinuityIssue[] {
  const {characters, timelines, maps} = params;
  const issues: ContinuityIssue[] = [];

  const charMap = new Map(characters.map((c) => [c.id, c]));
  const timelineMap = new Map(timelines.map((t) => [t.id, t]));
  const mapMap = new Map(maps.map((m) => [m.id, m]));

  // 1. Timeline lifespan & broken reference checks
  for (const tl of timelines) {
    const eventIds = new Set(tl.events.map((e) => e.id));
    for (const ev of tl.events) {
      const evYear = parseLooseYear(ev.dateLabel);

      for (const cid of ev.characterIds) {
        const ch = charMap.get(cid);
        if (!ch) {
          issues.push({
            id: `tl-missing-char-${tl.id}-${ev.id}-${cid}`,
            severity: 'info',
            category: 'links',
            title: `Missing character on "${ev.title}"`,
            detail: `Timeline "${tl.name}" references a character that was deleted.`,
            targetType: 'timeline',
            targetId: tl.id,
            secondaryId: ev.id,
          });
          continue;
        }
        if (evYear !== null) {
          const birth = parseLooseYear(ch.birthDate);
          const death = parseLooseYear(ch.deathDate);
          if (birth !== null && evYear < birth) {
            issues.push({
              id: `tl-birth-${ev.id}-${ch.id}`,
              severity: 'error',
              category: 'lifespan',
              title: `${ch.name} appears before birth`,
              detail: `"${ev.title}" is dated ${ev.dateLabel} (parsed ${formatYearShort(evYear)}), before ${ch.name}'s birth (${ch.birthDate}).`,
              targetType: 'timeline',
              targetId: tl.id,
              secondaryId: ev.id,
            });
          }
          if (death !== null && evYear > death) {
            issues.push({
              id: `tl-death-${ev.id}-${ch.id}`,
              severity: 'error',
              category: 'lifespan',
              title: `${ch.name} appears after death`,
              detail: `"${ev.title}" is dated ${ev.dateLabel} (parsed ${formatYearShort(evYear)}), after ${ch.name}'s death (${ch.deathDate}).`,
              targetType: 'timeline',
              targetId: tl.id,
              secondaryId: ev.id,
            });
          }
        }
      }

      // Check broken connectedEventIds
      for (const linkedId of ev.connectedEventIds) {
        if (!eventIds.has(linkedId)) {
          issues.push({
            id: `tl-broken-conn-${tl.id}-${ev.id}-${linkedId}`,
            severity: 'info',
            category: 'links',
            title: `Broken event connection on "${ev.title}"`,
            detail: `One linked event on timeline "${tl.name}" no longer exists.`,
            targetType: 'timeline',
            targetId: tl.id,
            secondaryId: ev.id,
          });
          break;
        }
      }

      // Check broken map link on timeline event
      if (ev.linkedMapId) {
        const targetMap = mapMap.get(ev.linkedMapId);
        if (!targetMap) {
          issues.push({
            id: `tl-broken-map-${tl.id}-${ev.id}`,
            severity: 'warning',
            category: 'links',
            title: `Broken map link on "${ev.title}"`,
            detail: `Timeline "${tl.name}" links to a map that was deleted.`,
            targetType: 'timeline',
            targetId: tl.id,
            secondaryId: ev.id,
          });
        } else if (
          ev.linkedMapEventId &&
          !(targetMap.events ?? []).some((me) => me.id === ev.linkedMapEventId)
        ) {
          issues.push({
            id: `tl-broken-mapev-${tl.id}-${ev.id}`,
            severity: 'warning',
            category: 'links',
            title: `Missing map event for "${ev.title}"`,
            detail: `Linked map event no longer exists on map "${targetMap.name}".`,
            targetType: 'timeline',
            targetId: tl.id,
            secondaryId: ev.id,
          });
        }
      }
    }
  }

  // 2. Map lifespan, impossible travel speed, simultaneous distant positions, & broken links
  for (const map of maps) {
    const scaleW = map.scaleWidth ?? 1000;
    const unit = map.scaleUnit ?? 'mi';
    // Approximate daily speed ceiling for non-magical medieval/fantasy transport (~120 mi/day or ~193 km/day)
    const fastDayLimit = unit === 'km' ? 195 : 120;

    // Collect character positions with exact timestamps to detect bilocation
    const positionedEntries: Array<{
      charId: string;
      time: number;
      x: number;
      y: number;
      label: string;
    }> = [];

    for (const path of map.paths) {
      const travelers = pathTravelerIds(path);
      const magicPath = hasMagicTravelHint(`${path.name} ${path.notes ?? ''}`);

      for (let i = 0; i < path.points.length; i++) {
        const pt = path.points[i];
        const ptTime = pt.year !== undefined ? pt.year + (pt.yearOffset ?? 0) : null;

        if (ptTime !== null) {
          for (const cid of travelers) {
            const ch = charMap.get(cid);
            if (!ch) continue;

            positionedEntries.push({
              charId: cid,
              time: ptTime,
              x: pt.x,
              y: pt.y,
              label: `${path.name}${pt.label ? ` (${pt.label})` : ''}`,
            });

            const birth = parseLooseYear(ch.birthDate);
            const death = parseLooseYear(ch.deathDate);
            if (birth !== null && ptTime < birth) {
              issues.push({
                id: `map-birth-${map.id}-${path.id}-${i}-${ch.id}`,
                severity: 'error',
                category: 'lifespan',
                title: `${ch.name} travels before birth`,
                detail: `On map "${map.name}", path "${path.name}" places ${ch.name} at year ${formatYearShort(ptTime)}, before birth (${ch.birthDate}).`,
                targetType: 'map',
                targetId: map.id,
              });
            }
            if (death !== null && ptTime > death) {
              issues.push({
                id: `map-death-${map.id}-${path.id}-${i}-${ch.id}`,
                severity: 'error',
                category: 'lifespan',
                title: `${ch.name} travels after death`,
                detail: `On map "${map.name}", path "${path.name}" places ${ch.name} at year ${formatYearShort(ptTime)}, after death (${ch.deathDate}).`,
                targetType: 'map',
                targetId: map.id,
              });
            }
          }
        }

        // Check leg travel speed if both waypoints have timestamps and scaleWidth is defined
        if (i > 0 && !magicPath && map.scaleWidth) {
          const prev = path.points[i - 1];
          if (prev.year !== undefined && pt.year !== undefined) {
            const t1 = prev.year + (prev.yearOffset ?? 0);
            const t2 = pt.year + (pt.yearOffset ?? 0);
            const dtYears = t2 - t1;
            const dx = ((pt.x - prev.x) / 100) * scaleW;
            const dy = ((pt.y - prev.y) / 100) * (scaleW * 0.65);
            const dist = Math.hypot(dx, dy);

            if (dtYears < 0) {
              issues.push({
                id: `map-backtime-${map.id}-${path.id}-${i}`,
                severity: 'warning',
                category: 'travel',
                title: `Time goes backward on "${path.name}"`,
                detail: `Stop ${i + 1} (${formatYearShort(t2)}) is earlier than stop ${i} (${formatYearShort(t1)}) on map "${map.name}".`,
                targetType: 'map',
                targetId: map.id,
              });
            } else if (dist > (unit === 'km' ? 80 : 50)) {
              const dtDays = dtYears * 365.25;
              if (dtDays <= 0.01) {
                issues.push({
                  id: `map-instant-${map.id}-${path.id}-${i}`,
                  severity: 'warning',
                  category: 'travel',
                  title: `Instant jump on "${path.name}"`,
                  detail: `Travels ~${Math.round(dist).toLocaleString()} ${unit} with zero elapsed time between stops ${i} and ${i + 1} (add "teleport" or "portal" in notes to silence).`,
                  targetType: 'map',
                  targetId: map.id,
                });
              } else {
                const perDay = dist / dtDays;
                if (perDay > fastDayLimit) {
                  issues.push({
                    id: `map-speed-${map.id}-${path.id}-${i}`,
                    severity: 'warning',
                    category: 'travel',
                    title: `Very fast travel on "${path.name}"`,
                    detail: `~${Math.round(dist).toLocaleString()} ${unit} in ${dtDays < 2 ? `${Math.max(1, Math.round(dtDays * 24))} hrs` : `${Math.round(dtDays)} days`} (~${Math.round(perDay)} ${unit}/day) on "${map.name}".`,
                    targetType: 'map',
                    targetId: map.id,
                  });
                }
              }
            }
          }
        }
      }
    }

    // Simultaneous distant presence on the same map
    const byChar = new Map<string, typeof positionedEntries>();
    for (const item of positionedEntries) {
      const arr = byChar.get(item.charId) ?? [];
      arr.push(item);
      byChar.set(item.charId, arr);
    }
    for (const [cid, arr] of byChar.entries()) {
      const ch = charMap.get(cid);
      if (!ch || arr.length < 2) continue;
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          const a = arr[i];
          const b = arr[j];
          if (Math.abs(a.time - b.time) < 0.002) {
            const pctDist = Math.hypot(a.x - b.x, a.y - b.y);
            if (pctDist > 12 && a.label !== b.label) {
              issues.push({
                id: `map-biloc-${map.id}-${cid}-${i}-${j}`,
                severity: 'error',
                category: 'location',
                title: `${ch.name} is in two places at once`,
                detail: `Around year ${formatYearShort(a.time)} on "${map.name}": "${a.label}" and "${b.label}".`,
                targetType: 'map',
                targetId: map.id,
              });
              break;
            }
          }
        }
      }
    }

    // Broken MapEvent -> TimelineEvent links
    for (const me of map.events ?? []) {
      if (me.linkedTimelineId) {
        const tl = timelineMap.get(me.linkedTimelineId);
        if (!tl) {
          issues.push({
            id: `map-ev-tl-${map.id}-${me.id}`,
            severity: 'warning',
            category: 'links',
            title: `Broken timeline link on "${me.title}"`,
            detail: `Map event on "${map.name}" links to a timeline that was deleted.`,
            targetType: 'map',
            targetId: map.id,
          });
        } else if (
          me.linkedTimelineEventId &&
          !tl.events.some((e) => e.id === me.linkedTimelineEventId)
        ) {
          issues.push({
            id: `map-ev-ev-${map.id}-${me.id}`,
            severity: 'warning',
            category: 'links',
            title: `Missing timeline event for "${me.title}"`,
            detail: `Map event on "${map.name}" links to an event deleted from "${tl.name}".`,
            targetType: 'map',
            targetId: map.id,
          });
        }
      }
    }
  }

  // 3. Gentle nudge for characters marked Dead with no deathDate (helps lifespan checks work)
  for (const ch of characters) {
    if (isLikelyDeceased(ch) && !ch.deathDate?.trim()) {
      issues.push({
        id: `char-dead-nodate-${ch.id}`,
        severity: 'info',
        category: 'lifespan',
        title: `${ch.name} is marked deceased without a death year`,
        detail: 'Add a death date in their character profile to enable timeline & map paradox checks.',
        targetType: 'character',
        targetId: ch.id,
      });
    }
  }

  const weight: Record<ContinuitySeverity, number> = {error: 0, warning: 1, info: 2};
  return issues.sort((a, b) => weight[a.severity] - weight[b.severity]);
}
