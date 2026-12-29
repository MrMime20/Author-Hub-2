import type {CSSProperties} from 'react';
import type {ImageFrame} from '../types.ts';

export const DEFAULT_IMAGE_FRAME: ImageFrame = {x: 50, y: 50, zoom: 1};
export const DEFAULT_PORTRAIT_FRAME: ImageFrame = {x: 50, y: 0, zoom: 1};

export function clampFrameCoord(val: number): number {
  if (!Number.isFinite(val)) return 50;
  return Math.max(0, Math.min(100, Math.round(val * 10) / 10));
}

export function clampFrameZoom(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return Math.max(1, Math.min(3, Math.round(val * 100) / 100));
}

export function normalizeImageFrame(raw: unknown): ImageFrame | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const f = raw as Record<string, unknown>;
  const x = typeof f.x === 'number' ? f.x : Number(f.x);
  const y = typeof f.y === 'number' ? f.y : Number(f.y);
  const zoom = typeof f.zoom === 'number' ? f.zoom : 1;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  return {
    x: clampFrameCoord(x),
    y: clampFrameCoord(y),
    zoom: clampFrameZoom(zoom),
  };
}

/**
 * Computes exact, gap-free CSS positioning for an `object-cover` <img>.
 * Because `object-position: x% y%` anchors image point (x%, y%) to container point (x%, y%),
 * applying `scale(zoom)` with `transform-origin: x% y%` keeps that focal point fixed
 * and mathematically guarantees zero empty letterbox bars for any zoom >= 1.
 */
export function getImageFrameStyle(
  frame?: ImageFrame | null,
  fallback: ImageFrame = DEFAULT_IMAGE_FRAME
): CSSProperties {
  const f = frame ? normalizeImageFrame(frame) ?? fallback : fallback;
  const style: CSSProperties = {
    objectPosition: `${f.x}% ${f.y}%`,
  };
  if (f.zoom > 1.001) {
    style.transform = `scale(${f.zoom})`;
    style.transformOrigin = `${f.x}% ${f.y}%`;
  }
  return style;
}

/**
 * Computes exact visible window rectangle in normalized [0..1] coordinates of the full image.
 * Used both for the live full-image minimap indicator and SVG/canvas previews.
 */
export function getVisibleRectInImage(
  naturalW: number,
  naturalH: number,
  boxW: number,
  boxH: number,
  frame: ImageFrame
): {x: number; y: number; w: number; h: number} {
  if (naturalW <= 0 || naturalH <= 0 || boxW <= 0 || boxH <= 0) {
    return {x: 0, y: 0, w: 1, h: 1};
  }
  const coverScale = Math.max(boxW / naturalW, boxH / naturalH);
  const bw = naturalW * coverScale;
  const bh = naturalH * coverScale;
  const z = clampFrameZoom(frame.zoom);
  const renderedW = bw * z;
  const renderedH = bh * z;
  const fx = clampFrameCoord(frame.x) / 100;
  const fy = clampFrameCoord(frame.y) / 100;

  const leftPx = (renderedW - boxW) * fx;
  const topPx = (renderedH - boxH) * fy;

  return {
    x: Math.max(0, Math.min(1, leftPx / renderedW)),
    y: Math.max(0, Math.min(1, topPx / renderedH)),
    w: Math.max(0.01, Math.min(1, boxW / renderedW)),
    h: Math.max(0.01, Math.min(1, boxH / renderedH)),
  };
}

/**
 * Prepares a NON-DESTRUCTIVE image URL. Never crops any pixel.
 * - If no rotation/flip is applied and the source already fits within maxDim,
 *   returns the original source string 100% untouched.
 * - If rotated/flipped or exceeding maxDim, transforms the ENTIRE full image.
 */
export async function prepareNonDestructiveImage(
  src: string,
  imgEl: HTMLImageElement,
  opts?: {
    maxDim?: number;
    rotation?: number;
    flipX?: boolean;
    mime?: 'image/jpeg' | 'image/png';
    quality?: number;
  }
): Promise<string> {
  const maxDim = opts?.maxDim ?? 1600;
  const rotation = (((opts?.rotation ?? 0) % 360) + 360) % 360;
  const flipX = Boolean(opts?.flipX);
  const mime = opts?.mime ?? 'image/jpeg';
  const quality = opts?.quality ?? 0.9;

  const nw = imgEl.naturalWidth;
  const nh = imgEl.naturalHeight;
  if (nw <= 0 || nh <= 0) return src;

  const swap = rotation === 90 || rotation === 270;
  const targetNaturalW = swap ? nh : nw;
  const targetNaturalH = swap ? nw : nh;
  const needsResize = Math.max(targetNaturalW, targetNaturalH) > maxDim;
  const needsTransform = rotation !== 0 || flipX;

  // Keep untouched original pixels & URL when no transform or resize is needed
  if (!needsTransform && !needsResize) {
    return src;
  }

  const scale = needsResize ? maxDim / Math.max(targetNaturalW, targetNaturalH) : 1;
  const outW = Math.max(1, Math.round(targetNaturalW * scale));
  const outH = Math.max(1, Math.round(targetNaturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;

  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, outW, outH);
  }

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.scale(flipX ? -scale : scale, scale);
  ctx.drawImage(imgEl, -nw / 2, -nh / 2, nw, nh);
  ctx.restore();

  try {
    return mime === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', quality);
  } catch {
    // Cross-origin tainted canvas fallback: return original URL intact
    return src;
  }
}
