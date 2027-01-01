import type {
  CharacterProfile,
  MindMap,
  StoryMap,
  Timeline,
  WorldCalendar,
  WorldEntry,
} from '../types.ts';
import {extractInlineLoreLinks, type FlatNoteRef} from './storage.ts';

export type ContinuitySeverity = 'error' | 'warning' | 'info';

export type ContinuityCategory =
  | 'lifespan'
  | 'travel'
  | 'location'
  | 'links'
  | 'dates';

export interface ContinuityIssue {
  id: string;
  severity: ContinuitySeverity;
  category: ContinuityCategory;
  title: string;
  detail: string;
  targetType: 'character' | 'timeline' | 'map' | 'world' | 'note' | 'mindmap' | 'calendar';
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
  worldEntries?: WorldEntry[];
  calendars?: WorldCalendar[];
  notes?: FlatNoteRef[];
  mindMaps?: MindMap[];
}): ContinuityIssue[] {
  const {
    characters,
    timelines,
    maps,
    worldEntries = [],
    calendars = [],
    notes = [],
    mindMaps = [],
  } = params;
  const issues: ContinuityIssue[] = [];

  const charMap = new Map(characters.map((c) => [c.id, c]));
  const timelineMap = new Map(timelines.map((t) => [t.id, t]));
  const mapMap = new Map(maps.map((m) => [m.id, m]));
  const worldMap = new Map(worldEntries.map((w) => [w.id, w]));
  const noteMap = new Map(notes.map((n) => [n.id, n]));
  const calendarMap = new Map(calendars.map((c) => [c.id, c]));
  const hasCalendars = calendars.length > 0;
  const hasWorldData = worldEntries.length > 0;
  const hasNotesData = notes.length > 0;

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
      // Check timeline event missing calendar date or pointing to deleted calendar/era
      if (hasCalendars) {
        if (!ev.calendarDate) {
          issues.push({
            id: `tl-no-caldate-${tl.id}-${ev.id}`,
            severity: 'info',
            category: 'dates',
            title: `No calendar date on "${ev.title}"`,
            detail: `Event on timeline "${tl.name}"${ev.dateLabel ? ` ("${ev.dateLabel}")` : ''} is not linked to a custom calendar date yet.`,
            targetType: 'timeline',
            targetId: tl.id,
            secondaryId: ev.id,
          });
        } else {
          const cal = calendarMap.get(ev.calendarDate.calendarId);
          if (!cal) {
            issues.push({
              id: `tl-missing-cal-${tl.id}-${ev.id}`,
              severity: 'warning',
              category: 'dates',
              title: `Deleted calendar on "${ev.title}"`,
              detail: `Timeline "${tl.name}" links to a calendar that no longer exists.`,
              targetType: 'timeline',
              targetId: tl.id,
              secondaryId: ev.id,
            });
          } else if (!cal.eras.some((er) => er.id === ev.calendarDate!.eraId)) {
            issues.push({
              id: `tl-missing-era-${tl.id}-${ev.id}`,
              severity: 'warning',
              category: 'dates',
              title: `Deleted era on "${ev.title}"`,
              detail: `Date links to an era removed from calendar "${cal.name}".`,
              targetType: 'timeline',
              targetId: tl.id,
              secondaryId: ev.id,
            });
          }
        }
      }

      if (hasNotesData && ev.linkedNoteId && !noteMap.has(ev.linkedNoteId)) {
        issues.push({
          id: `tl-missing-note-${tl.id}-${ev.id}`,
          severity: 'warning',
          category: 'links',
          title: `Missing linked note on "${ev.title}"`,
          detail: `Timeline "${tl.name}" links to a chapter or note that was deleted.`,
          targetType: 'timeline',
          targetId: tl.id,
          secondaryId: ev.id,
        });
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

    // Orphaned map pins
    for (const loc of map.locations ?? []) {
      if (hasWorldData && loc.linkedWorldEntryId && !worldMap.has(loc.linkedWorldEntryId)) {
        issues.push({
          id: `map-pin-world-${map.id}-${loc.id}`,
          severity: 'warning',
          category: 'links',
          title: `Orphaned pin "${loc.name}"`,
          detail: `Pin on map "${map.name}" links to a World DB entry that was deleted.`,
          targetType: 'map',
          targetId: map.id,
        });
      }
      if (loc.linkedSubMapId && !mapMap.has(loc.linkedSubMapId)) {
        issues.push({
          id: `map-pin-submap-${map.id}-${loc.id}`,
          severity: 'warning',
          category: 'links',
          title: `Broken sub-map link on "${loc.name}"`,
          detail: `Pin on map "${map.name}" points to a nested sub-map that was deleted.`,
          targetType: 'map',
          targetId: map.id,
        });
      }
      if (hasNotesData && loc.linkedNoteIds && loc.linkedNoteIds.length > 0) {
        const missingNoteCount = loc.linkedNoteIds.filter((nid) => !noteMap.has(nid)).length;
        if (missingNoteCount > 0) {
          issues.push({
            id: `map-pin-note-${map.id}-${loc.id}`,
            severity: 'warning',
            category: 'links',
            title: `Deleted note link on pin "${loc.name}"`,
            detail: `${missingNoteCount} linked note${missingNoteCount === 1 ? '' : 's'} on map "${map.name}" no longer exist.`,
            targetType: 'map',
            targetId: map.id,
          });
        }
      }
    }

    // Broken Map -> Calendar ref
    if (hasCalendars && map.calendarId && !calendarMap.has(map.calendarId)) {
      issues.push({
        id: `map-missing-cal-${map.id}`,
        severity: 'warning',
        category: 'dates',
        title: `Missing calendar on map "${map.name}"`,
        detail: `This map is linked to a custom calendar that was deleted.`,
        targetType: 'map',
        targetId: map.id,
      });
    }

    // Broken MapEvent -> TimelineEvent / World / Note / Calendar links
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
      if (hasWorldData && me.linkedWorldEntryId && !worldMap.has(me.linkedWorldEntryId)) {
        issues.push({
          id: `map-ev-world-${map.id}-${me.id}`,
          severity: 'warning',
          category: 'links',
          title: `Deleted world entry on map event "${me.title}"`,
          detail: `Map event on "${map.name}" references a deleted World DB entry.`,
          targetType: 'map',
          targetId: map.id,
        });
      }
      if (hasNotesData && me.linkedNoteIds && me.linkedNoteIds.length > 0) {
        const missingCount = me.linkedNoteIds.filter((nid) => !noteMap.has(nid)).length;
        if (missingCount > 0) {
          issues.push({
            id: `map-ev-note-${map.id}-${me.id}`,
            severity: 'warning',
            category: 'links',
            title: `Deleted note link on map event "${me.title}"`,
            detail: `${missingCount} linked note${missingCount === 1 ? '' : 's'} on map "${map.name}" no longer exist.`,
            targetType: 'map',
            targetId: map.id,
          });
        }
      }
      if (hasCalendars && me.calendarDate && !calendarMap.has(me.calendarDate.calendarId)) {
        issues.push({
          id: `map-ev-cal-${map.id}-${me.id}`,
          severity: 'warning',
          category: 'dates',
          title: `Deleted calendar on map event "${me.title}"`,
          detail: `Map event on "${map.name}" points to a deleted custom calendar.`,
          targetType: 'map',
          targetId: map.id,
        });
      }
    }
  }

  // 3. Characters: missing death date nudge, broken manual links, deleted calendar refs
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
    if (hasCalendars && ch.birthCalendarDate && !calendarMap.has(ch.birthCalendarDate.calendarId)) {
      issues.push({
        id: `char-birth-cal-${ch.id}`,
        severity: 'warning',
        category: 'dates',
        title: `Deleted birth calendar on ${ch.name}`,
        detail: 'Character birthday points to a custom calendar that was deleted.',
        targetType: 'character',
        targetId: ch.id,
      });
    }
    if (hasCalendars && ch.deathCalendarDate && !calendarMap.has(ch.deathCalendarDate.calendarId)) {
      issues.push({
        id: `char-death-cal-${ch.id}`,
        severity: 'warning',
        category: 'dates',
        title: `Deleted death calendar on ${ch.name}`,
        detail: 'Character death date points to a custom calendar that was deleted.',
        targetType: 'character',
        targetId: ch.id,
      });
    }
    for (const lnk of ch.links ?? []) {
      const missing =
        (lnk.targetType === 'character' && !charMap.has(lnk.targetId)) ||
        (lnk.targetType === 'timeline' && !timelineMap.has(lnk.targetId)) ||
        (lnk.targetType === 'map' && !mapMap.has(lnk.targetId)) ||
        (lnk.targetType === 'note' && hasNotesData && !noteMap.has(lnk.targetId));
      if (missing) {
        issues.push({
          id: `char-broken-link-${ch.id}-${lnk.id}`,
          severity: 'warning',
          category: 'links',
          title: `Broken link on ${ch.name}`,
          detail: `Link "${lnk.label || lnk.targetType}" points to a deleted ${lnk.targetType}.`,
          targetType: 'character',
          targetId: ch.id,
        });
      }
    }
  }

  // 4. Notes: broken inline lore links & manual note/world links
  const mindMapMap = new Map(mindMaps.map((mm) => [mm.id, mm]));
  for (const n of notes) {
    const manualNotes = n.node.linkedNoteIds ?? [];
    for (const nid of manualNotes) {
      if (!noteMap.has(nid)) {
        issues.push({
          id: `note-manual-note-${n.id}-${nid}`,
          severity: 'warning',
          category: 'links',
          title: `Broken note link in "${n.name}"`,
          detail: 'A manually linked chapter or note was deleted.',
          targetType: 'note',
          targetId: n.id,
        });
        break;
      }
    }
    if (hasWorldData) {
      for (const wid of n.node.linkedWorldEntryIds ?? []) {
        if (!worldMap.has(wid)) {
          issues.push({
            id: `note-manual-world-${n.id}-${wid}`,
            severity: 'warning',
            category: 'links',
            title: `Broken lore link in "${n.name}"`,
            detail: 'A manually linked World DB entry was deleted.',
            targetType: 'note',
            targetId: n.id,
          });
          break;
        }
      }
    }
    const inlineLinks = extractInlineLoreLinks(n.node.content || '');
    for (const lnk of inlineLinks) {
      let broken = false;
      if (lnk.type === 'note' && !noteMap.has(lnk.id)) broken = true;
      else if (lnk.type === 'character' && !charMap.has(lnk.id)) broken = true;
      else if (lnk.type === 'world' && hasWorldData && !worldMap.has(lnk.id)) broken = true;
      else if (lnk.type === 'map' && !mapMap.has(lnk.id)) broken = true;
      else if (lnk.type === 'pin') {
        const m = mapMap.get(lnk.id);
        if (!m || (lnk.subId && !m.locations.some((l) => l.id === lnk.subId))) broken = true;
      } else if (lnk.type === 'timeline' && !timelineMap.has(lnk.id)) broken = true;
      else if (lnk.type === 'event') {
        const tl = timelineMap.get(lnk.id);
        if (!tl || (lnk.subId && !tl.events.some((e) => e.id === lnk.subId))) broken = true;
      } else if (lnk.type === 'mindmap' && mindMaps.length > 0 && !mindMapMap.has(lnk.id)) {
        broken = true;
      }
      if (broken) {
        issues.push({
          id: `note-inline-${n.id}-${lnk.type}-${lnk.id}-${lnk.subId ?? ''}`,
          severity: 'warning',
          category: 'links',
          title: `Broken @${lnk.type} link in "${n.name}"`,
          detail: `An inline lore link inside "${n.name}" points to a deleted ${lnk.type}.`,
          targetType: 'note',
          targetId: n.id,
        });
      }
    }
  }

  // 5. Mind Map broken node references
  for (const mm of mindMaps) {
    for (const node of mm.nodes ?? []) {
      if (node.linkedCharacterId && !charMap.has(node.linkedCharacterId)) {
        issues.push({
          id: `mm-char-${mm.id}-${node.id}`,
          severity: 'warning',
          category: 'links',
          title: `Broken character link on "${node.label}"`,
          detail: `Mind map "${mm.name}" links a node to a deleted character.`,
          targetType: 'mindmap',
          targetId: mm.id,
        });
      }
      if (hasWorldData && node.linkedWorldEntryId && !worldMap.has(node.linkedWorldEntryId)) {
        issues.push({
          id: `mm-world-${mm.id}-${node.id}`,
          severity: 'warning',
          category: 'links',
          title: `Broken lore link on "${node.label}"`,
          detail: `Mind map "${mm.name}" links a node to a deleted World DB entry.`,
          targetType: 'mindmap',
          targetId: mm.id,
        });
      }
      if (node.linkedTimelineId && !timelineMap.has(node.linkedTimelineId)) {
        issues.push({
          id: `mm-tl-${mm.id}-${node.id}`,
          severity: 'warning',
          category: 'links',
          title: `Broken timeline link on "${node.label}"`,
          detail: `Mind map "${mm.name}" links a node to a deleted timeline.`,
          targetType: 'mindmap',
          targetId: mm.id,
        });
      }
    }
  }

  const weight: Record<ContinuitySeverity, number> = {error: 0, warning: 1, info: 2};
  return issues.sort((a, b) => weight[a.severity] - weight[b.severity]);
}
