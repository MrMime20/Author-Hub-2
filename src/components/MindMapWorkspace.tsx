import {memo, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  Crosshair,
  Download,
  ExternalLink,
  FlaskConical,
  GitBranch,
  GripVertical,
  Link2,
  Maximize2,
  Minus,
  Palette,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Redo2,
  Share2,
  Sparkles,
  Trash2,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterProfile,
  MindMap,
  MindMapCategory,
  MindMapEdge,
  MindMapEdgeStyle,
  MindMapNode,
  Timeline,
  WorldEntry,
} from '../types.ts';
import {generateId} from '../utils/storage.ts';
import {CharacterAvatar} from './CharacterAvatar.tsx';

interface MindMapWorkspaceProps {
  mindMaps: MindMap[];
  activeMindMapId: string | null;
  characters: CharacterProfile[];
  timelines: Timeline[];
  worldEntries?: WorldEntry[];
  onSelectMindMap: (id: string) => void;
  onChangeMindMaps: (next: MindMap[]) => void;
  onCreateMindMap: (name: string) => void;
  onDeleteMindMap: (map: MindMap) => void;
  onOpenCharacter: (characterId: string) => void;
  onOpenTimelineEvent: (timelineId: string, eventId: string) => void;
  onOpenWorldEntry?: (entryId: string) => void;
  onNotice: (text: string, tone?: 'info' | 'error') => void;
}

const COLOR_SWATCHES = [
  '#0071e3',
  '#c74b7b',
  '#2e6a50',
  '#7c4a9c',
  '#b8761b',
  '#dc2626',
  '#0891b2',
  '#64748b',
];

const EDGE_STYLE_OPTIONS: {id: MindMapEdgeStyle; label: string}[] = [
  {id: 'solid', label: 'Solid'},
  {id: 'dashed', label: 'Dashed'},
  {id: 'dotted', label: 'Dotted'},
  {id: 'bold', label: 'Bold'},
  {id: 'arrow', label: 'Arrow'},
];

const NODE_HALF_W = 108;
const NODE_HALF_H = 26;

function estimateNodeHalfH(label: string, hasAvatar = false): number {
  const clean = (label || '').trim();
  if (!clean) return NODE_HALF_H;
  // Approximate wrap width inside w-[216px] minus grip/icon/pin/connect buttons (~122px or ~108px with avatar)
  const charsPerLine = hasAvatar ? 15 : 17;
  const words = clean.split(/\s+/);
  let lines = 1;
  let lineLen = 0;
  for (const w of words) {
    if (lineLen === 0) {
      if (w.length > charsPerLine) {
        lines += Math.floor((w.length - 1) / charsPerLine);
        lineLen = w.length % charsPerLine || charsPerLine;
      } else {
        lineLen = w.length;
      }
    } else if (lineLen + 1 + w.length <= charsPerLine) {
      lineLen += 1 + w.length;
    } else {
      lines += 1;
      if (w.length > charsPerLine) {
        lines += Math.floor((w.length - 1) / charsPerLine);
        lineLen = w.length % charsPerLine || charsPerLine;
      } else {
        lineLen = w.length;
      }
    }
  }
  const height = Math.max(52, lines * 16 + 22);
  return Math.ceil(height / 2);
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const clean = (text || '').trim();
  if (!clean) return [''];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  const pushLongWord = (word: string) => {
    let chunk = '';
    for (const ch of word) {
      const next = chunk + ch;
      if (ctx.measureText(next).width > maxW && chunk.length > 0) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk = next;
      }
    }
    current = chunk;
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxW) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width > maxW) {
        pushLongWord(word);
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

interface Point2D {
  x: number;
  y: number;
}

function edgeDashArray(style: MindMapEdgeStyle): string | undefined {
  if (style === 'dashed') return '8 6';
  if (style === 'dotted') return '2 6';
  return undefined;
}

interface NodeBox {
  halfW: number;
  halfH: number;
}

function quadBezierPoint(
  p0: Point2D,
  cp: Point2D,
  p2: Point2D,
  t: number
): Point2D {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * cp.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * cp.y + t * t * p2.y,
  };
}

function quadBezierTangent(
  p0: Point2D,
  cp: Point2D,
  p2: Point2D,
  t: number
): Point2D {
  const mt = 1 - t;
  return {
    x: 2 * mt * (cp.x - p0.x) + 2 * t * (p2.x - cp.x),
    y: 2 * mt * (cp.y - p0.y) + 2 * t * (p2.y - cp.y),
  };
}

/**
 * Signed distance test for a rounded-rect card boundary centered at (cx, cy)
 * with half-extents (halfW, halfH) and corner radius r.
 * Returns true if (px, py) lies strictly inside the card boundary.
 */
function isInsideRoundedRect(
  px: number,
  py: number,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  radius = 16
): boolean {
  const r = Math.min(radius, halfW, halfH);
  const dx = Math.abs(px - cx);
  const dy = Math.abs(py - cy);
  if (dx >= halfW || dy >= halfH) return false;
  if (dx <= halfW - r || dy <= halfH - r) return true;
  const cxDist = dx - (halfW - r);
  const cyDist = dy - (halfH - r);
  return cxDist * cxDist + cyDist * cyDist < r * r;
}

/**
 * Finds the exact curve parameter t in [0, 1] where a quadratic Bezier leaves
 * the source card (fromEnd=false) or enters the target card (fromEnd=true).
 */
function findBezierRectBoundaryT(
  p0: Point2D,
  cp: Point2D,
  p2: Point2D,
  center: Point2D,
  halfW: number,
  halfH: number,
  fromEnd: boolean
): number {
  const samples = 24;
  if (fromEnd) {
    // March backward from target center (t=1) until we exit the card rect
    let insideT = 1;
    let outsideT = -1;
    for (let i = 1; i <= samples; i++) {
      const t = 1 - i / samples;
      const pt = quadBezierPoint(p0, cp, p2, t);
      if (isInsideRoundedRect(pt.x, pt.y, center.x, center.y, halfW, halfH)) {
        insideT = t;
      } else {
        outsideT = t;
        break;
      }
    }
    if (outsideT < 0) return 0; // Entire curve stays inside target rect
    let lo = outsideT;
    let hi = insideT;
    for (let iter = 0; iter < 14; iter++) {
      const mid = (lo + hi) * 0.5;
      const pt = quadBezierPoint(p0, cp, p2, mid);
      if (isInsideRoundedRect(pt.x, pt.y, center.x, center.y, halfW, halfH)) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return lo;
  }
  // March forward from source center (t=0) until we exit the card rect
  let insideT = 0;
  let outsideT = -1;
  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    const pt = quadBezierPoint(p0, cp, p2, t);
    if (isInsideRoundedRect(pt.x, pt.y, center.x, center.y, halfW, halfH)) {
      insideT = t;
    } else {
      outsideT = t;
      break;
    }
  }
  if (outsideT < 0) return 1;
  let lo = insideT;
  let hi = outsideT;
  for (let iter = 0; iter < 14; iter++) {
    const mid = (lo + hi) * 0.5;
    const pt = quadBezierPoint(p0, cp, p2, mid);
    if (isInsideRoundedRect(pt.x, pt.y, center.x, center.y, halfW, halfH)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return hi;
}

/**
 * Splits a quadratic Bezier P0-CP-P2 onto sub-interval [tStart, tEnd] using De Casteljau
 * so the clipped curve follows the exact same geometry with endpoints flush on card borders.
 */
function sliceQuadBezier(
  p0: Point2D,
  cp: Point2D,
  p2: Point2D,
  tStart: number,
  tEnd: number
): {p0: Point2D; cp: Point2D; p2: Point2D} {
  const lerp = (a: Point2D, b: Point2D, t: number): Point2D => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  });
  // First restrict to [0, tEnd]
  const s0 = p0;
  const s1 = lerp(p0, cp, tEnd);
  const s2 = quadBezierPoint(p0, cp, p2, tEnd);
  if (tEnd <= 1e-6) {
    return {p0: s0, cp: s0, p2: s0};
  }
  // Then restrict [0, tEnd] to [u, 1] where u = tStart / tEnd
  const u = Math.max(0, Math.min(1, tStart / tEnd));
  const r0 = quadBezierPoint(s0, s1, s2, u);
  const r1 = lerp(s1, s2, u);
  return {p0: r0, cp: r1, p2: s2};
}

function orient2D(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function segmentsProperlyIntersect(a: Point2D, b: Point2D, c: Point2D, d: Point2D): boolean {
  // Fast AABB rejection before computing orientations
  if (
    Math.max(a.x, b.x) <= Math.min(c.x, d.x) ||
    Math.max(c.x, d.x) <= Math.min(a.x, b.x) ||
    Math.max(a.y, b.y) <= Math.min(c.y, d.y) ||
    Math.max(c.y, d.y) <= Math.min(a.y, b.y)
  ) {
    return false;
  }
  const o1 = orient2D(a.x, a.y, b.x, b.y, c.x, c.y);
  const o2 = orient2D(a.x, a.y, b.x, b.y, d.x, d.y);
  const o3 = orient2D(c.x, c.y, d.x, d.y, a.x, a.y);
  const o4 = orient2D(c.x, c.y, d.x, d.y, b.x, b.y);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

function countEdgeCrossings(posMap: Map<string, Point2D>, edges: MindMapEdge[]): number {
  let crossings = 0;
  for (let i = 0; i < edges.length; i++) {
    const e1 = edges[i];
    const a = posMap.get(e1.fromId);
    const b = posMap.get(e1.toId);
    if (!a || !b) continue;
    for (let j = i + 1; j < edges.length; j++) {
      const e2 = edges[j];
      if (
        e1.fromId === e2.fromId ||
        e1.fromId === e2.toId ||
        e1.toId === e2.fromId ||
        e1.toId === e2.toId
      ) {
        continue;
      }
      const c = posMap.get(e2.fromId);
      const d = posMap.get(e2.toId);
      if (!c || !d) continue;
      if (segmentsProperlyIntersect(a, b, c, d)) {
        crossings++;
      }
    }
  }
  return crossings;
}

function countCrossingsForPair(
  aId: string,
  bId: string,
  posMap: Map<string, Point2D>,
  edges: MindMapEdge[],
  incidentSet: Set<number>
): number {
  let crossings = 0;
  incidentSet.forEach((idx) => {
    const e1 = edges[idx];
    const p1 = posMap.get(e1.fromId);
    const p2 = posMap.get(e1.toId);
    if (!p1 || !p2) return;
    for (let j = 0; j < edges.length; j++) {
      if (j === idx) continue;
      if (incidentSet.has(j) && j < idx) continue; // count pairs among incident edges once
      const e2 = edges[j];
      if (
        e1.fromId === e2.fromId ||
        e1.fromId === e2.toId ||
        e1.toId === e2.fromId ||
        e1.toId === e2.toId
      ) {
        continue;
      }
      const p3 = posMap.get(e2.fromId);
      const p4 = posMap.get(e2.toId);
      if (!p3 || !p4) continue;
      if (segmentsProperlyIntersect(p1, p2, p3, p4)) {
        crossings++;
      }
    }
  });
  void aId;
  void bId;
  return crossings;
}

function sumEdgeLengthSq(posMap: Map<string, Point2D>, edges: MindMapEdge[]): number {
  let total = 0;
  for (const e of edges) {
    const a = posMap.get(e.fromId);
    const b = posMap.get(e.toId);
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    total += dx * dx + dy * dy;
  }
  return total;
}

function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): {dist: number; t: number; cross: number} {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-4) {
    return {dist: Math.hypot(px - ax, py - ay), t: 0, cross: 0};
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const cx = ax + vx * t;
  const cy = ay + vy * t;
  const cross = vx * (py - ay) - vy * (px - ax);
  return {dist: Math.hypot(px - cx, py - cy), t, cross};
}

interface EdgeCurveGeom {
  d: string;
  labelX: number;
  labelY: number;
  endX: number;
  endY: number;
  endAngle: number;
}

function getNodeBox(
  node: MindMapNode,
  measuredBoxes?: Map<string, NodeBox>
): NodeBox {
  const measured = measuredBoxes?.get(node.id);
  if (measured && measured.halfW > 10 && measured.halfH > 10) {
    return measured;
  }
  return {
    halfW: NODE_HALF_W,
    halfH: estimateNodeHalfH(node.label, Boolean(node.linkedCharacterId)),
  };
}

function computeAllEdgeCurves(
  nodes: MindMapNode[],
  edges: MindMapEdge[],
  posMap: Map<string, Point2D>,
  measuredBoxes?: Map<string, NodeBox>
): Map<string, EdgeCurveGeom> {
  const result = new Map<string, EdgeCurveGeom>();
  const baseClearX = NODE_HALF_W + 24;
  const baseClearY = NODE_HALF_H + 22;

  const nodeBoxMap = new Map<string, NodeBox>();
  const nodePts: {id: string; x: number; y: number; halfW: number; halfH: number}[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const box = getNodeBox(n, measuredBoxes);
    nodeBoxMap.set(n.id, box);
    const p = posMap.get(n.id);
    if (p) nodePts.push({id: n.id, x: p.x, y: p.y, halfW: box.halfW, halfH: box.halfH});
  }

  const edgeMeta: {
    edge: MindMapEdge;
    from: Point2D;
    to: Point2D;
    midX: number;
    midY: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  }[] = [];

  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    const from = posMap.get(edge.fromId);
    const to = posMap.get(edge.toId);
    if (!from || !to) continue;
    edgeMeta.push({
      edge,
      from,
      to,
      midX: (from.x + to.x) * 0.5,
      midY: (from.y + to.y) * 0.5,
      minX: Math.min(from.x, to.x) - baseClearX,
      maxX: Math.max(from.x, to.x) + baseClearX,
      minY: Math.min(from.y, to.y) - baseClearY - 30,
      maxY: Math.max(from.y, to.y) + baseClearY + 30,
    });
  }

  for (let i = 0; i < edgeMeta.length; i++) {
    const {edge, from, to, midX, midY, minX, maxX, minY, maxY} = edgeMeta[i];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) {
      result.set(edge.id, {
        d: `M ${from.x} ${from.y} L ${to.x} ${to.y}`,
        labelX: from.x,
        labelY: from.y,
        endX: to.x,
        endY: to.y,
        endAngle: 0,
      });
      continue;
    }

    const nx = -dy / dist;
    const ny = dx / dist;
    let maxPush = 0;

    // Bend smoothly away from any non-endpoint node cards close to this segment (AABB-pruned)
    for (let j = 0; j < nodePts.length; j++) {
      const np = nodePts[j];
      if (np.id === edge.fromId || np.id === edge.toId) continue;
      if (np.x < minX || np.x > maxX || np.y < minY || np.y > maxY) continue;
      const localClearX = np.halfW + 24;
      const localClearY = np.halfH + 20;
      const localProjHalf = Math.abs(nx) * localClearX + Math.abs(ny) * localClearY;
      const info = pointToSegmentDistance(np.x, np.y, from.x, from.y, to.x, to.y);
      if (info.t <= 0.06 || info.t >= 0.94) continue;
      if (info.dist < localProjHalf) {
        const penetration = localProjHalf - info.dist;
        const sign = info.cross >= 0 ? -1 : 1;
        const push = sign * (penetration * 1.9 + 28);
        if (Math.abs(push) > Math.abs(maxPush)) {
          maxPush = push;
        }
      }
    }

    let bend = maxPush;

    // Gently separate edges whose midpoints sit close to one another
    if (bend === 0) {
      let closeCount = 0;
      let earlierClose = 0;
      for (let j = 0; j < edgeMeta.length; j++) {
        if (j === i) continue;
        const o = edgeMeta[j];
        const mdx = midX - o.midX;
        if (mdx > 42 || mdx < -42) continue;
        const mdy = midY - o.midY;
        if (mdy > 42 || mdy < -42) continue;
        if (mdx * mdx + mdy * mdy < 1764) {
          closeCount++;
          if (j < i) earlierClose++;
        }
      }
      if (closeCount > 0) {
        const slot = earlierClose - closeCount / 2;
        bend = (slot >= 0 ? 1 : -1) * (Math.abs(slot) + 0.6) * 28;
      }
    }

    const maxBend = Math.min(220, Math.max(85, dist * 0.42));
    if (bend > maxBend) bend = maxBend;
    else if (bend < -maxBend) bend = -maxBend;

    const cpFull: Point2D = {
      x: midX + nx * bend,
      y: midY + ny * bend,
    };

    const srcBox = nodeBoxMap.get(edge.fromId) ?? {halfW: NODE_HALF_W, halfH: NODE_HALF_H};
    const dstBox = nodeBoxMap.get(edge.toId) ?? {halfW: NODE_HALF_W, halfH: NODE_HALF_H};

    // Clip both ends flush against the exact rounded outer border of each card (0.5px crisp edge touch)
    const padOut = 0.5;
    const tStart = findBezierRectBoundaryT(
      from,
      cpFull,
      to,
      from,
      srcBox.halfW + padOut,
      srcBox.halfH + padOut,
      false
    );
    const tEnd = findBezierRectBoundaryT(
      from,
      cpFull,
      to,
      to,
      dstBox.halfW + padOut,
      dstBox.halfH + padOut,
      true
    );

    const safeStart = Math.min(tStart, tEnd);
    const safeEnd = Math.max(safeStart, tEnd);
    const sliced = sliceQuadBezier(from, cpFull, to, safeStart, safeEnd);

    const tanEnd = quadBezierTangent(from, cpFull, to, safeEnd);
    const endAngle =
      Math.hypot(tanEnd.x, tanEnd.y) > 1e-4
        ? Math.atan2(tanEnd.y, tanEnd.x)
        : Math.atan2(dy, dx);

    const labelPt = quadBezierPoint(sliced.p0, sliced.cp, sliced.p2, 0.5);

    const d =
      Math.abs(bend) < 1
        ? `M ${sliced.p0.x.toFixed(2)} ${sliced.p0.y.toFixed(2)} L ${sliced.p2.x.toFixed(2)} ${sliced.p2.y.toFixed(2)}`
        : `M ${sliced.p0.x.toFixed(2)} ${sliced.p0.y.toFixed(2)} Q ${sliced.cp.x.toFixed(2)} ${sliced.cp.y.toFixed(2)} ${sliced.p2.x.toFixed(2)} ${sliced.p2.y.toFixed(2)}`;

    result.set(edge.id, {
      d,
      labelX: labelPt.x,
      labelY: labelPt.y,
      endX: sliced.p2.x,
      endY: sliced.p2.y,
      endAngle,
    });
  }

  return result;
}

function resolveNodeOverlaps(
  posMap: Map<string, Point2D>,
  nodes: MindMapNode[],
  pinnedIds: Set<string>,
  minSepX: number,
  minSepY: number,
  maxPasses = 64
): void {
  for (let pass = 0; pass < maxPasses; pass++) {
    let anyOverlap = false;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const pa = posMap.get(a.id)!;
      const aPinned = pinnedIds.has(a.id);
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const bPinned = pinnedIds.has(b.id);
        if (aPinned && bPinned) continue;
        const pb = posMap.get(b.id)!;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const overlapX = minSepX - Math.abs(dx);
        const overlapY = minSepY - Math.abs(dy);
        if (overlapX > 0 && overlapY > 0) {
          anyOverlap = true;
          const moveX = overlapX < overlapY * 2.1;
          const sign = moveX ? (dx >= 0 ? 1 : -1) : dy >= 0 ? 1 : -1;
          const push = (moveX ? overlapX : overlapY) + 1;
          if (aPinned) {
            if (moveX) pb.x += sign * push;
            else pb.y += sign * push;
          } else if (bPinned) {
            if (moveX) pa.x -= sign * push;
            else pa.y -= sign * push;
          } else {
            if (moveX) {
              pa.x -= sign * (push * 0.5);
              pb.x += sign * (push * 0.5);
            } else {
              pa.y -= sign * (push * 0.5);
              pb.y += sign * (push * 0.5);
            }
          }
        }
      }
    }
    if (!anyOverlap) break;
  }
}

function edgeLengthCV(posMap: Map<string, Point2D>, edges: MindMapEdge[]): number {
  if (edges.length < 2) return 0;
  let sum = 0;
  let count = 0;
  const lens: number[] = [];
  for (const e of edges) {
    if (e.fromId === e.toId) continue;
    const a = posMap.get(e.fromId);
    const b = posMap.get(e.toId);
    if (!a || !b) continue;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    lens.push(d);
    sum += d;
    count++;
  }
  if (count < 2 || sum < 1) return 0;
  const mean = sum / count;
  let variance = 0;
  for (const l of lens) {
    const diff = l - mean;
    variance += diff * diff;
  }
  return Math.sqrt(variance / count) / mean;
}

function getEdgeLabelHalfSize(label?: string): {halfW: number; halfH: number} | null {
  const trimmed = (label ?? '').trim();
  if (!trimmed) return null;
  return {
    halfW: Math.max(24, trimmed.length * 3.8 + 10) + 12,
    halfH: 10 + 10,
  };
}

function countLabelOverlaps(
  posMap: Map<string, Point2D>,
  nodes: MindMapNode[],
  edges: MindMapEdge[],
  boxMap?: Map<string, NodeBox>
): {nodeLabelHits: number; labelLabelHits: number} {
  let nodeLabelHits = 0;
  let labelLabelHits = 0;
  const labelBoxes: Array<{cx: number; cy: number; hw: number; hh: number; fromId: string; toId: string}> = [];

  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const sz = getEdgeLabelHalfSize(e.label);
    if (!sz) continue;
    const from = posMap.get(e.fromId);
    const to = posMap.get(e.toId);
    if (!from || !to) continue;
    const cx = (from.x + to.x) * 0.5;
    const cy = (from.y + to.y) * 0.5;
    labelBoxes.push({cx, cy, hw: sz.halfW, hh: sz.halfH, fromId: e.fromId, toId: e.toId});

    for (let j = 0; j < nodes.length; j++) {
      const n = nodes[j];
      const box = boxMap?.get(n.id);
      const nhw = (box?.halfW ?? NODE_HALF_W) + 8;
      const nhh = (box?.halfH ?? NODE_HALF_H) + 8;
      const p = posMap.get(n.id)!;
      if (Math.abs(p.x - cx) < nhw + sz.halfW && Math.abs(p.y - cy) < nhh + sz.halfH) {
        nodeLabelHits += n.id === e.fromId || n.id === e.toId ? 0.8 : 1;
      }
    }
  }

  for (let i = 0; i < labelBoxes.length; i++) {
    const a = labelBoxes[i];
    for (let j = i + 1; j < labelBoxes.length; j++) {
      const b = labelBoxes[j];
      if (Math.abs(a.cx - b.cx) < a.hw + b.hw && Math.abs(a.cy - b.cy) < a.hh + b.hh) {
        labelLabelHits++;
      }
    }
  }

  return {nodeLabelHits, labelLabelHits};
}

function resolveNodeLabelOverlaps(
  posMap: Map<string, Point2D>,
  nodes: MindMapNode[],
  pinnedIds: Set<string>,
  edges: MindMapEdge[],
  boxMap?: Map<string, NodeBox>,
  minSepX = NODE_HALF_W * 2 + 52,
  minSepY = NODE_HALF_H * 2 + 56,
  maxPasses = 24
): void {
  const labeled = edges
    .map((e) => ({e, sz: getEdgeLabelHalfSize(e.label)}))
    .filter((item): item is {e: MindMapEdge; sz: {halfW: number; halfH: number}} => item.sz !== null);
  if (labeled.length === 0) return;

  for (let pass = 0; pass < maxPasses; pass++) {
    let moved = false;
    for (const {e, sz} of labeled) {
      const a = posMap.get(e.fromId);
      const b = posMap.get(e.toId);
      if (!a || !b) continue;
      const aBox = boxMap?.get(e.fromId) ?? {halfW: NODE_HALF_W, halfH: NODE_HALF_H};
      const bBox = boxMap?.get(e.toId) ?? {halfW: NODE_HALF_W, halfH: NODE_HALF_H};

      // 1. Ensure labeled edge endpoints stay far enough apart to display the pill without touching either card
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = Math.abs(dx / dist);
      const ny = Math.abs(dy / dist);
      const endExtentA = nx * aBox.halfW + ny * aBox.halfH;
      const endExtentB = nx * bBox.halfW + ny * bBox.halfH;
      const labelExtent = nx * sz.halfW + ny * sz.halfH;
      const minEdgeDist = endExtentA + endExtentB + labelExtent * 2 + 18;
      if (dist < minEdgeDist) {
        const deficit = minEdgeDist - dist;
        const ux = dx / dist;
        const uy = dy / dist;
        const aPin = pinnedIds.has(e.fromId);
        const bPin = pinnedIds.has(e.toId);
        if (!aPin && !bPin) {
          a.x -= ux * deficit * 0.5;
          a.y -= uy * deficit * 0.5;
          b.x += ux * deficit * 0.5;
          b.y += uy * deficit * 0.5;
          moved = true;
        } else if (!aPin) {
          a.x -= ux * deficit;
          a.y -= uy * deficit;
          moved = true;
        } else if (!bPin) {
          b.x += ux * deficit;
          b.y += uy * deficit;
          moved = true;
        }
      }

      // 2. Push any unpinned non-endpoint node out of the label pill bounding box
      const cx = (a.x + b.x) * 0.5;
      const cy = (a.y + b.y) * 0.5;
      for (const n of nodes) {
        if (n.id === e.fromId || n.id === e.toId) continue;
        if (pinnedIds.has(n.id)) continue;
        const p = posMap.get(n.id)!;
        const box = boxMap?.get(n.id) ?? {halfW: NODE_HALF_W, halfH: NODE_HALF_H};
        const reqX = box.halfW + sz.halfW + 10;
        const reqY = box.halfH + sz.halfH + 10;
        const ox = reqX - Math.abs(p.x - cx);
        const oy = reqY - Math.abs(p.y - cy);
        if (ox > 0 && oy > 0) {
          moved = true;
          if (oy <= ox * 1.45) {
            p.y += (p.y >= cy ? 1 : -1) * (oy + 3);
          } else {
            p.x += (p.x >= cx ? 1 : -1) * (ox + 3);
          }
        }
      }
    }
    if (!moved) break;
    resolveNodeOverlaps(posMap, nodes, pinnedIds, minSepX, minSepY, 16);
  }
}

function scoreLayout(
  posMap: Map<string, Point2D>,
  nodes: MindMapNode[],
  edges: MindMapEdge[],
  boxMap?: Map<string, NodeBox>
): {score: number; crossings: number; hits: number; lenSq: number} {
  const crossings = countEdgeCrossings(posMap, edges);
  const hits = countNodeEdgeObstructions(posMap, nodes, edges, boxMap);
  const {nodeLabelHits, labelLabelHits} = countLabelOverlaps(posMap, nodes, edges, boxMap);
  const lenSq = sumEdgeLengthSq(posMap, edges);
  const cv = edgeLengthCV(posMap, edges);
  const score =
    crossings * 100000 +
    nodeLabelHits * 28000 +
    labelLabelHits * 14000 +
    hits * 7200 +
    cv * 2200 +
    Math.sqrt(lenSq);
  return {score, crossings, hits: hits + Math.ceil(nodeLabelHits), lenSq};
}

function computeAllPairsDistances(
  nodes: MindMapNode[],
  adj: Map<string, Set<string>>
): Map<string, Map<string, number>> {
  const dist = new Map<string, Map<string, number>>();
  for (const start of nodes) {
    const d = new Map<string, number>();
    d.set(start.id, 0);
    const queue = [start.id];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const cd = d.get(cur)!;
      for (const nb of adj.get(cur) ?? []) {
        if (!d.has(nb)) {
          d.set(nb, cd + 1);
          queue.push(nb);
        }
      }
    }
    dist.set(start.id, d);
  }
  return dist;
}

function countNodeEdgeObstructions(
  posMap: Map<string, Point2D>,
  nodes: MindMapNode[],
  edges: MindMapEdge[],
  boxMap?: Map<string, NodeBox>
): number {
  let hits = 0;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    const from = posMap.get(e.fromId);
    const to = posMap.get(e.toId);
    if (!from || !to) continue;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) continue;
    const nx = Math.abs(-dy / dist);
    const ny = Math.abs(dx / dist);
    for (let j = 0; j < nodes.length; j++) {
      const n = nodes[j];
      if (n.id === e.fromId || n.id === e.toId) continue;
      const box = boxMap?.get(n.id);
      const clearX = (box?.halfW ?? NODE_HALF_W) + 14;
      const clearY = (box?.halfH ?? NODE_HALF_H) + 12;
      const p = posMap.get(n.id)!;
      if (
        p.x < Math.min(from.x, to.x) - clearX ||
        p.x > Math.max(from.x, to.x) + clearX ||
        p.y < Math.min(from.y, to.y) - clearY ||
        p.y > Math.max(from.y, to.y) + clearY
      ) {
        continue;
      }
      const projHalf = nx * clearX + ny * clearY;
      const info = pointToSegmentDistance(p.x, p.y, from.x, from.y, to.x, to.y);
      if (info.t > 0.06 && info.t < 0.94 && info.dist < projHalf) {
        hits++;
      }
    }
  }
  return hits;
}

function countNodeOverlaps(
  posMap: Map<string, Point2D>,
  nodes: MindMapNode[],
  minSepX: number,
  minSepY: number
): number {
  let count = 0;
  for (let i = 0; i < nodes.length; i++) {
    const pa = posMap.get(nodes[i].id)!;
    for (let j = i + 1; j < nodes.length; j++) {
      const pb = posMap.get(nodes[j].id)!;
      if (Math.abs(pb.x - pa.x) < minSepX && Math.abs(pb.y - pa.y) < minSepY) {
        count++;
      }
    }
  }
  return count;
}

function runForceRelaxation(
  posMap: Map<string, Point2D>,
  nodes: MindMapNode[],
  pinnedIds: Set<string>,
  unpinned: MindMapNode[],
  edges: MindMapEdge[],
  adj: Map<string, Set<string>>,
  incidentEdgeMap: Map<string, number[]>,
  anchorX: number,
  anchorY: number,
  maxSteps: number,
  swapPasses: number,
  minSepX: number,
  minSepY: number,
  boxMap?: Map<string, NodeBox>
): {score: number; crossings: number; hits: number; lenSq: number} {
  const idealEdgeLen = 250;
  const repK = idealEdgeLen * idealEdgeLen * 0.88;
  const dispX = new Float64Array(unpinned.length);
  const dispY = new Float64Array(unpinned.length);
  const unpinnedIdx = new Map<string, number>();
  for (let i = 0; i < unpinned.length; i++) unpinnedIdx.set(unpinned[i].id, i);

  // Adaptive cooling loop that runs until mechanical equilibrium (one click converges fully!)
  for (let step = 0; step < maxSteps; step++) {
    const progress = step / maxSteps;
    const temp = Math.max(1.2, (1 - progress) * (1 - progress) * 44 + 1.2);
    dispX.fill(0);
    dispY.fill(0);

    // Anisotropic repulsion between all pairs of nodes
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const pa = posMap.get(a.id)!;
      const ai = unpinnedIdx.get(a.id);
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const bi = unpinnedIdx.get(b.id);
        if (ai === undefined && bi === undefined) continue;
        const pb = posMap.get(b.id)!;
        let dx = pa.x - pb.x;
        let dy = pa.y - pb.y;
        const effDy = dy * 2.1;
        let dSq = dx * dx + effDy * effDy;
        if (dSq < 1) {
          const angle = ((i * 7 + j * 13) % 360) * (Math.PI / 180);
          dx = Math.cos(angle) * 2;
          dy = Math.sin(angle) * 2;
          dSq = 4;
        }
        const d = Math.sqrt(dSq);
        const force = repK / dSq;
        const fx = (dx / d) * force;
        const fy = (effDy / d) * force * 0.52;

        if (ai !== undefined) {
          dispX[ai] += fx;
          dispY[ai] += fy;
        }
        if (bi !== undefined) {
          dispX[bi] -= fx;
          dispY[bi] -= fy;
        }
      }
    }

    // Spring attraction along edges (longer ideal length when edge carries a label pill!)
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      const ai = unpinnedIdx.get(e.fromId);
      const bi = unpinnedIdx.get(e.toId);
      if (ai === undefined && bi === undefined) continue;
      if (e.fromId === e.toId) continue;
      const pa = posMap.get(e.fromId)!;
      const pb = posMap.get(e.toId)!;
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const effDy = dy * 1.4;
      const d = Math.hypot(dx, effDy) || 1;
      const sz = getEdgeLabelHalfSize(e.label);
      const targetLen = sz ? Math.max(idealEdgeLen + 45, sz.halfW * 2 + NODE_HALF_W * 2 + 56) : idealEdgeLen;
      const force = ((d - targetLen) / targetLen) * 22;
      const fx = (dx / d) * force;
      const fy = (dy / d) * force;
      if (ai !== undefined) {
        dispX[ai] += fx;
        dispY[ai] += fy;
      }
      if (bi !== undefined) {
        dispX[bi] -= fx;
        dispY[bi] -= fy;
      }
    }

    // Node-to-edge & node-to-label clearance push (keeps unpinned nodes off crossing segments AND label pills)
    for (let ui = 0; ui < unpinned.length; ui++) {
      const u = unpinned[ui];
      const pu = posMap.get(u.id)!;
      const uBox = boxMap?.get(u.id);
      const uHalfW = uBox?.halfW ?? NODE_HALF_W;
      const uHalfH = uBox?.halfH ?? NODE_HALF_H;
      for (let ei = 0; ei < edges.length; ei++) {
        const e = edges[ei];
        if (e.fromId === u.id || e.toId === u.id) continue;
        const pa = posMap.get(e.fromId)!;
        const pb = posMap.get(e.toId)!;
        const sz = getEdgeLabelHalfSize(e.label);
        const pad = sz ? Math.max(96, sz.halfW + uHalfW * 0.5) : 92;
        if (
          pu.x < Math.min(pa.x, pb.x) - pad ||
          pu.x > Math.max(pa.x, pb.x) + pad ||
          pu.y < Math.min(pa.y, pb.y) - pad ||
          pu.y > Math.max(pa.y, pb.y) + pad
        ) {
          continue;
        }
        const info = pointToSegmentDistance(pu.x, pu.y, pa.x, pa.y, pb.x, pb.y);
        const edgeClear = Math.max(88, uHalfH + 46);
        if (info.t > 0.08 && info.t < 0.92 && info.dist < edgeClear) {
          const ex = pb.x - pa.x;
          const ey = pb.y - pa.y;
          const elen = Math.hypot(ex, ey) || 1;
          const sign = info.cross >= 0 ? 1 : -1;
          const push = ((edgeClear - info.dist) / edgeClear) * 20;
          dispX[ui] += (-ey / elen) * sign * push;
          dispY[ui] += (ex / elen) * sign * push;
        }
        // Direct pill-box repulsion for labeled edges
        if (sz) {
          const lcx = (pa.x + pb.x) * 0.5;
          const lcy = (pa.y + pb.y) * 0.5;
          const ox = uHalfW + sz.halfW + 14 - Math.abs(pu.x - lcx);
          const oy = uHalfH + sz.halfH + 14 - Math.abs(pu.y - lcy);
          if (ox > 0 && oy > 0) {
            const sgnX = pu.x >= lcx ? 1 : -1;
            const sgnY = pu.y >= lcy ? 1 : -1;
            if (oy <= ox * 1.4) {
              dispY[ui] += sgnY * Math.min(28, oy * 0.6 + 8);
            } else {
              dispX[ui] += sgnX * Math.min(28, ox * 0.5 + 8);
            }
          }
        }
      }
    }

    // Soft gravity toward anchor centroid (stronger for isolated nodes)
    for (let ui = 0; ui < unpinned.length; ui++) {
      const u = unpinned[ui];
      const pu = posMap.get(u.id)!;
      const degree = adj.get(u.id)?.size ?? 0;
      const g = degree === 0 ? 0.065 : 0.024;
      dispX[ui] += (anchorX - pu.x) * g;
      dispY[ui] += (anchorY - pu.y) * g;
    }

    let maxMove = 0;
    for (let ui = 0; ui < unpinned.length; ui++) {
      const pu = posMap.get(unpinned[ui].id)!;
      const mx = dispX[ui];
      const my = dispY[ui];
      const mag = Math.hypot(mx, my);
      if (mag > 0.001) {
        const clamped = mag < temp ? mag : temp;
        const stepX = (mx / mag) * clamped;
        const stepY = (my / mag) * clamped;
        pu.x += stepX;
        pu.y += stepY;
        const moved = Math.hypot(stepX, stepY);
        if (moved > maxMove) maxMove = moved;
      }
    }

    // Early exit once settled at true equilibrium
    if (step >= 65 && maxMove < 0.35) {
      break;
    }
  }

  // Incident-edge crossing & obstruction reduction swap pass (strictly unpinned pairs)
  if (unpinned.length >= 2 && edges.length >= 2 && swapPasses > 0) {
    let curCrossings = countEdgeCrossings(posMap, edges);
    let curHits = countNodeEdgeObstructions(posMap, nodes, edges, boxMap);
    let curLen = sumEdgeLengthSq(posMap, edges);
    for (let pass = 0; pass < swapPasses && (curCrossings > 0 || curHits > 0); pass++) {
      let improved = false;
      for (let i = 0; i < unpinned.length; i++) {
        const aId = unpinned[i].id;
        const incA = incidentEdgeMap.get(aId);
        for (let j = i + 1; j < unpinned.length; j++) {
          const bId = unpinned[j].id;
          const incB = incidentEdgeMap.get(bId);
          if ((!incA || incA.length === 0) && (!incB || incB.length === 0)) continue;
          const incidentSet = new Set<number>();
          if (incA) for (const idx of incA) incidentSet.add(idx);
          if (incB) for (const idx of incB) incidentSet.add(idx);

          const beforeLocal = countCrossingsForPair(aId, bId, posMap, edges, incidentSet);
          const pa = posMap.get(aId)!;
          const pb = posMap.get(bId)!;
          posMap.set(aId, pb);
          posMap.set(bId, pa);
          const afterLocal = countCrossingsForPair(aId, bId, posMap, edges, incidentSet);

          if (afterLocal < beforeLocal) {
            curCrossings += afterLocal - beforeLocal;
            curHits = countNodeEdgeObstructions(posMap, nodes, edges, boxMap);
            curLen = sumEdgeLengthSq(posMap, edges);
            improved = true;
          } else if (afterLocal === beforeLocal) {
            const nextHits = countNodeEdgeObstructions(posMap, nodes, edges, boxMap);
            const nextLen = sumEdgeLengthSq(posMap, edges);
            if (nextHits < curHits || (nextHits === curHits && nextLen < curLen * 0.94)) {
              curHits = nextHits;
              curLen = nextLen;
              improved = true;
            } else {
              posMap.set(aId, pa);
              posMap.set(bId, pb);
            }
          } else {
            posMap.set(aId, pa);
            posMap.set(bId, pb);
          }
        }
      }
      if (!improved) break;
    }

    // Single-node centroid & perpendicular offset relocation pass for tangled hubs
    if (curCrossings > 0 || curHits > 0) {
      let bestTotal = scoreLayout(posMap, nodes, edges, boxMap).score;
      const offsets: Point2D[] = [
        {x: 0, y: 0},
        {x: 0, y: -minSepY * 1.15},
        {x: 0, y: minSepY * 1.15},
        {x: -minSepX * 0.9, y: 0},
        {x: minSepX * 0.9, y: 0},
        {x: -minSepX * 0.65, y: -minSepY * 0.9},
        {x: minSepX * 0.65, y: -minSepY * 0.9},
        {x: -minSepX * 0.65, y: minSepY * 0.9},
        {x: minSepX * 0.65, y: minSepY * 0.9},
      ];
      const relocPasses = unpinned.length > 40 ? 1 : 3;
      for (let rp = 0; rp < relocPasses; rp++) {
        let movedAny = false;
        for (const u of unpinned) {
          const nbs = Array.from(adj.get(u.id) ?? []);
          if (nbs.length === 0) continue;
          let cx = 0;
          let cy = 0;
          for (const nid of nbs) {
            const p = posMap.get(nid)!;
            cx += p.x;
            cy += p.y;
          }
          cx /= nbs.length;
          cy /= nbs.length;
          const orig = posMap.get(u.id)!;
          let bestPt = orig;
          for (const off of offsets) {
            const cand = {x: cx + off.x, y: cy + off.y};
            let tooClose = false;
            for (const other of nodes) {
              if (other.id === u.id) continue;
              const po = posMap.get(other.id)!;
              if (Math.abs(cand.x - po.x) < minSepX * 0.85 && Math.abs(cand.y - po.y) < minSepY * 0.85) {
                tooClose = true;
                break;
              }
            }
            if (tooClose) continue;
            posMap.set(u.id, cand);
            const s = scoreLayout(posMap, nodes, edges, boxMap).score;
            if (s < bestTotal - 200) {
              bestTotal = s;
              bestPt = cand;
              movedAny = true;
            }
          }
          posMap.set(u.id, bestPt);
        }
        if (!movedAny) break;
      }
    }
  }

  // Strictly eliminate all card overlaps AND edge-label overlaps without moving pinned nodes
  resolveNodeOverlaps(posMap, nodes, pinnedIds, minSepX, minSepY, 72);
  resolveNodeLabelOverlaps(posMap, nodes, pinnedIds, edges, boxMap, minSepX, minSepY, 24);
  resolveNodeOverlaps(posMap, nodes, pinnedIds, minSepX, minSepY, 24);

  return scoreLayout(posMap, nodes, edges, boxMap);
}

function buildBfsRadialSeed(
  nodes: MindMapNode[],
  pinned: MindMapNode[],
  pinnedIds: Set<string>,
  adj: Map<string, Set<string>>,
  anchorX: number,
  anchorY: number
): Map<string, Point2D> {
  const seed = new Map<string, Point2D>();
  for (const n of nodes) {
    seed.set(n.id, {x: n.x, y: n.y});
  }

  const visited = new Set<string>();
  const queue: {id: string; depth: number; angle: number; span: number}[] = [];

  if (pinned.length > 0) {
    pinned.forEach((p) => {
      visited.add(p.id);
      queue.push({id: p.id, depth: 0, angle: 0, span: Math.PI * 2});
    });
  } else {
    // Pick highest-degree hub node as radial root
    let bestHub = nodes[0];
    let bestDeg = -1;
    for (const n of nodes) {
      const deg = adj.get(n.id)?.size ?? 0;
      if (deg > bestDeg) {
        bestDeg = deg;
        bestHub = n;
      }
    }
    visited.add(bestHub.id);
    seed.set(bestHub.id, {x: anchorX, y: anchorY});
    queue.push({id: bestHub.id, depth: 0, angle: 0, span: Math.PI * 2});
  }

  while (queue.length > 0) {
    const item = queue.shift()!;
    const origin = seed.get(item.id)!;
    const neighbors = Array.from(adj.get(item.id) ?? []).filter((nid) => !visited.has(nid));
    if (neighbors.length === 0) continue;

    // Sort deterministically by degree descending so hubs sit evenly spaced
    neighbors.sort((a, b) => (adj.get(b)?.size ?? 0) - (adj.get(a)?.size ?? 0));

    const rx = 265 + item.depth * 30;
    const ry = 135 + item.depth * 22;
    const step = item.depth === 0 ? (Math.PI * 2) / neighbors.length : item.span / neighbors.length;
    const startAngle =
      item.depth === 0 ? -Math.PI / 2 : item.angle - item.span * 0.5 + step * 0.5;

    neighbors.forEach((nid, idx) => {
      visited.add(nid);
      const a = startAngle + idx * step;
      if (!pinnedIds.has(nid)) {
        seed.set(nid, {
          x: origin.x + Math.cos(a) * rx,
          y: origin.y + Math.sin(a) * ry,
        });
      }
      queue.push({id: nid, depth: item.depth + 1, angle: a, span: Math.max(0.7, step * 0.9)});
    });
  }

  // Place disconnected nodes neatly on an outer arc around anchor
  const unvisited = nodes.filter((n) => !visited.has(n.id) && !pinnedIds.has(n.id));
  if (unvisited.length > 0) {
    const outerRx = 340 + Math.sqrt(nodes.length) * 65;
    const outerRy = 200 + Math.sqrt(nodes.length) * 38;
    unvisited.forEach((n, idx) => {
      const a = (idx / unvisited.length) * Math.PI * 2 - Math.PI / 2;
      seed.set(n.id, {
        x: anchorX + Math.cos(a) * outerRx,
        y: anchorY + Math.sin(a) * outerRy,
      });
    });
  }

  return seed;
}

function buildComponentClusterSeed(
  nodes: MindMapNode[],
  pinnedIds: Set<string>,
  adj: Map<string, Set<string>>,
  anchorX: number,
  anchorY: number
): Map<string, Point2D> {
  const seed = new Map<string, Point2D>();
  for (const n of nodes) seed.set(n.id, {x: n.x, y: n.y});

  const seen = new Set<string>();
  const comps: string[][] = [];
  for (const n of nodes) {
    if (seen.has(n.id)) continue;
    const comp: string[] = [];
    const stack = [n.id];
    seen.add(n.id);
    while (stack.length > 0) {
      const id = stack.pop()!;
      comp.push(id);
      for (const nb of adj.get(id) ?? []) {
        if (!seen.has(nb)) {
          seen.add(nb);
          stack.push(nb);
        }
      }
    }
    comps.push(comp);
  }

  comps.sort((a, b) => b.length - a.length);
  const compRadiusX = comps.length > 1 ? 260 + comps.length * 90 : 0;
  const compRadiusY = comps.length > 1 ? 140 + comps.length * 48 : 0;

  comps.forEach((comp, ci) => {
    const compAngle = (ci / Math.max(1, comps.length)) * Math.PI * 2;
    const cx = anchorX + Math.cos(compAngle) * compRadiusX;
    const cy = anchorY + Math.sin(compAngle) * compRadiusY;
    const localR = comp.length <= 1 ? 0 : Math.max(145, comp.length * 42);
    comp.forEach((nid, ni) => {
      if (pinnedIds.has(nid)) return;
      const a = (ni / comp.length) * Math.PI * 2 - Math.PI / 2;
      seed.set(nid, {
        x: cx + Math.cos(a) * localR,
        y: cy + Math.sin(a) * localR * 0.58,
      });
    });
  });

  return seed;
}

/**
 * Seeds a radial BFS layout starting from the graph's Jordan center (minimum eccentricity),
 * which dramatically outperforms max-degree hubs on long chains and sprawling trees.
 */
function buildDiameterCenterSeed(
  nodes: MindMapNode[],
  pinnedIds: Set<string>,
  adj: Map<string, Set<string>>,
  apsp: Map<string, Map<string, number>>,
  anchorX: number,
  anchorY: number
): Map<string, Point2D> {
  const seed = new Map<string, Point2D>();
  for (const n of nodes) seed.set(n.id, {x: n.x, y: n.y});

  let bestRoot = nodes[0];
  let bestEcc = Infinity;
  let bestDeg = -1;
  for (const n of nodes) {
    const dists = apsp.get(n.id);
    if (!dists || dists.size <= 1) continue;
    let maxD = 0;
    dists.forEach((v) => {
      if (v > maxD) maxD = v;
    });
    const deg = adj.get(n.id)?.size ?? 0;
    if (maxD < bestEcc || (maxD === bestEcc && deg > bestDeg)) {
      bestEcc = maxD;
      bestDeg = deg;
      bestRoot = n;
    }
  }

  const visited = new Set<string>([bestRoot.id]);
  if (!pinnedIds.has(bestRoot.id)) seed.set(bestRoot.id, {x: anchorX, y: anchorY});
  const layers: string[][] = [[bestRoot.id]];
  while (layers[layers.length - 1].length > 0) {
    const prev = layers[layers.length - 1];
    const next: string[] = [];
    for (const id of prev) {
      for (const nb of adj.get(id) ?? []) {
        if (!visited.has(nb)) {
          visited.add(nb);
          next.push(nb);
        }
      }
    }
    if (next.length === 0) break;
    next.sort((a, b) => (adj.get(b)?.size ?? 0) - (adj.get(a)?.size ?? 0));
    layers.push(next);
  }

  for (let d = 1; d < layers.length; d++) {
    const ring = layers[d];
    const rx = d * 265;
    const ry = d * 145;
    ring.forEach((nid, idx) => {
      if (pinnedIds.has(nid)) return;
      const a = (idx / ring.length) * Math.PI * 2 - Math.PI / 2;
      seed.set(nid, {x: anchorX + Math.cos(a) * rx, y: anchorY + Math.sin(a) * ry});
    });
  }

  const unvisited = nodes.filter((n) => !visited.has(n.id) && !pinnedIds.has(n.id));
  if (unvisited.length > 0) {
    const outerRx = Math.max(1, layers.length) * 270;
    const outerRy = Math.max(1, layers.length) * 155;
    unvisited.forEach((n, idx) => {
      const a = (idx / unvisited.length) * Math.PI * 2 - Math.PI / 2;
      seed.set(n.id, {x: anchorX + Math.cos(a) * outerRx, y: anchorY + Math.sin(a) * outerRy});
    });
  }
  return seed;
}

/**
 * Sugiyama-style layered seed using directed in-degree roots (or BFS fallback)
 * and 8 alternating barycenter sweeps to untangle crossings before force refinement.
 */
function buildHierarchicalLayeredSeed(
  nodes: MindMapNode[],
  edges: MindMapEdge[],
  pinnedIds: Set<string>,
  adj: Map<string, Set<string>>,
  anchorX: number,
  anchorY: number,
  minSepX: number,
  minSepY: number
): Map<string, Point2D> {
  const seed = new Map<string, Point2D>();
  for (const n of nodes) seed.set(n.id, {x: n.x, y: n.y});

  const inDeg = new Map<string, number>();
  const outMap = new Map<string, string[]>();
  for (const n of nodes) {
    inDeg.set(n.id, 0);
    outMap.set(n.id, []);
  }
  for (const e of edges) {
    if (e.fromId === e.toId || !inDeg.has(e.fromId) || !inDeg.has(e.toId)) continue;
    inDeg.set(e.toId, (inDeg.get(e.toId) ?? 0) + 1);
    outMap.get(e.fromId)!.push(e.toId);
  }

  const level = new Map<string, number>();
  const roots = nodes
    .filter((n) => (inDeg.get(n.id) ?? 0) === 0 && (adj.get(n.id)?.size ?? 0) > 0)
    .sort((a, b) => (outMap.get(b.id)?.length ?? 0) - (outMap.get(a.id)?.length ?? 0));

  const queue: string[] = [];
  if (roots.length > 0) {
    for (const r of roots) {
      level.set(r.id, 0);
      queue.push(r.id);
    }
  } else {
    let hub = nodes[0];
    let best = -1;
    for (const n of nodes) {
      const deg = adj.get(n.id)?.size ?? 0;
      if (deg > best) {
        best = deg;
        hub = n;
      }
    }
    level.set(hub.id, 0);
    queue.push(hub.id);
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cl = level.get(cur)!;
    const nexts = outMap.get(cur)?.length ? outMap.get(cur)! : Array.from(adj.get(cur) ?? []);
    for (const nb of nexts) {
      if (!level.has(nb)) {
        level.set(nb, cl + 1);
        queue.push(nb);
      }
    }
  }
  // Attach any remaining nodes in cyclic components via undirected BFS
  for (const n of nodes) {
    if (level.has(n.id)) continue;
    let bestNbLv: number | null = null;
    for (const nb of adj.get(n.id) ?? []) {
      const lv = level.get(nb);
      if (lv !== undefined && (bestNbLv === null || lv + 1 < bestNbLv)) bestNbLv = lv + 1;
    }
    level.set(n.id, bestNbLv ?? 0);
  }

  let maxLv = 0;
  level.forEach((lv) => {
    if (lv > maxLv) maxLv = lv;
  });
  const layers: string[][] = Array.from({length: maxLv + 1}, () => []);
  for (const n of nodes) {
    layers[level.get(n.id) ?? 0].push(n.id);
  }

  const orderIndex = new Map<string, number>();
  const syncOrder = () => {
    layers.forEach((layer) => layer.forEach((id, idx) => orderIndex.set(id, idx)));
  };
  syncOrder();

  // Alternating barycenter sweeps minimize edge crossings between adjacent layers
  for (let sweep = 0; sweep < 8; sweep++) {
    const forward = sweep % 2 === 0;
    const start = forward ? 1 : layers.length - 2;
    const end = forward ? layers.length : -1;
    const step = forward ? 1 : -1;
    for (let li = start; li !== end; li += step) {
      const refLv = li - step;
      const scored = layers[li].map((id, idx) => {
        const refNbs = Array.from(adj.get(id) ?? []).filter((nb) => level.get(nb) === refLv);
        if (refNbs.length === 0) return {id, bary: idx};
        const avg = refNbs.reduce((s, nb) => s + (orderIndex.get(nb) ?? idx), 0) / refNbs.length;
        return {id, bary: avg};
      });
      scored.sort((a, b) => a.bary - b.bary);
      layers[li] = scored.map((s) => s.id);
      syncOrder();
    }
  }

  const rowGap = Math.max(minSepY + 34, 155);
  const colGap = Math.max(minSepX + 16, 278);
  const totalH = (layers.length - 1) * rowGap;
  layers.forEach((layer, li) => {
    const rowW = (layer.length - 1) * colGap;
    layer.forEach((nid, ci) => {
      if (pinnedIds.has(nid)) return;
      seed.set(nid, {
        x: anchorX - rowW * 0.5 + ci * colGap,
        y: anchorY - totalH * 0.5 + li * rowGap,
      });
    });
  });

  return seed;
}

/**
 * Deterministic Kamada-Kawai stress minimization seed using all-pairs shortest paths.
 * Naturally untangles complex cycles, bridges, and multi-hub story webs.
 */
function buildStressMdsSeed(
  nodes: MindMapNode[],
  pinnedIds: Set<string>,
  apsp: Map<string, Map<string, number>>,
  anchorX: number,
  anchorY: number
): Map<string, Point2D> {
  const seed = new Map<string, Point2D>();
  const n = nodes.length;
  const r0 = Math.max(180, n * 34);
  // Deterministic circular initialization spaced cleanly on an ellipse
  nodes.forEach((node, i) => {
    if (pinnedIds.has(node.id)) {
      seed.set(node.id, {x: node.x, y: node.y});
    } else {
      const angle = (i / Math.max(1, n)) * Math.PI * 2 - Math.PI / 2;
      seed.set(node.id, {
        x: anchorX + Math.cos(angle) * r0,
        y: anchorY + Math.sin(angle) * r0 * 0.68,
      });
    }
  });

  const unitLenX = 250;
  const unitLenY = 148;
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  const isPin = new Uint8Array(n);
  nodes.forEach((node, i) => {
    const p = seed.get(node.id)!;
    xs[i] = p.x;
    ys[i] = p.y;
    isPin[i] = pinnedIds.has(node.id) ? 1 : 0;
  });

  // Stress majorization iterations (fast, deterministic, globally convergent)
  const iters = n > 36 ? 35 : 65;
  for (let iter = 0; iter < iters; iter++) {
    for (let i = 0; i < n; i++) {
      if (isPin[i]) continue;
      const distRow = apsp.get(nodes[i].id)!;
      let sumWX = 0;
      let sumWY = 0;
      let sumW = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const gDist = distRow.get(nodes[j].id);
        if (gDist === undefined || gDist === 0) continue;
        const w = 1 / (gDist * gDist);
        const dx = xs[i] - xs[j];
        const dy = ys[i] - ys[j];
        const curDist = Math.hypot(dx, dy) || 1;
        sumWX += w * (xs[j] + (gDist * unitLenX * dx) / curDist);
        sumWY += w * (ys[j] + (gDist * unitLenY * dy) / curDist);
        sumW += w;
      }
      if (sumW > 0) {
        xs[i] = sumWX / sumW;
        ys[i] = sumWY / sumW;
      }
    }
  }

  nodes.forEach((node, i) => {
    if (!pinnedIds.has(node.id)) {
      seed.set(node.id, {x: xs[i], y: ys[i]});
    }
  });
  return seed;
}

function computeTidyPositions(
  nodes: MindMapNode[],
  edges: MindMapEdge[],
  measuredBoxes?: Map<string, NodeBox>
): Record<string, Point2D> {
  const pinnedIds = new Set<string>();
  const unpinned: MindMapNode[] = [];
  const pinned: MindMapNode[] = [];

  for (const n of nodes) {
    if (n.pinned) {
      pinnedIds.add(n.id);
      pinned.push(n);
    } else {
      unpinned.push(n);
    }
  }

  if (unpinned.length === 0) {
    return Object.fromEntries(nodes.map((n) => [n.id, {x: n.x, y: n.y}]));
  }

  const adj = new Map<string, Set<string>>();
  const incidentEdgeMap = new Map<string, number[]>();
  const boxMap = new Map<string, NodeBox>();
  let maxHalfH = NODE_HALF_H;
  for (const n of nodes) {
    adj.set(n.id, new Set());
    incidentEdgeMap.set(n.id, []);
    const box = getNodeBox(n, measuredBoxes);
    boxMap.set(n.id, box);
    if (box.halfH > maxHalfH) maxHalfH = box.halfH;
  }
  edges.forEach((e, idx) => {
    if (adj.has(e.fromId) && adj.has(e.toId) && e.fromId !== e.toId) {
      adj.get(e.fromId)!.add(e.toId);
      adj.get(e.toId)!.add(e.fromId);
      incidentEdgeMap.get(e.fromId)!.push(idx);
      incidentEdgeMap.get(e.toId)!.push(idx);
    }
  });

  const anchorNodes = pinned.length > 0 ? pinned : nodes;
  const anchorX = anchorNodes.reduce((sum, n) => sum + n.x, 0) / anchorNodes.length;
  const anchorY = anchorNodes.reduce((sum, n) => sum + n.y, 0) / anchorNodes.length;

  const hasLabels = edges.some((e) => Boolean(e.label?.trim()));
  const minSepX = NODE_HALF_W * 2 + (hasLabels ? 72 : 52);
  const minSepY = Math.max(NODE_HALF_H * 2 + (hasLabels ? 68 : 56), maxHalfH * 2 + (hasLabels ? 56 : 44));
  const isLarge = unpinned.length > 55;
  const maxSteps = isLarge ? 380 : 620;
  const swapPasses = isLarge ? 6 : 14;

  // Candidate 1: current positions relaxed to full equilibrium (guarantees idempotence!)
  const currentSeed = new Map<string, Point2D>();
  for (const n of nodes) currentSeed.set(n.id, {x: n.x, y: n.y});
  const currentOverlapCount = countNodeOverlaps(currentSeed, nodes, minSepX, minSepY);
  const currentLabelHits = countLabelOverlaps(currentSeed, nodes, edges, boxMap);
  const currentEval =
    currentOverlapCount > 0 || currentLabelHits.nodeLabelHits > 0
      ? null
      : scoreLayout(currentSeed, nodes, edges, boxMap);
  const currentScore = currentEval ? currentEval.score : Infinity;

  const apsp = !isLarge ? computeAllPairsDistances(nodes, adj) : null;

  const candidates: Map<string, Point2D>[] = [
    currentSeed,
    buildBfsRadialSeed(nodes, pinned, pinnedIds, adj, anchorX, anchorY),
    buildHierarchicalLayeredSeed(nodes, edges, pinnedIds, adj, anchorX, anchorY, minSepX, minSepY),
  ];

  if (!isLarge && unpinned.length >= 2) {
    candidates.push(buildComponentClusterSeed(nodes, pinnedIds, adj, anchorX, anchorY));
    if (apsp) {
      candidates.push(buildDiameterCenterSeed(nodes, pinnedIds, adj, apsp, anchorX, anchorY));
      candidates.push(buildStressMdsSeed(nodes, pinnedIds, apsp, anchorX, anchorY));
    }
  }

  let bestMap = currentSeed;
  let bestScore = Infinity;

  for (const seed of candidates) {
    const {score} = runForceRelaxation(
      seed,
      nodes,
      pinnedIds,
      unpinned,
      edges,
      adj,
      incidentEdgeMap,
      anchorX,
      anchorY,
      maxSteps,
      swapPasses,
      minSepX,
      minSepY,
      boxMap
    );
    if (score < bestScore) {
      bestScore = score;
      bestMap = seed;
    }
  }

  // If current layout is already overlap-free and strictly as clean as the best solved layout, keep it still
  if (currentOverlapCount === 0 && currentScore <= bestScore + 15) {
    return Object.fromEntries(nodes.map((n) => [n.id, {x: n.x, y: n.y}]));
  }

  const out: Record<string, Point2D> = {};
  for (const n of nodes) {
    const p = bestMap.get(n.id)!;
    out[n.id] = n.pinned ? {x: n.x, y: n.y} : {x: Math.round(p.x), y: Math.round(p.y)};
  }
  return out;
}

interface MindMapEdgeItemProps {
  edge: MindMapEdge;
  geom: EdgeCurveGeom;
  isSelected: boolean;
  onSelect: (edgeId: string) => void;
}

const MindMapEdgeItem = memo(function MindMapEdgeItem({
  edge,
  geom,
  isSelected,
  onSelect,
}: MindMapEdgeItemProps) {
  const {d, labelX, labelY} = geom;
  const handleSelect = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(edge.id);
  };
  return (
    <g className="pointer-events-auto cursor-pointer" data-mm-interactive>
      <path
        d={d}
        fill="none"
        stroke="transparent"
        strokeWidth={18}
        onClick={handleSelect}
      />
      {isSelected && (
        <path
          d={d}
          fill="none"
          stroke={edge.color}
          strokeWidth={edge.style === 'bold' ? 10 : 8}
          strokeOpacity={0.28}
          strokeLinecap="round"
        />
      )}
      <path
        d={d}
        fill="none"
        stroke={edge.color}
        strokeWidth={edge.style === 'bold' ? 4 : 2.25}
        strokeDasharray={edgeDashArray(edge.style)}
        strokeLinecap={edge.style === 'arrow' ? 'butt' : 'round'}
        markerEnd={edge.style === 'arrow' ? `url(#mm-arrow-${edge.color.replace('#', '')})` : undefined}
        onClick={handleSelect}
      />
      {edge.label && (
        <g onClick={handleSelect}>
          <rect
            x={labelX - Math.max(24, edge.label.length * 3.8 + 10)}
            y={labelY - 10}
            width={Math.max(48, edge.label.length * 7.6 + 20)}
            height={20}
            rx={10}
            fill="rgba(24, 24, 30, 0.86)"
            stroke={edge.color}
            strokeWidth={1}
          />
          <text
            x={labelX}
            y={labelY + 3.5}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight={600}
            fill="#f8fafc"
          >
            {edge.label}
          </text>
        </g>
      )}
    </g>
  );
});

interface MindMapNodeCardProps {
  node: MindMapNode;
  x: number;
  y: number;
  color: string;
  isSelected: boolean;
  isSource: boolean;
  isDragging: boolean;
  linkedChar?: CharacterProfile;
  onStartDrag: (e: React.PointerEvent, node: MindMapNode, immediate: boolean) => void;
  onBodyClick: (e: React.MouseEvent, nodeId: string) => void;
  onTogglePin: (e: React.MouseEvent, nodeId: string) => void;
  onConnectClick: (e: React.MouseEvent, nodeId: string) => void;
  onMeasureBox?: (nodeId: string, halfW: number, halfH: number) => void;
}

const MindMapNodeCard = memo(function MindMapNodeCard({
  node,
  x,
  y,
  color,
  isSelected,
  isSource,
  isDragging,
  linkedChar,
  onStartDrag,
  onBodyClick,
  onTogglePin,
  onConnectClick,
  onMeasureBox,
}: MindMapNodeCardProps) {
  const isPinned = Boolean(node.pinned);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || !onMeasureBox) return;
    const report = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (w > 10 && h > 10) {
        onMeasureBox(node.id, w / 2, h / 2);
      }
    };
    report();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, [node.id, node.label, linkedChar?.id, onMeasureBox]);

  return (
    <div
      ref={cardRef}
      data-mm-interactive
      onPointerDown={(e) => onStartDrag(e, node, false)}
      onClick={(e) => onBodyClick(e, node.id)}
      className={`group absolute left-0 top-0 flex min-h-[52px] w-[216px] select-none items-center gap-1 rounded-2xl border px-1.5 py-2.5 ${
        isDragging
          ? 'z-30 cursor-grabbing shadow-[0_18px_40px_-10px_rgba(15,23,42,0.48)]'
          : 'cursor-grab shadow-[0_10px_28px_-12px_rgba(15,23,42,0.32)] hover:shadow-[0_14px_34px_-12px_rgba(15,23,42,0.42)]'
      } ${
        isSelected || isSource
          ? 'ring-2 ring-[#007AFF] dark:ring-[#5AC8FA]'
          : isPinned
            ? 'ring-1 ring-amber-500/45 dark:ring-amber-400/45'
            : ''
      } bg-white/95 text-zinc-900 dark:bg-zinc-900/95 dark:text-zinc-50`}
      style={{
        transform: `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)${isDragging ? ' scale(1.03)' : ''}`,
        borderColor: isPinned ? '#f59e0b' : `${color}88`,
        touchAction: 'none',
        contain: 'layout style',
      }}
    >
      <button
        type="button"
        onPointerDown={(e) => onStartDrag(e, node, true)}
        onClick={(e) => e.stopPropagation()}
        title={`Move ${node.label}`}
        aria-label={`Move ${node.label}`}
        style={{touchAction: 'none'}}
        className="flex h-7 w-4 shrink-0 cursor-grab items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-900/[0.08] hover:text-zinc-700 active:cursor-grabbing dark:hover:bg-white/[0.1] dark:hover:text-zinc-200"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>

      {linkedChar ? (
        <CharacterAvatar
          name={linkedChar.name}
          avatarUrl={linkedChar.avatarUrl}
          avatarFrame={linkedChar.avatarFrame}
          accentColor={linkedChar.accentColor}
          className="h-6 w-6 shrink-0 rounded-full"
          textClassName="text-[9px]"
        />
      ) : (
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{backgroundColor: color}}
          aria-hidden="true"
        />
      )}

      <span className="min-w-0 flex-1 whitespace-normal break-words pl-0.5 text-[12px] font-semibold leading-[1.3]">
        {node.label}
      </span>

      <button
        type="button"
        data-mm-node-action="pin"
        onClick={(e) => onTogglePin(e, node.id)}
        title={
          isPinned
            ? 'Pinned — stays fixed during Tidy Loose (click to unpin)'
            : 'Pin node so Tidy Loose leaves it here'
        }
        aria-label={isPinned ? `Unpin ${node.label}` : `Pin ${node.label}`}
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
          isPinned
            ? 'bg-amber-500/20 text-amber-600 dark:bg-amber-400/20 dark:text-amber-300'
            : 'text-zinc-400 opacity-65 hover:bg-amber-500/12 hover:text-amber-600 hover:opacity-100 group-hover:opacity-100 dark:hover:text-amber-300'
        }`}
      >
        {isPinned ? <Pin className="h-3 w-3" /> : <PinOff className="h-3 w-3" />}
      </button>

      <button
        type="button"
        data-mm-node-action="connect"
        onClick={(e) => onConnectClick(e, node.id)}
        title={isSource ? 'Cancel connection' : `Connect from ${node.label}`}
        aria-label={`Connect from ${node.label}`}
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
          isSource
            ? 'bg-[#007AFF] text-white'
            : 'text-zinc-400 hover:bg-[#007AFF]/15 hover:text-[#007AFF] dark:hover:text-[#5AC8FA]'
        }`}
      >
        <Link2 className="h-3 w-3" />
      </button>
    </div>
  );
});

interface MindMapSnapshot {
  nodes: MindMapNode[];
  edges: MindMapEdge[];
  categories: MindMapCategory[];
}

const MAX_UNDO_HISTORY = 40;
const HISTORY_COALESCE_MS = 600;

export function MindMapWorkspace({
  mindMaps,
  activeMindMapId,
  characters,
  timelines,
  worldEntries = [],
  onSelectMindMap,
  onChangeMindMaps,
  onCreateMindMap,
  onDeleteMindMap,
  onOpenCharacter,
  onOpenTimelineEvent,
  onOpenWorldEntry,
  onNotice,
}: MindMapWorkspaceProps) {
  const [pan, setPan] = useState({x: 0, y: 0});
  const [zoom, setZoom] = useState(1);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [cursorWorld, setCursorWorld] = useState<{x: number; y: number} | null>(null);

  const historyPastRef = useRef<Map<string, MindMapSnapshot[]>>(new Map());
  const historyFutureRef = useRef<Map<string, MindMapSnapshot[]>>(new Map());
  const lastHistoryPushRef = useRef<{mapId: string; key: string; at: number} | null>(null);
  const [, setHistoryVersion] = useState(0);

  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [addTab, setAddTab] = useState<'custom' | 'characters' | 'events' | 'world'>('custom');
  const [newNodeLabel, setNewNodeLabel] = useState('');
  const [newNodeCategoryId, setNewNodeCategoryId] = useState('');

  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(COLOR_SWATCHES[0]);

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [createMapOpen, setCreateMapOpen] = useState(false);
  const [createMapDraft, setCreateMapDraft] = useState('');

  const [edgeStyleDefault, setEdgeStyleDefault] = useState<MindMapEdgeStyle>('solid');
  const [posOverrides, setPosOverrides] = useState<Record<string, Point2D> | null>(null);
  const [draggingNodeIds, setDraggingNodeIds] = useState<string[]>([]);
  const [isArranging, setIsArranging] = useState(false);
  const [measuredBoxes, setMeasuredBoxes] = useState<Map<string, NodeBox>>(() => new Map());

  const handleMeasureNodeBox = useCallback((nodeId: string, halfW: number, halfH: number) => {
    const rw = Math.round(halfW);
    const rh = Math.round(halfH);
    setMeasuredBoxes((prev) => {
      const existing = prev.get(nodeId);
      if (
        existing &&
        Math.abs(existing.halfW - rw) < 2 &&
        Math.abs(existing.halfH - rh) < 2
      ) {
        return prev;
      }
      const next = new Map(prev);
      next.set(nodeId, {halfW: rw, halfH: rh});
      return next;
    });
  }, []);

  const stageRef = useRef<HTMLDivElement>(null);
  const worldLayerRef = useRef<HTMLDivElement>(null);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    lastX: number;
    lastY: number;
  } | null>(null);
  const nodeDragRef = useRef<{
    anchorId: string;
    nodeIds: string[];
    startClientX: number;
    startClientY: number;
    origPositions: Record<string, Point2D>;
    moved: boolean;
    lastPositions: Record<string, Point2D>;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const animRafRef = useRef<number | null>(null);
  const cameraRafRef = useRef<number | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const previewRafRef = useRef<number | null>(null);
  const pendingCursorWorldRef = useRef<Point2D | null>(null);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;
  const selectedNodeIdsRef = useRef(selectedNodeIds);
  selectedNodeIdsRef.current = selectedNodeIds;

  const activeMap = useMemo(
    () => mindMaps.find((m) => m.id === activeMindMapId) ?? mindMaps[0] ?? null,
    [mindMaps, activeMindMapId]
  );

  const categoryMap = useMemo(
    () => new Map((activeMap?.categories ?? []).map((c) => [c.id, c])),
    [activeMap?.categories]
  );

  const characterMap = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters]
  );

  const allTimelineEvents = useMemo(
    () =>
      timelines.flatMap((tl) =>
        tl.events.map((ev) => ({timelineId: tl.id, timelineName: tl.name, event: ev}))
      ),
    [timelines]
  );

  useEffect(() => {
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    setSelectedEdgeId(null);
    setConnectingFromId(null);
    setAddMenuOpen(false);
    setPosOverrides(null);
    setDraggingNodeIds([]);
    setIsArranging(false);
    lastHistoryPushRef.current = null;
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    if (cameraRafRef.current !== null) {
      cancelAnimationFrame(cameraRafRef.current);
      cameraRafRef.current = null;
    }
    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    if (previewRafRef.current !== null) {
      cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
    nodeDragRef.current = null;
    panDragRef.current = null;
    pendingCursorWorldRef.current = null;
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
  }, [activeMap?.id]);

  useEffect(() => {
    return () => {
      if (animRafRef.current !== null) {
        cancelAnimationFrame(animRafRef.current);
      }
      if (cameraRafRef.current !== null) {
        cancelAnimationFrame(cameraRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (activeMap && activeMap.categories.length > 0 && !newNodeCategoryId) {
      setNewNodeCategoryId(activeMap.categories[0].id);
    }
  }, [activeMap, newNodeCategoryId]);

  const selectSingleNode = useCallback((id: string | null) => {
    setSelectedNodeId(id);
    setSelectedNodeIds(id ? [id] : []);
  }, []);

  const cloneSnapshot = (map: MindMap): MindMapSnapshot => ({
    nodes: structuredClone(map.nodes),
    edges: structuredClone(map.edges),
    categories: structuredClone(map.categories),
  });

  const canUndo = activeMap ? (historyPastRef.current.get(activeMap.id)?.length ?? 0) > 0 : false;
  const canRedo = activeMap ? (historyFutureRef.current.get(activeMap.id)?.length ?? 0) > 0 : false;

  const updateMap = useCallback(
    (updater: (m: MindMap) => MindMap, recordHistory = false, coalesceKey?: string) => {
      if (!activeMap) return;
      if (recordHistory) {
        const nowMs = Date.now();
        const prevMeta = lastHistoryPushRef.current;
        const shouldCoalesce =
          Boolean(coalesceKey) &&
          prevMeta !== null &&
          prevMeta.mapId === activeMap.id &&
          prevMeta.key === coalesceKey &&
          nowMs - prevMeta.at < HISTORY_COALESCE_MS;
        if (!shouldCoalesce) {
          const snap = cloneSnapshot(activeMap);
          const past = historyPastRef.current.get(activeMap.id) ?? [];
          historyPastRef.current.set(activeMap.id, [...past.slice(-(MAX_UNDO_HISTORY - 1)), snap]);
          historyFutureRef.current.set(activeMap.id, []);
          setHistoryVersion((v) => v + 1);
        }
        lastHistoryPushRef.current = coalesceKey
          ? {mapId: activeMap.id, key: coalesceKey, at: nowMs}
          : null;
      }
      const now = new Date().toISOString();
      onChangeMindMaps(
        mindMaps.map((m) => (m.id === activeMap.id ? {...updater(m), updatedAt: now} : m))
      );
    },
    [activeMap, mindMaps, onChangeMindMaps]
  );

  const handleUndo = useCallback(() => {
    if (!activeMap) return;
    const past = historyPastRef.current.get(activeMap.id) ?? [];
    if (past.length === 0) return;
    const prevSnap = past[past.length - 1];
    const currentSnap = cloneSnapshot(activeMap);
    historyPastRef.current.set(activeMap.id, past.slice(0, -1));
    const future = historyFutureRef.current.get(activeMap.id) ?? [];
    historyFutureRef.current.set(activeMap.id, [currentSnap, ...future.slice(0, MAX_UNDO_HISTORY - 1)]);
    lastHistoryPushRef.current = null;
    setHistoryVersion((v) => v + 1);
    const now = new Date().toISOString();
    onChangeMindMaps(
      mindMaps.map((m) =>
        m.id === activeMap.id
          ? {
              ...m,
              nodes: prevSnap.nodes,
              edges: prevSnap.edges,
              categories: prevSnap.categories,
              updatedAt: now,
            }
          : m
      )
    );
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    setSelectedEdgeId(null);
  }, [activeMap, mindMaps, onChangeMindMaps]);

  const handleRedo = useCallback(() => {
    if (!activeMap) return;
    const future = historyFutureRef.current.get(activeMap.id) ?? [];
    if (future.length === 0) return;
    const nextSnap = future[0];
    const currentSnap = cloneSnapshot(activeMap);
    const past = historyPastRef.current.get(activeMap.id) ?? [];
    historyPastRef.current.set(activeMap.id, [...past.slice(-(MAX_UNDO_HISTORY - 1)), currentSnap]);
    historyFutureRef.current.set(activeMap.id, future.slice(1));
    lastHistoryPushRef.current = null;
    setHistoryVersion((v) => v + 1);
    const now = new Date().toISOString();
    onChangeMindMaps(
      mindMaps.map((m) =>
        m.id === activeMap.id
          ? {
              ...m,
              nodes: nextSnap.nodes,
              edges: nextSnap.edges,
              categories: nextSnap.categories,
              updatedAt: now,
            }
          : m
      )
    );
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    setSelectedEdgeId(null);
  }, [activeMap, mindMaps, onChangeMindMaps]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (connectingFromId) {
          e.preventDefault();
          setConnectingFromId(null);
          setCursorWorld(null);
        } else if (selectedNodeIds.length > 0 || selectedEdgeId) {
          e.preventDefault();
          setSelectedNodeId(null);
          setSelectedNodeIds([]);
          setSelectedEdgeId(null);
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeIds.length > 0 && activeMap) {
          e.preventDefault();
          const idSet = new Set(selectedNodeIds);
          const count = idSet.size;
          updateMap(
            (m) => ({
              ...m,
              nodes: m.nodes.filter((n) => !idSet.has(n.id)),
              edges: m.edges.filter((ed) => !idSet.has(ed.fromId) && !idSet.has(ed.toId)),
            }),
            true
          );
          setSelectedNodeId(null);
          setSelectedNodeIds([]);
          onNotice(`Deleted ${count} ${count === 1 ? 'node' : 'nodes'}.`);
        } else if (selectedEdgeId && activeMap) {
          e.preventDefault();
          updateMap((m) => ({...m, edges: m.edges.filter((ed) => ed.id !== selectedEdgeId)}), true);
          setSelectedEdgeId(null);
        }
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        if (activeMap && (historyPastRef.current.get(activeMap.id)?.length ?? 0) > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        if (activeMap && (historyFutureRef.current.get(activeMap.id)?.length ?? 0) > 0) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    connectingFromId,
    selectedNodeIds,
    selectedEdgeId,
    activeMap,
    updateMap,
    onNotice,
  ]);

  const activeMapRef = useRef(activeMap);
  activeMapRef.current = activeMap;
  const updateMapRef = useRef(updateMap);
  updateMapRef.current = updateMap;

  const screenToWorld = useCallback((clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return {x: 0, y: 0};
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    return {
      x: (clientX - rect.left - cx - panRef.current.x) / zoomRef.current,
      y: (clientY - rect.top - cy - panRef.current.y) / zoomRef.current,
    };
  }, []);

  // Global Pointer Listeners: zero-re-render direct DOM panning & rAF-coalesced node dragging
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      if (nodeDragRef.current) {
        const d = nodeDragRef.current;
        const rawDx = e.clientX - d.startClientX;
        const rawDy = e.clientY - d.startClientY;
        if (!d.moved && Math.hypot(rawDx, rawDy) < 4) return;
        if (!d.moved) {
          d.moved = true;
          suppressClickRef.current = true;
          setDraggingNodeIds(d.nodeIds);
          if (d.nodeIds.length === 1) {
            setSelectedNodeId(d.anchorId);
            setSelectedNodeIds([d.anchorId]);
          } else {
            setSelectedNodeId(null);
            setSelectedNodeIds(d.nodeIds);
          }
          setSelectedEdgeId(null);
          document.body.style.userSelect = 'none';
          document.body.style.cursor = 'grabbing';
        }
        const worldDx = Math.round(rawDx / zoomRef.current);
        const worldDy = Math.round(rawDy / zoomRef.current);
        const nextPos: Record<string, Point2D> = {};
        for (const id of d.nodeIds) {
          const orig = d.origPositions[id];
          if (orig) nextPos[id] = {x: orig.x + worldDx, y: orig.y + worldDy};
        }
        d.lastPositions = nextPos;
        if (dragRafRef.current === null) {
          dragRafRef.current = requestAnimationFrame(() => {
            dragRafRef.current = null;
            const active = nodeDragRef.current;
            if (active && active.moved) {
              setPosOverrides(active.lastPositions);
            }
          });
        }
        return;
      }
      if (panDragRef.current) {
        const p = panDragRef.current;
        const nextX = p.origX + (e.clientX - p.startX);
        const nextY = p.origY + (e.clientY - p.startY);
        p.lastX = nextX;
        p.lastY = nextY;
        panRef.current = {x: nextX, y: nextY};
        if (worldLayerRef.current) {
          worldLayerRef.current.style.transform = `translate3d(${nextX}px, ${nextY}px, 0) scale(${zoomRef.current})`;
        }
        if (stageRef.current) {
          stageRef.current.style.backgroundPosition = `${Math.round(nextX)}px ${Math.round(nextY)}px`;
        }
        return;
      }
      if (connectingFromId) {
        pendingCursorWorldRef.current = screenToWorld(e.clientX, e.clientY);
        if (previewRafRef.current === null) {
          previewRafRef.current = requestAnimationFrame(() => {
            previewRafRef.current = null;
            if (pendingCursorWorldRef.current) {
              setCursorWorld(pendingCursorWorldRef.current);
            }
          });
        }
      }
    };

    const handleUp = () => {
      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
      if (previewRafRef.current !== null) {
        cancelAnimationFrame(previewRafRef.current);
        previewRafRef.current = null;
      }
      const drag = nodeDragRef.current;
      if (drag && drag.moved) {
        const {lastPositions} = drag;
        updateMapRef.current(
          (m) => ({
            ...m,
            nodes: m.nodes.map((n) =>
              lastPositions[n.id] ? {...n, x: lastPositions[n.id].x, y: lastPositions[n.id].y} : n
            ),
          }),
          true
        );
        setPosOverrides(null);
        setDraggingNodeIds([]);
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
      const panDrag = panDragRef.current;
      if (panDrag && (panDrag.lastX !== panDrag.origX || panDrag.lastY !== panDrag.origY)) {
        setPan({x: panDrag.lastX, y: panDrag.lastY});
      }
      if (drag || panDrag) {
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
      }
      nodeDragRef.current = null;
      panDragRef.current = null;
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      if (dragRafRef.current !== null) cancelAnimationFrame(dragRafRef.current);
      if (previewRafRef.current !== null) cancelAnimationFrame(previewRafRef.current);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [connectingFromId, screenToWorld]);

  const posOverridesRef = useRef(posOverrides);
  posOverridesRef.current = posOverrides;
  const connectingFromIdRef = useRef(connectingFromId);
  connectingFromIdRef.current = connectingFromId;

  const startNodeDrag = useCallback((e: React.PointerEvent, node: MindMapNode, immediate = false) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (connectingFromIdRef.current) return;
    if ((e.target as HTMLElement).closest('button[data-mm-node-action]')) return;
    e.stopPropagation();
    if (immediate) e.preventDefault();
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
      setIsArranging(false);
      setPosOverrides(null);
    }

    const currentSel = selectedNodeIdsRef.current;
    const isPartOfMulti = currentSel.length > 1 && currentSel.includes(node.id) && !e.shiftKey;
    const dragIds = isPartOfMulti ? currentSel : [node.id];
    const mapNodes = activeMapRef.current?.nodes ?? [];
    const origPositions: Record<string, Point2D> = {};
    for (const id of dragIds) {
      const target = mapNodes.find((n) => n.id === id);
      if (target) {
        origPositions[id] = posOverridesRef.current?.[id] ?? {x: target.x, y: target.y};
      }
    }
    if (!origPositions[node.id]) {
      origPositions[node.id] = posOverridesRef.current?.[node.id] ?? {x: node.x, y: node.y};
    }

    nodeDragRef.current = {
      anchorId: node.id,
      nodeIds: dragIds,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origPositions,
      moved: immediate,
      lastPositions: {...origPositions},
    };
    if (immediate) {
      suppressClickRef.current = true;
      setDraggingNodeIds(dragIds);
      if (dragIds.length === 1) {
        setSelectedNodeId(node.id);
        setSelectedNodeIds([node.id]);
      } else {
        setSelectedNodeId(null);
      }
      setSelectedEdgeId(null);
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'grabbing';
    }
  }, []);

  const applyCameraImmediate = (px: number, py: number, z: number) => {
    panRef.current = {x: px, y: py};
    zoomRef.current = z;
    if (worldLayerRef.current) {
      worldLayerRef.current.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${z})`;
    }
    if (stageRef.current) {
      const dotSize = Math.max(8, Math.round(24 * z));
      stageRef.current.style.backgroundSize = `${dotSize}px ${dotSize}px`;
      stageRef.current.style.backgroundPosition = `${Math.round(px)}px ${Math.round(py)}px`;
    }
  };

  const cancelCameraAnim = (commitState = false) => {
    if (cameraRafRef.current !== null) {
      cancelAnimationFrame(cameraRafRef.current);
      cameraRafRef.current = null;
      if (commitState) {
        setPan({x: Math.round(panRef.current.x), y: Math.round(panRef.current.y)});
        setZoom(Number(zoomRef.current.toFixed(2)));
      }
    }
  };

  const animateCameraTo = (targetPanX: number, targetPanY: number, targetZoom: number) => {
    cancelCameraAnim(false);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      applyCameraImmediate(targetPanX, targetPanY, targetZoom);
      setPan({x: targetPanX, y: targetPanY});
      setZoom(targetZoom);
      return;
    }

    const startZoom = Math.max(0.05, zoomRef.current);
    const startPanX = panRef.current.x;
    const startPanY = panRef.current.y;
    const startCX = -startPanX / startZoom;
    const startCY = -startPanY / startZoom;
    const targetCX = -targetPanX / targetZoom;
    const targetCY = -targetPanY / targetZoom;
    const worldDist = Math.hypot(targetCX - startCX, targetCY - startCY);
    const zoomRatio = Math.max(startZoom / targetZoom, targetZoom / startZoom);

    // If already practically framed, glide smoothly without an unnecessary pull-back dip
    const skipDip = worldDist < 40 && zoomRatio < 1.12;
    const duration = skipDip ? 360 : Math.min(1150, Math.max(760, 680 + worldDist * 0.2));

    const startLogZ = Math.log(startZoom);
    const targetLogZ = Math.log(targetZoom);
    const minEndZoom = Math.min(startZoom, targetZoom);
    const dipRatio = Math.min(0.55, Math.max(0.24, worldDist / 1400));
    const midZoom = skipDip ? minEndZoom : Math.max(0.08, minEndZoom * (1 - dipRatio));
    const midLogZ = Math.log(midZoom);

    const smoothstep01 = (v: number) => {
      const x = Math.max(0, Math.min(1, v));
      return x * x * (3 - 2 * x);
    };
    const easeInOutCubic = (v: number) => {
      const x = Math.max(0, Math.min(1, v));
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    };

    const startTime = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      if (t >= 1) {
        applyCameraImmediate(targetPanX, targetPanY, targetZoom);
        setPan({x: targetPanX, y: targetPanY});
        setZoom(targetZoom);
        cameraRafRef.current = null;
        return;
      }

      let cx: number;
      let cy: number;
      let z: number;

      if (skipDip) {
        const u = easeInOutCubic(t);
        cx = startCX + (targetCX - startCX) * u;
        cy = startCY + (targetCY - startCY) * u;
        z = Math.exp(startLogZ + (targetLogZ - startLogZ) * u);
      } else {
        // 1) Pull back to midZoom, 2) glide across canvas while zoomed out, 3) zoom back into target
        const panU = easeInOutCubic((t - 0.14) / 0.72);
        cx = startCX + (targetCX - startCX) * panU;
        cy = startCY + (targetCY - startCY) * panU;

        let logZ: number;
        if (t < 0.4) {
          logZ = startLogZ + (midLogZ - startLogZ) * smoothstep01(t / 0.4);
        } else if (t < 0.56) {
          logZ = midLogZ;
        } else {
          logZ = midLogZ + (targetLogZ - midLogZ) * smoothstep01((t - 0.56) / 0.44);
        }
        z = Math.exp(logZ);
      }

      applyCameraImmediate(-cx * z, -cy * z, z);
      cameraRafRef.current = requestAnimationFrame(step);
    };

    cameraRafRef.current = requestAnimationFrame(step);
  };

  const startPan = (e: React.PointerEvent) => {
    cancelCameraAnim(true);
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-mm-interactive]')) return;
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    setSelectedEdgeId(null);
    if (connectingFromId) {
      setConnectingFromId(null);
      setCursorWorld(null);
    }
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: panRef.current.x,
      origY: panRef.current.y,
      lastX: panRef.current.x,
      lastY: panRef.current.y,
    };
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    cancelCameraAnim(true);
    const factor = e.deltaY < 0 ? 1.09 : 0.92;
    setZoom((prev) => Math.max(0.1, Math.min(2.2, Number((prev * factor).toFixed(2)))));
  };

  const resetView = () => {
    cancelCameraAnim(false);
    applyCameraImmediate(0, 0, 1);
    setPan({x: 0, y: 0});
    setZoom(1);
  };

  const fitToNodes = () => {
    const nodes = activeMap?.nodes ?? [];
    if (nodes.length === 0) {
      animateCameraTo(0, 0, 1);
      return;
    }
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const node of nodes) {
      const halfH = estimateNodeHalfH(node.label);
      minX = Math.min(minX, node.x - NODE_HALF_W);
      maxX = Math.max(maxX, node.x + NODE_HALF_W);
      minY = Math.min(minY, node.y - halfH);
      maxY = Math.max(maxY, node.y + halfH);
    }

    const contentW = Math.max(1, maxX - minX);
    const contentH = Math.max(1, maxY - minY);
    const padX = Math.max(56, Math.min(96, rect.width * 0.08));
    const padY = Math.max(56, Math.min(96, rect.height * 0.08));
    const availW = Math.max(120, rect.width - padX * 2);
    const availH = Math.max(120, rect.height - padY * 2);

    const rawZoom = Math.min(availW / contentW, availH / contentH);
    const nextZoom = Math.max(0.1, Math.min(1.25, Number(rawZoom.toFixed(2))));

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const nextPanX = Math.round(-centerX * nextZoom);
    const nextPanY = Math.round(-centerY * nextZoom);

    animateCameraTo(nextPanX, nextPanY, nextZoom);
  };

  const nextNodePosition = () => {
    const count = activeMap?.nodes.length ?? 0;
    const angle = count * 1.15;
    const radius = Math.min(260, 45 + count * 28);
    return {
      x: Math.round(Math.cos(angle) * radius - pan.x / zoom),
      y: Math.round(Math.sin(angle) * radius - pan.y / zoom),
    };
  };

  const handleAddCustomNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMap) return;
    const label = newNodeLabel.trim();
    if (!label) return;
    const pos = nextNodePosition();
    const catId = newNodeCategoryId || activeMap.categories[0]?.id || 'cat-idea';
    const node: MindMapNode = {
      id: generateId('mmn'),
      label,
      categoryId: catId,
      x: pos.x,
      y: pos.y,
    };
    updateMap((m) => ({...m, nodes: [...m.nodes, node]}), true);
    setNewNodeLabel('');
    selectSingleNode(node.id);
    setAddMenuOpen(false);
    onNotice(`Added "${label}" to mind map.`);
  };

  const handleImportCharacter = (char: CharacterProfile) => {
    if (!activeMap) return;
    const existing = activeMap.nodes.find((n) => n.linkedCharacterId === char.id);
    if (existing) {
      selectSingleNode(existing.id);
      setAddMenuOpen(false);
      onNotice(`"${char.name}" is already on this map.`);
      return;
    }
    const charCat =
      activeMap.categories.find((c) => c.name.toLowerCase() === 'character') ??
      activeMap.categories[0];
    const pos = nextNodePosition();
    const node: MindMapNode = {
      id: generateId('mmn'),
      label: char.name,
      notes: char.role || '',
      categoryId: charCat?.id ?? 'cat-character',
      x: pos.x,
      y: pos.y,
      linkedCharacterId: char.id,
    };
    updateMap((m) => ({...m, nodes: [...m.nodes, node]}), true);
    selectSingleNode(node.id);
    setAddMenuOpen(false);
    onNotice(`Added "${char.name}" to mind map.`);
  };

  const handleImportEvent = (timelineId: string, ev: Timeline['events'][number]) => {
    if (!activeMap) return;
    const existing = activeMap.nodes.find((n) => n.linkedEventId === ev.id);
    if (existing) {
      selectSingleNode(existing.id);
      setAddMenuOpen(false);
      onNotice(`"${ev.title}" is already on this map.`);
      return;
    }
    const evCat =
      activeMap.categories.find((c) => c.name.toLowerCase() === 'event') ??
      activeMap.categories[0];
    const pos = nextNodePosition();
    const node: MindMapNode = {
      id: generateId('mmn'),
      label: ev.title,
      notes: ev.dateLabel ? `${ev.dateLabel}${ev.summary ? ' — ' + ev.summary : ''}` : ev.summary,
      categoryId: evCat?.id ?? 'cat-event',
      x: pos.x,
      y: pos.y,
      linkedEventId: ev.id,
      linkedTimelineId: timelineId,
    };
    updateMap((m) => ({...m, nodes: [...m.nodes, node]}), true);
    selectSingleNode(node.id);
    setAddMenuOpen(false);
    onNotice(`Added "${ev.title}" to mind map.`);
  };

  const handleImportWorldEntry = (entry: WorldEntry) => {
    if (!activeMap) return;
    const existing = activeMap.nodes.find((n) => n.linkedWorldEntryId === entry.id);
    if (existing) {
      selectSingleNode(existing.id);
      setAddMenuOpen(false);
      onNotice(`"${entry.name}" is already on this map.`);
      return;
    }
    const matchingCat =
      activeMap.categories.find(
        (c) =>
          c.name.toLowerCase() === entry.kind.toLowerCase() ||
          (entry.kind === 'place' && c.name.toLowerCase().includes('place')) ||
          c.name.toLowerCase().includes('lore') ||
          c.name.toLowerCase().includes('world')
      ) ?? activeMap.categories[0];
    const pos = nextNodePosition();
    const node: MindMapNode = {
      id: generateId('mmn'),
      label: entry.name,
      notes: entry.summary || '',
      categoryId: matchingCat?.id ?? 'cat-idea',
      x: pos.x,
      y: pos.y,
      linkedWorldEntryId: entry.id,
    };
    updateMap((m) => ({...m, nodes: [...m.nodes, node]}), true);
    selectSingleNode(node.id);
    setAddMenuOpen(false);
    onNotice(`Added "${entry.name}" to mind map.`);
  };

  const handleConnectClick = useCallback((e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    if (!activeMap) return;
    const fromId = connectingFromIdRef.current;
    if (!fromId) {
      setConnectingFromId(nodeId);
      setSelectedNodeId(null);
      setSelectedNodeIds([]);
      setSelectedEdgeId(null);
      return;
    }
    if (fromId === nodeId) {
      setConnectingFromId(null);
      setCursorWorld(null);
      return;
    }
    const duplicate = activeMap.edges.some(
      (ed) =>
        (ed.fromId === fromId && ed.toId === nodeId) ||
        (ed.fromId === nodeId && ed.toId === fromId)
    );
    if (duplicate) {
      onNotice('Those two nodes are already connected.');
      setConnectingFromId(null);
      setCursorWorld(null);
      return;
    }
    const fromNode = activeMap.nodes.find((n) => n.id === fromId);
    const fromCat = fromNode ? categoryMap.get(fromNode.categoryId) : undefined;
    const edge: MindMapEdge = {
      id: generateId('mme'),
      fromId,
      toId: nodeId,
      style: edgeStyleDefault,
      color: fromCat?.color ?? '#0071e3',
      label: '',
    };
    updateMapRef.current((m) => ({...m, edges: [...m.edges, edge]}), true);
    setConnectingFromId(null);
    setCursorWorld(null);
    setSelectedEdgeId(edge.id);
  }, [activeMap, categoryMap, edgeStyleDefault, onNotice]);

  const handleNodeBodyClick = useCallback((e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (connectingFromIdRef.current) {
      handleConnectClick(e, nodeId);
      return;
    }
    if (e.shiftKey) {
      setSelectedNodeIds((prev) => {
        const exists = prev.includes(nodeId);
        const next = exists ? prev.filter((id) => id !== nodeId) : [...prev, nodeId];
        setSelectedNodeId(next.length === 1 ? next[0] : null);
        return next;
      });
      setSelectedEdgeId(null);
      return;
    }
    selectSingleNode(nodeId);
    setSelectedEdgeId(null);
  }, [handleConnectClick, selectSingleNode]);

  const handleTogglePin = useCallback((e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    updateMapRef.current(
      (m) => ({
        ...m,
        nodes: m.nodes.map((n) => (n.id === nodeId ? {...n, pinned: !n.pinned} : n)),
      }),
      true
    );
  }, []);

  const handlePinSelected = (pin: boolean) => {
    if (selectedNodeIds.length === 0) return;
    const idSet = new Set(selectedNodeIds);
    updateMap(
      (m) => ({
        ...m,
        nodes: m.nodes.map((n) => (idSet.has(n.id) ? {...n, pinned: pin} : n)),
      }),
      true
    );
    onNotice(`${pin ? 'Pinned' : 'Unpinned'} ${selectedNodeIds.length} nodes.`);
  };

  const handleDeleteSelected = () => {
    if (selectedNodeIds.length === 0) return;
    const idSet = new Set(selectedNodeIds);
    const count = idSet.size;
    updateMap(
      (m) => ({
        ...m,
        nodes: m.nodes.filter((n) => !idSet.has(n.id)),
        edges: m.edges.filter((ed) => !idSet.has(ed.fromId) && !idSet.has(ed.toId)),
      }),
      true
    );
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    onNotice(`Deleted ${count} ${count === 1 ? 'node' : 'nodes'}.`);
  };

  const handleSelectEdge = useCallback((edgeId: string) => {
    setSelectedEdgeId(edgeId);
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
  }, []);

  const handleArrangeLoose = () => {
    if (!activeMap) return;
    const looseCount = activeMap.nodes.filter((n) => !n.pinned).length;
    if (looseCount === 0 || activeMap.nodes.length <= 1) {
      onNotice('Pin fewer nodes to rearrange the loose ones.');
      return;
    }
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }

    const startPositions: Record<string, Point2D> = {};
    for (const n of activeMap.nodes) {
      startPositions[n.id] = posOverrides?.[n.id] ?? {x: n.x, y: n.y};
    }

    const workingNodes = activeMap.nodes.map((n) => ({
      ...n,
      x: startPositions[n.id].x,
      y: startPositions[n.id].y,
    }));
    const targets = computeTidyPositions(workingNodes, activeMap.edges, measuredBoxes);

    const movedAny = activeMap.nodes.some((n) => {
      if (n.pinned) return false;
      const s = startPositions[n.id];
      const t = targets[n.id];
      return Math.hypot(t.x - s.x, t.y - s.y) > 1;
    });

    if (!movedAny) {
      onNotice('Loose nodes are already cleanly arranged.');
      return;
    }

    setIsArranging(true);
    const duration = 440;
    const t0 = performance.now();

    const step = (now: number) => {
      const raw = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - raw, 3);
      const frame: Record<string, Point2D> = {};
      for (const n of activeMap.nodes) {
        if (n.pinned) {
          frame[n.id] = {x: n.x, y: n.y};
        } else {
          const s = startPositions[n.id];
          const t = targets[n.id];
          frame[n.id] = {
            x: s.x + (t.x - s.x) * eased,
            y: s.y + (t.y - s.y) * eased,
          };
        }
      }
      setPosOverrides(frame);

      if (raw < 1) {
        animRafRef.current = requestAnimationFrame(step);
      } else {
        animRafRef.current = null;
        setIsArranging(false);
        setPosOverrides(null);
        updateMapRef.current(
          (m) => ({
            ...m,
            nodes: m.nodes.map((n) =>
              n.pinned || !targets[n.id] ? n : {...n, x: targets[n.id].x, y: targets[n.id].y}
            ),
          }),
          true
        );
        const pinnedCount = activeMap.nodes.length - looseCount;
        onNotice(
          pinnedCount > 0
            ? `Tidied ${looseCount} loose node${looseCount === 1 ? '' : 's'} around ${pinnedCount} pinned.`
            : `Tidied ${looseCount} node${looseCount === 1 ? '' : 's'}.`
        );
      }
    };

    animRafRef.current = requestAnimationFrame(step);
  };

  const handleExportPng = () => {
    if (!activeMap || activeMap.nodes.length === 0) {
      onNotice('Add at least one node before exporting.', 'error');
      return;
    }

    const posMap = new Map<string, Point2D>();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of activeMap.nodes) {
      const halfH = estimateNodeHalfH(n.label);
      posMap.set(n.id, {x: n.x, y: n.y});
      minX = Math.min(minX, n.x - NODE_HALF_W);
      maxX = Math.max(maxX, n.x + NODE_HALF_W);
      minY = Math.min(minY, n.y - halfH);
      maxY = Math.max(maxY, n.y + halfH);
    }

    const pad = 72;
    const worldW = Math.max(240, maxX - minX + pad * 2);
    const worldH = Math.max(180, maxY - minY + pad * 2);
    const maxDim = 4096;
    const scale = Math.min(2, maxDim / Math.max(worldW, worldH));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(worldW * scale);
    canvas.height = Math.round(worldH * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onNotice('Could not create export canvas.', 'error');
      return;
    }

    const dark = document.documentElement.classList.contains('dark');
    ctx.scale(scale, scale);

    // Background + subtle dot grid
    ctx.fillStyle = dark ? '#0f1116' : '#f7f8fb';
    ctx.fillRect(0, 0, worldW, worldH);
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
    const gridStep = 28;
    for (let gx = gridStep / 2; gx < worldW; gx += gridStep) {
      for (let gy = gridStep / 2; gy < worldH; gy += gridStep) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Translate world coordinates into padded canvas space
    ctx.save();
    ctx.translate(-minX + pad, -minY + pad);

    // Precompute exact canvas node box heights so exported arrows kiss card borders cleanly
    const drawNodeW = NODE_HALF_W * 2;
    const lineHeight = 16;
    const exportBoxes = new Map<string, NodeBox>();
    const exportLines = new Map<string, string[]>();
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    for (const node of activeMap.nodes) {
      const maxTextW = drawNodeW - (node.linkedCharacterId ? 68 : 56);
      const lines = wrapCanvasText(ctx, node.label, maxTextW);
      exportLines.set(node.id, lines);
      const drawNodeH = Math.max(52, lines.length * lineHeight + 22);
      exportBoxes.set(node.id, {halfW: NODE_HALF_W, halfH: drawNodeH / 2});
    }

    const curves = computeAllEdgeCurves(activeMap.nodes, activeMap.edges, posMap, exportBoxes);

    // Edges
    for (const edge of activeMap.edges) {
      const geom = curves.get(edge.id);
      if (!geom) continue;
      ctx.save();
      ctx.strokeStyle = edge.color;
      ctx.lineWidth = edge.style === 'bold' ? 4 : 2.25;
      ctx.lineCap = edge.style === 'arrow' ? 'butt' : 'round';
      if (edge.style === 'dashed') ctx.setLineDash([8, 6]);
      else if (edge.style === 'dotted') ctx.setLineDash([2, 6]);
      const path = new Path2D(geom.d);
      ctx.stroke(path);
      ctx.setLineDash([]);

      if (edge.style === 'arrow') {
        const angle = geom.endAngle;
        const ex = geom.endX;
        const ey = geom.endY;
        ctx.fillStyle = edge.color;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(angle - 0.42) * 11, ey - Math.sin(angle - 0.42) * 11);
        ctx.lineTo(ex - Math.cos(angle + 0.42) * 11, ey - Math.sin(angle + 0.42) * 11);
        ctx.closePath();
        ctx.fill();
      }

      if (edge.label) {
        ctx.font = '600 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        const tw = ctx.measureText(edge.label).width;
        const pw = Math.max(48, tw + 20);
        const ph = 20;
        const rx = geom.labelX - pw / 2;
        const ry = geom.labelY - ph / 2;
        ctx.fillStyle = dark ? 'rgba(24,24,30,0.92)' : 'rgba(24,24,30,0.88)';
        ctx.strokeStyle = edge.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(rx, ry, pw, ph, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(edge.label, geom.labelX, geom.labelY + 0.5);
      }
      ctx.restore();
    }

    // Nodes (multi-line wrapped labels — never truncated)
    for (const node of activeMap.nodes) {
      const cat = categoryMap.get(node.categoryId);
      const color = cat?.color ?? '#0071e3';
      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const lines = exportLines.get(node.id) ?? [node.label];
      const box = exportBoxes.get(node.id) ?? {halfW: NODE_HALF_W, halfH: NODE_HALF_H};
      const drawNodeH = box.halfH * 2;
      const nx = node.x - NODE_HALF_W;
      const ny = node.y - drawNodeH / 2;

      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = dark ? '#18181b' : '#ffffff';
      ctx.strokeStyle = node.pinned ? '#f59e0b' : `${color}cc`;
      ctx.lineWidth = node.pinned ? 2 : 1.5;
      ctx.beginPath();
      ctx.roundRect(nx, ny, drawNodeW, drawNodeH, 16);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.stroke();

      // Category dot
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(nx + 20, node.y, 5, 0, Math.PI * 2);
      ctx.fill();

      // Multi-line label centered vertically inside node
      ctx.fillStyle = dark ? '#f4f4f5' : '#18181b';
      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const totalTextH = (lines.length - 1) * lineHeight;
      const firstLineY = node.y - totalTextH / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, nx + 34, firstLineY + idx * lineHeight);
      });

      if (node.pinned) {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(nx + drawNodeW - 14, node.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();

    canvas.toBlob((blob) => {
      if (!blob) {
        onNotice('Failed to export PNG image.', 'error');
        return;
      }
      const slug =
        activeMap.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'mind-map';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotice(`Exported "${slug}.png".`);
    }, 'image/png');
  };

  const handleDeleteNode = (nodeId: string) => {
    updateMap(
      (m) => ({
        ...m,
        nodes: m.nodes.filter((n) => n.id !== nodeId),
        edges: m.edges.filter((ed) => ed.fromId !== nodeId && ed.toId !== nodeId),
      }),
      true
    );
    setSelectedNodeId(null);
    setSelectedNodeIds((prev) => prev.filter((id) => id !== nodeId));
  };

  const handleDeleteEdge = (edgeId: string) => {
    updateMap((m) => ({...m, edges: m.edges.filter((ed) => ed.id !== edgeId)}), true);
    setSelectedEdgeId(null);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCatName.trim();
    if (!name || !activeMap) return;
    const cat: MindMapCategory = {id: generateId('mmc'), name, color: newCatColor};
    updateMap((m) => ({...m, categories: [...m.categories, cat]}));
    setNewCatName('');
    setNewNodeCategoryId(cat.id);
  };

  const selectedNode = activeMap?.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedEdge = activeMap?.edges.find((ed) => ed.id === selectedEdgeId) ?? null;
  const connectingSource = activeMap?.nodes.find((n) => n.id === connectingFromId) ?? null;
  const pinnedCount = activeMap ? activeMap.nodes.filter((n) => n.pinned).length : 0;
  const looseCount = activeMap ? activeMap.nodes.length - pinnedCount : 0;

  const displayPosMap = useMemo(() => {
    const map = new Map<string, Point2D>();
    if (!activeMap) return map;
    for (const n of activeMap.nodes) {
      map.set(n.id, posOverrides?.[n.id] ?? {x: n.x, y: n.y});
    }
    return map;
  }, [activeMap, posOverrides]);

  const edgeCurvesMap = useMemo(() => {
    if (!activeMap) return new Map<string, EdgeCurveGeom>();
    return computeAllEdgeCurves(activeMap.nodes, activeMap.edges, displayPosMap, measuredBoxes);
  }, [activeMap, displayPosMap, measuredBoxes]);

  const uniqueArrowColors = useMemo(() => {
    if (!activeMap) return [];
    const colors = new Set<string>();
    for (const ed of activeMap.edges) {
      if (ed.style === 'arrow') colors.add(ed.color);
    }
    return Array.from(colors);
  }, [activeMap]);

  if (!activeMap) {
    return (
      <div className="animate-glass-note flex h-full flex-col items-center justify-center p-8 text-center">
        <span className="glass-btn flex h-14 w-14 items-center justify-center rounded-3xl text-zinc-600 dark:text-zinc-200">
          <Share2 className="h-6 w-6" />
        </span>
        <h2
          className="mt-4 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
          style={{fontFamily: 'var(--font-display)'}}
        >
          No mind maps yet
        </h2>
        <p className="mt-1.5 max-w-sm text-sm text-zinc-600 dark:text-zinc-300/80">
          Connect characters, events, places, and factions visually with color-coded categories and custom line styles.
        </p>
        <button
          type="button"
          onClick={() => onCreateMindMap('Story Web')}
          className="glass-btn-primary mt-5 px-5 py-2 text-sm font-medium"
        >
          <Plus className="h-4 w-4" />
          New Mind Map
        </button>
      </div>
    );
  }

  return (
    <div className="animate-glass-note relative flex h-full min-h-0 flex-col overflow-hidden">
      {/* Top Toolbar */}
      <div className="shrink-0 border-b border-white/35 px-4 py-2.5 sm:px-5 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Map Selector */}
          <div className="flex min-w-0 items-center gap-1.5">
            <select
              value={activeMap.id}
              onChange={(e) => onSelectMindMap(e.target.value)}
              aria-label="Choose mind map"
              className="glass-input max-w-[190px] cursor-pointer py-1.5 pl-3 pr-7 text-sm font-semibold text-zinc-900 outline-none dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {mindMaps.map((m) => (
                <option
                  key={m.id}
                  value={m.id}
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  {m.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setCreateMapDraft('');
                setCreateMapOpen(true);
              }}
              title="New mind map"
              aria-label="New mind map"
              className="glass-icon-btn h-7 w-7"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRenameDraft(activeMap.name);
                setRenameOpen(true);
              }}
              title="Rename mind map"
              aria-label="Rename mind map"
              className="glass-icon-btn h-7 w-7"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            {mindMaps.length > 1 && (
              <button
                type="button"
                onClick={() => onDeleteMindMap(activeMap)}
                title="Delete mind map"
                aria-label="Delete mind map"
                className="glass-icon-btn h-7 w-7 hover:!bg-red-500/20 hover:!text-red-600 dark:hover:!text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-0.5 rounded-full bg-zinc-900/[0.06] p-0.5 dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                title="Undo (Cmd/Ctrl+Z)"
                aria-label="Undo"
                className="glass-icon-btn h-6 w-6 disabled:opacity-35"
              >
                <Undo2 className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!canRedo}
                title="Redo (Cmd/Ctrl+Shift+Z)"
                aria-label="Redo"
                className="glass-icon-btn h-6 w-6 disabled:opacity-35"
              >
                <Redo2 className="h-3 w-3" />
              </button>
            </div>

            <select
              value={edgeStyleDefault}
              onChange={(e) => setEdgeStyleDefault(e.target.value as MindMapEdgeStyle)}
              aria-label="Default line style"
              title="Default connection line style"
              className="glass-input hidden cursor-pointer py-1.5 pl-2.5 pr-6 text-xs text-zinc-700 outline-none sm:block dark:text-zinc-200"
            >
              {EDGE_STYLE_OPTIONS.map((opt) => (
                <option
                  key={opt.id}
                  value={opt.id}
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Line: {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleArrangeLoose}
              disabled={!activeMap || looseCount === 0 || activeMap.nodes.length <= 1 || isArranging}
              title={
                looseCount === 0
                  ? 'All nodes are pinned — unpin a node to rearrange it'
                  : 'Rearrange loose nodes cleanly while keeping pinned nodes fixed'
              }
              className="glass-btn px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Sparkles className={`h-3.5 w-3.5 ${isArranging ? 'animate-spin' : ''}`} />
              <span>Tidy Loose</span>
              {looseCount > 0 && pinnedCount > 0 && (
                <span className="ml-0.5 text-[10px] opacity-70">({looseCount})</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCategoriesOpen(true)}
              className="glass-btn px-3 py-1.5 text-xs font-medium"
            >
              <Palette className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Categories</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAddMenuOpen((prev) => !prev)}
                className="glass-btn-primary px-3.5 py-1.5 text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Node
              </button>

              {addMenuOpen && (
                <div
                  data-mm-interactive
                  className="absolute right-0 top-10 z-30 w-72 rounded-2xl border border-white/60 bg-white/94 p-3 shadow-[0_24px_56px_-16px_rgba(15,23,42,0.35)] backdrop-blur-md dark:border-white/15 dark:bg-zinc-900/95"
                >
                  <div className="mb-2.5 grid grid-cols-4 gap-1 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]">
                    {(
                      [
                        {id: 'custom', label: 'Custom'},
                        {id: 'characters', label: 'Cast'},
                        {id: 'events', label: 'Events'},
                        {id: 'world', label: 'World'},
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setAddTab(tab.id)}
                        className={`rounded-lg py-1 text-[11px] font-medium transition-colors ${
                          addTab === tab.id
                            ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                            : 'text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {addTab === 'custom' ? (
                    <form onSubmit={handleAddCustomNode} className="space-y-2.5">
                      <input
                        type="text"
                        autoFocus
                        value={newNodeLabel}
                        onChange={(e) => setNewNodeLabel(e.target.value)}
                        placeholder="Node name (place, faction, idea...)"
                        className="glass-input w-full px-3 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                      />
                      <select
                        value={newNodeCategoryId}
                        onChange={(e) => setNewNodeCategoryId(e.target.value)}
                        className="glass-input w-full cursor-pointer px-3 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                      >
                        {activeMap.categories.map((cat) => (
                          <option
                            key={cat.id}
                            value={cat.id}
                            className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                          >
                            {cat.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        disabled={!newNodeLabel.trim()}
                        className="glass-btn-primary w-full py-1.5 text-xs font-medium disabled:opacity-45"
                      >
                        Place on Canvas
                      </button>
                    </form>
                  ) : addTab === 'characters' ? (
                    <div className="max-h-56 space-y-1 overflow-y-auto">
                      {characters.length === 0 ? (
                        <p className="py-4 text-center text-xs text-zinc-500">
                          No characters added yet.
                        </p>
                      ) : (
                        characters.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleImportCharacter(c)}
                            className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs text-zinc-800 hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.1]"
                          >
                            <CharacterAvatar
                              name={c.name}
                              avatarUrl={c.avatarUrl}
                              avatarFrame={c.avatarFrame}
                              accentColor={c.accentColor}
                              className="h-6 w-6 shrink-0 rounded-full"
                              textClassName="text-[9px]"
                            />
                            <span className="truncate font-medium">{c.name}</span>
                          </button>
                        ))
                      )}
                    </div>
                  ) : addTab === 'events' ? (
                    <div className="max-h-56 space-y-1 overflow-y-auto">
                      {allTimelineEvents.length === 0 ? (
                        <p className="py-4 text-center text-xs text-zinc-500">
                          No timeline events yet.
                        </p>
                      ) : (
                        allTimelineEvents.map(({timelineId, timelineName, event}) => (
                          <button
                            key={event.id}
                            type="button"
                            onClick={() => handleImportEvent(timelineId, event)}
                            className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs text-zinc-800 hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.1]"
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{backgroundColor: event.color}}
                            />
                            <span className="min-w-0 flex-1 truncate">
                              <span className="block truncate font-medium">{event.title}</span>
                              <span className="block truncate text-[10px] text-zinc-500">
                                {event.dateLabel ? `${event.dateLabel} · ` : ''}
                                {timelineName}
                              </span>
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  ) : (
                    <div className="max-h-56 space-y-1 overflow-y-auto">
                      {worldEntries.length === 0 ? (
                        <p className="py-4 text-center text-xs text-zinc-500">
                          No World DB entries yet.
                        </p>
                      ) : (
                        worldEntries.map((entry) => (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => handleImportWorldEntry(entry)}
                            className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs text-zinc-800 hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.1]"
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{backgroundColor: entry.color || '#2e6a50'}}
                            />
                            <span className="min-w-0 flex-1 truncate">
                              <span className="block truncate font-medium">{entry.name}</span>
                              <span className="block truncate text-[10px] capitalize text-zinc-500">
                                {entry.kind}
                                {entry.subtype ? ` · ${entry.subtype}` : ''}
                              </span>
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={fitToNodes}
              disabled={activeMap.nodes.length === 0}
              title="Fit all nodes in view (finds lost nodes)"
              aria-label="Fit all nodes in view"
              className="glass-btn px-2.5 py-1.5 text-xs font-medium disabled:opacity-45"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Fit</span>
            </button>

            <button
              type="button"
              onClick={handleExportPng}
              disabled={activeMap.nodes.length === 0}
              title="Export mind map as PNG image"
              aria-label="Export mind map as PNG"
              className="glass-btn px-2.5 py-1.5 text-xs font-medium disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">PNG</span>
            </button>

            <div className="hidden items-center gap-0.5 rounded-full bg-zinc-900/[0.06] p-0.5 md:flex dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.1, Number((z - 0.15).toFixed(2))))}
                aria-label="Zoom out"
                className="glass-icon-btn h-6 w-6"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="w-10 text-center text-[11px] font-medium tabular-nums text-zinc-700 dark:text-zinc-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                aria-label="Zoom in"
                className="glass-icon-btn h-6 w-6"
              >
                <Plus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={resetView}
                title="Reset view"
                aria-label="Reset view"
                className="glass-icon-btn h-6 w-6"
              >
                <Crosshair className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Category Color Legend & Pin Status */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-600 dark:text-zinc-300/80">
          <div className="flex flex-wrap items-center gap-3">
            {activeMap.categories.map((cat) => (
              <span key={cat.id} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{backgroundColor: cat.color}}
                  aria-hidden="true"
                />
                <span>{cat.name}</span>
              </span>
            ))}
          </div>
          {activeMap.nodes.length > 0 && (
            <div className="inline-flex items-center gap-2 text-[10.5px] text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Pin className="h-3 w-3 text-amber-500" />
                {pinnedCount} pinned
              </span>
              <span>·</span>
              <span>{looseCount} loose</span>
            </div>
          )}
        </div>
      </div>

      {/* Connecting Mode Banner */}
      {connectingSource && (
        <div className="absolute left-1/2 top-24 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#007AFF]/45 bg-white/92 px-4 py-1.5 text-xs font-medium text-zinc-900 shadow-lg backdrop-blur-xl dark:border-[#5AC8FA]/45 dark:bg-zinc-900/92 dark:text-zinc-50">
          <Link2 className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#5AC8FA]" />
          <span>
            Tap another node to connect from <strong>{connectingSource.label}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              setConnectingFromId(null);
              setCursorWorld(null);
            }}
            className="text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Interactive Pan/Zoom Stage */}
      <div
        ref={stageRef}
        onPointerDown={startPan}
        onWheel={handleWheel}
        className="relative min-h-0 flex-1 cursor-grab overflow-hidden active:cursor-grabbing"
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(120,130,150,0.28) 1px, transparent 1px)',
          backgroundSize: `${Math.max(8, Math.round(24 * zoom))}px ${Math.max(8, Math.round(24 * zoom))}px`,
          backgroundPosition: `${Math.round(pan.x)}px ${Math.round(pan.y)}px`,
          touchAction: 'none',
        }}
      >
        {/* Empty canvas prompt */}
        {activeMap.nodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <Share2 className="mb-3 h-8 w-8 text-zinc-400/70" />
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
              Start mapping your story
            </p>
            <p className="mt-1 max-w-xs text-xs text-zinc-500 dark:text-zinc-400">
              Click <strong>Add Node</strong> to drop characters, events, or custom places, then use the link icon on any node to draw connections.
            </p>
          </div>
        )}

        {/* World Layer centered in stage */}
        <div
          ref={worldLayerRef}
          className="absolute left-1/2 top-1/2"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: '0 0',
            willChange: 'transform',
          }}
        >
          {/* SVG Connections Layer */}
          <svg
            className="pointer-events-none absolute -left-[2000px] -top-[2000px] overflow-visible"
            width={4000}
            height={4000}
            viewBox="-2000 -2000 4000 4000"
          >
            <defs>
              {uniqueArrowColors.map((color) => (
                <marker
                  key={`marker-${color}`}
                  id={`mm-arrow-${color.replace('#', '')}`}
                  markerWidth="10"
                  markerHeight="10"
                  viewBox="0 0 10 8"
                  refX="9"
                  refY="3.5"
                  orient="auto"
                  markerUnits="strokeWidth"
                >
                  <polygon points="0 0, 9 3.5, 0 7" fill={color} />
                </marker>
              ))}
            </defs>

            {activeMap.edges.map((edge) => {
              const geom = edgeCurvesMap.get(edge.id);
              if (!geom) return null;
              return (
                <MindMapEdgeItem
                  key={edge.id}
                  edge={edge}
                  geom={geom}
                  isSelected={selectedEdgeId === edge.id}
                  onSelect={handleSelectEdge}
                />
              );
            })}

            {/* Live dashed connection preview */}
            {connectingSource && cursorWorld && (() => {
              const srcPos = displayPosMap.get(connectingSource.id) ?? connectingSource;
              return (
                <line
                  x1={srcPos.x}
                  y1={srcPos.y}
                  x2={cursorWorld.x}
                  y2={cursorWorld.y}
                  stroke="#007AFF"
                  strokeWidth={2}
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                />
              );
            })()}
          </svg>

          {/* Nodes Layer */}
          {activeMap.nodes.map((node) => {
            const cat = categoryMap.get(node.categoryId);
            const color = cat?.color ?? '#0071e3';
            const pos = displayPosMap.get(node.id) ?? {x: node.x, y: node.y};
            const linkedChar = node.linkedCharacterId
              ? characterMap.get(node.linkedCharacterId)
              : undefined;

            return (
              <MindMapNodeCard
                key={node.id}
                node={node}
                x={pos.x}
                y={pos.y}
                color={color}
                isSelected={selectedNodeIds.includes(node.id)}
                isSource={connectingFromId === node.id}
                isDragging={draggingNodeIds.includes(node.id)}
                linkedChar={linkedChar}
                onStartDrag={startNodeDrag}
                onBodyClick={handleNodeBodyClick}
                onTogglePin={handleTogglePin}
                onConnectClick={handleConnectClick}
                onMeasureBox={handleMeasureNodeBox}
              />
            );
          })}
        </div>

        {/* Floating Inspector for Selected Node */}
        {selectedNode && (
          <div
            data-mm-interactive
            className="animate-drawer-right absolute right-3 top-3 z-20 w-64 rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-[0_20px_50px_-16px_rgba(15,23,42,0.35)] dark:border-white/15 dark:bg-zinc-900/95"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Node
              </span>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                aria-label="Close inspector"
                className="glass-icon-btn h-6 w-6"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              <input
                type="text"
                value={selectedNode.label}
                onChange={(e) =>
                  updateMap(
                    (m) => ({
                      ...m,
                      nodes: m.nodes.map((n) =>
                        n.id === selectedNode.id ? {...n, label: e.target.value} : n
                      ),
                    }),
                    true,
                    `node-label:${selectedNode.id}`
                  )
                }
                aria-label="Node label"
                className="glass-input w-full px-2.5 py-1.5 text-xs font-medium text-zinc-900 outline-none dark:text-zinc-100"
              />
              <select
                value={selectedNode.categoryId}
                onChange={(e) =>
                  updateMap(
                    (m) => ({
                      ...m,
                      nodes: m.nodes.map((n) =>
                        n.id === selectedNode.id ? {...n, categoryId: e.target.value} : n
                      ),
                    }),
                    true
                  )
                }
                aria-label="Node category"
                className="glass-input w-full cursor-pointer px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
              >
                {activeMap.categories.map((cat) => (
                  <option
                    key={cat.id}
                    value={cat.id}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {cat.name}
                  </option>
                ))}
              </select>
              <textarea
                rows={3}
                value={selectedNode.notes ?? ''}
                onChange={(e) =>
                  updateMap(
                    (m) => ({
                      ...m,
                      nodes: m.nodes.map((n) =>
                        n.id === selectedNode.id ? {...n, notes: e.target.value} : n
                      ),
                    }),
                    true,
                    `node-notes:${selectedNode.id}`
                  )
                }
                placeholder="Notes..."
                className="glass-input w-full resize-none px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
              />

              {selectedNode.linkedCharacterId && (
                <button
                  type="button"
                  onClick={() => onOpenCharacter(selectedNode.linkedCharacterId!)}
                  className="glass-btn w-full py-1.5 text-xs font-medium"
                >
                  <Users className="h-3.5 w-3.5" />
                  Open Character
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </button>
              )}

              {selectedNode.linkedEventId && selectedNode.linkedTimelineId && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenTimelineEvent(selectedNode.linkedTimelineId!, selectedNode.linkedEventId!)
                  }
                  className="glass-btn w-full py-1.5 text-xs font-medium"
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  Open Event
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </button>
              )}

              {worldEntries.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
                    Linked World DB Entry
                  </label>
                  <select
                    value={selectedNode.linkedWorldEntryId ?? ''}
                    onChange={(e) =>
                      updateMap(
                        (m) => ({
                          ...m,
                          nodes: m.nodes.map((n) =>
                            n.id === selectedNode.id
                              ? {...n, linkedWorldEntryId: e.target.value || undefined}
                              : n
                          ),
                        }),
                        true
                      )
                    }
                    className="glass-input w-full cursor-pointer px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                  >
                    <option
                      value=""
                      className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      None
                    </option>
                    {worldEntries.map((entry) => (
                      <option
                        key={entry.id}
                        value={entry.id}
                        className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                      >
                        {entry.name} ({entry.kind})
                      </option>
                    ))}
                  </select>
                  {selectedNode.linkedWorldEntryId && onOpenWorldEntry && (
                    <button
                      type="button"
                      onClick={() => onOpenWorldEntry(selectedNode.linkedWorldEntryId!)}
                      className="glass-btn w-full py-1.5 text-xs font-medium"
                    >
                      <FlaskConical className="h-3.5 w-3.5" />
                      Open World Entry
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={(e) => handleTogglePin(e, selectedNode.id)}
                className={`glass-btn w-full py-1.5 text-xs font-medium ${
                  selectedNode.pinned
                    ? '!border-amber-500/45 !bg-amber-500/15 !text-amber-700 dark:!text-amber-300'
                    : ''
                }`}
              >
                {selectedNode.pinned ? (
                  <>
                    <Pin className="h-3.5 w-3.5" />
                    Pinned to board (Unpin)
                  </>
                ) : (
                  <>
                    <PinOff className="h-3.5 w-3.5" />
                    Pin to board
                  </>
                )}
              </button>

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={(e) => handleConnectClick(e, selectedNode.id)}
                  className="glass-btn flex-1 py-1.5 text-xs font-medium"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  Connect
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteNode(selectedNode.id)}
                  aria-label="Delete node"
                  className="glass-btn h-8 w-8 p-0 text-red-600 hover:!bg-red-500/15 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating Inspector for Selected Edge */}
        {selectedEdge && (
          <div
            data-mm-interactive
            className="animate-drawer-right absolute right-3 top-3 z-20 w-64 rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-[0_20px_50px_-16px_rgba(15,23,42,0.35)] dark:border-white/15 dark:bg-zinc-900/95"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Connection
              </span>
              <button
                type="button"
                onClick={() => setSelectedEdgeId(null)}
                aria-label="Close connection editor"
                className="glass-icon-btn h-6 w-6"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              <input
                type="text"
                value={selectedEdge.label ?? ''}
                onChange={(e) =>
                  updateMap(
                    (m) => ({
                      ...m,
                      edges: m.edges.map((ed) =>
                        ed.id === selectedEdge.id ? {...ed, label: e.target.value} : ed
                      ),
                    }),
                    true,
                    `edge-label:${selectedEdge.id}`
                  )
                }
                placeholder="Label (e.g. rival, caused, ally)"
                className="glass-input w-full px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
              />
              <div>
                <span className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                  Line style
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {EDGE_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        updateMap(
                          (m) => ({
                            ...m,
                            edges: m.edges.map((ed) =>
                              ed.id === selectedEdge.id ? {...ed, style: opt.id} : ed
                            ),
                          }),
                          true
                        )
                      }
                      className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                        selectedEdge.style === opt.id
                          ? 'border-[#007AFF] bg-[#007AFF]/12 text-[#0058B8] dark:border-[#5AC8FA] dark:text-[#5AC8FA]'
                          : 'border-zinc-900/10 text-zinc-600 hover:bg-zinc-900/[0.05] dark:border-white/12 dark:text-zinc-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                  Color
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() =>
                        updateMap(
                          (m) => ({
                            ...m,
                            edges: m.edges.map((ed) =>
                              ed.id === selectedEdge.id ? {...ed, color: swatch} : ed
                            ),
                          }),
                          true
                        )
                      }
                      aria-label={`Color ${swatch}`}
                      className={`h-6 w-6 rounded-full transition-transform ${
                        selectedEdge.color === swatch ? 'scale-110 ring-2 ring-zinc-900/60 dark:ring-white' : ''
                      }`}
                      style={{backgroundColor: swatch}}
                    />
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteEdge(selectedEdge.id)}
                className="glass-btn w-full py-1.5 text-xs font-medium text-red-600 hover:!bg-red-500/15 dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Line
              </button>
            </div>
          </div>
        )}

        {/* Multi-Select Floating Bar */}
        {selectedNodeIds.length > 1 && (
          <div
            data-mm-interactive
            className="absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/65 bg-white/94 px-3.5 py-1.5 text-xs font-medium text-zinc-900 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.38)] backdrop-blur-md dark:border-white/15 dark:bg-zinc-900/94 dark:text-zinc-50"
          >
            <span className="tabular-nums text-[#0058B8] dark:text-[#5AC8FA]">
              {selectedNodeIds.length} selected
            </span>
            <span className="h-3.5 w-px bg-zinc-900/15 dark:bg-white/15" />
            <button
              type="button"
              onClick={() => handlePinSelected(true)}
              className="rounded-full px-2 py-0.5 text-[11px] hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.1]"
            >
              Pin
            </button>
            <button
              type="button"
              onClick={() => handlePinSelected(false)}
              className="rounded-full px-2 py-0.5 text-[11px] hover:bg-zinc-900/[0.06] dark:hover:bg-white/[0.1]"
            >
              Unpin
            </button>
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="rounded-full px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-500/12 dark:text-red-400"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedNodeId(null);
                setSelectedNodeIds([]);
              }}
              aria-label="Clear selection"
              className="glass-icon-btn h-5 w-5"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* Categories Modal */}
      {categoriesOpen && (
        <div
          className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setCategoriesOpen(false)}
        >
          <div
            className="animate-glass-modal w-full max-w-md rounded-3xl border border-white/55 bg-white/96 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3
                className="text-lg font-semibold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                Mind Map Categories
              </h3>
              <button
                type="button"
                onClick={() => setCategoriesOpen(false)}
                className="glass-icon-btn h-7 w-7"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-60 space-y-2 overflow-y-auto">
              {activeMap.categories.map((cat) => (
                <div key={cat.id} className="flex items-center gap-2">
                  <input
                    type="color"
                    value={cat.color}
                    onChange={(e) =>
                      updateMap(
                        (m) => ({
                          ...m,
                          categories: m.categories.map((c) =>
                            c.id === cat.id ? {...c, color: e.target.value} : c
                          ),
                        }),
                        true,
                        `cat-color:${cat.id}`
                      )
                    }
                    aria-label={`Color for ${cat.name}`}
                    className="h-8 w-8 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) =>
                      updateMap(
                        (m) => ({
                          ...m,
                          categories: m.categories.map((c) =>
                            c.id === cat.id ? {...c, name: e.target.value} : c
                          ),
                        }),
                        true,
                        `cat-name:${cat.id}`
                      )
                    }
                    className="glass-input flex-1 px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                  />
                  {activeMap.categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateMap(
                          (m) => ({
                            ...m,
                            categories: m.categories.filter((c) => c.id !== cat.id),
                          }),
                          true
                        )
                      }
                      aria-label={`Delete ${cat.name}`}
                      className="glass-icon-btn h-7 w-7 hover:!text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAddCategory} className="mt-4 flex items-center gap-2 border-t border-zinc-900/10 pt-3 dark:border-white/10">
              <input
                type="color"
                value={newCatColor}
                onChange={(e) => setNewCatColor(e.target.value)}
                className="h-8 w-8 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                aria-label="New category color"
              />
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category..."
                className="glass-input flex-1 px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
              />
              <button
                type="submit"
                disabled={!newCatName.trim()}
                className="glass-btn-primary px-3 py-1.5 text-xs font-medium disabled:opacity-45"
              >
                Add
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Rename Mind Map Modal */}
      {renameOpen && (
        <div
          className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setRenameOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const next = renameDraft.trim();
              if (!next) return;
              updateMap((m) => ({...m, name: next}));
              setRenameOpen(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="animate-glass-modal w-full max-w-sm space-y-3 rounded-3xl border border-white/55 bg-white/96 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
          >
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Rename Mind Map
            </h3>
            <input
              type="text"
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="glass-input w-full px-3 py-2 text-sm text-zinc-900 outline-none dark:text-zinc-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameOpen(false)}
                className="glass-btn px-3.5 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary px-4 py-1.5 text-xs font-medium">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Mind Map Modal */}
      {createMapOpen && (
        <div
          className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setCreateMapOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const next = createMapDraft.trim();
              if (!next) return;
              onCreateMindMap(next);
              setCreateMapOpen(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="animate-glass-modal w-full max-w-sm space-y-3 rounded-3xl border border-white/55 bg-white/96 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
          >
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              New Mind Map
            </h3>
            <input
              type="text"
              autoFocus
              value={createMapDraft}
              onChange={(e) => setCreateMapDraft(e.target.value)}
              placeholder="e.g. Character Web, Book 1 Arc..."
              className="glass-input w-full px-3 py-2 text-sm text-zinc-900 outline-none dark:text-zinc-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateMapOpen(false)}
                className="glass-btn px-3.5 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary px-4 py-1.5 text-xs font-medium">
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
