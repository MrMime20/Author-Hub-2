import {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  Check,
  FlipHorizontal2,
  Move,
  RotateCcw,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {ImageFrame} from '../types.ts';
import {
  clampFrameCoord,
  clampFrameZoom,
  DEFAULT_IMAGE_FRAME,
  getImageFrameStyle,
  getVisibleRectInImage,
  prepareNonDestructiveImage,
} from '../utils/imageFrame.ts';

export function readFileAsRawDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    return Promise.reject(new Error('Please choose an image file.'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

export type CropAspectPreset = 'free' | '1:1' | '2:3' | '4:3' | '16:9';

export interface ImageCropModalProps {
  open: boolean;
  /** Full source image URL/data URL to reposition & frame non-destructively. */
  src: string | null;
  title?: string;
  defaultAspect?: CropAspectPreset;
  /** Starting framing state when reopening an already-positioned image. */
  initialFrame?: ImageFrame | null;
  /** Fallback frame when no saved frame exists (e.g. top-aligned for portraits). */
  fallbackFrame?: ImageFrame;
  /** Max longest dimension when resizing oversized uploads or applying rotate/flip. */
  defaultMaxDim?: number;
  /** Output format when rotating/flipping or resizing oversized uploads. */
  outputMime?: 'image/jpeg' | 'image/png';
  outputQuality?: number;
  /** When true (e.g. base world maps), preserve the entire full canvas with no frame crop. */
  preserveFullCanvas?: boolean;
  onCancel: () => void;
  onConfirm: (dataUrl: string, frame: ImageFrame) => void;
}

const ASPECT_RATIO_MAP: Record<Exclude<CropAspectPreset, 'free'>, number> = {
  '1:1': 1,
  '2:3': 2 / 3,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
};

const QUICK_POSITIONS: Array<{label: string; x: number; y: number}> = [
  {label: 'Top', x: 50, y: 0},
  {label: 'Left', x: 0, y: 50},
  {label: 'Center', x: 50, y: 50},
  {label: 'Right', x: 100, y: 50},
  {label: 'Bottom', x: 50, y: 100},
];

export function ImageCropModal({
  open,
  src,
  title = 'Reposition & Frame Image',
  defaultAspect = 'free',
  initialFrame,
  fallbackFrame = DEFAULT_IMAGE_FRAME,
  defaultMaxDim = 1600,
  outputMime = 'image/jpeg',
  outputQuality = 0.9,
  preserveFullCanvas = false,
  onCancel,
  onConfirm,
}: ImageCropModalProps) {
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [frame, setFrame] = useState<ImageFrame>(initialFrame ?? fallbackFrame);
  const [rotation, setRotation] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [boxSize, setBoxSize] = useState({w: 360, h: 240});

  const frameBoxRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Load raw image dimensions once
  useEffect(() => {
    if (!open || !src) {
      setImgEl(null);
      setPreviewSrc(null);
      return;
    }
    let alive = true;
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      if (!alive) return;
      setImgEl(im);
      setPreviewSrc(src);
      setFrame(initialFrame ?? fallbackFrame);
      setRotation(0);
      setFlipX(false);
    };
    im.onerror = () => {
      if (!alive) return;
      // Fallback: still allow previewing without canvas readback if CORS blocks anonymous
      setImgEl(null);
      setPreviewSrc(src);
      setFrame(initialFrame ?? fallbackFrame);
      setRotation(0);
      setFlipX(false);
    };
    im.src = src;
    return () => {
      alive = false;
    };
  }, [open, src, initialFrame, fallbackFrame]);

  // Escape closes cleanly
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  // Keep preview URL synced when user rotates/flips (lossless full-image transform, zero crop)
  useEffect(() => {
    if (!open || !src || !imgEl) return;
    if (rotation === 0 && !flipX) {
      setPreviewSrc(src);
      return;
    }
    let alive = true;
    void prepareNonDestructiveImage(src, imgEl, {
      maxDim: Math.max(defaultMaxDim, imgEl.naturalWidth, imgEl.naturalHeight, 1600),
      rotation,
      flipX,
      mime: outputMime,
      quality: outputQuality,
    }).then((next) => {
      if (alive) setPreviewSrc(next);
    });
    return () => {
      alive = false;
    };
  }, [open, src, imgEl, rotation, flipX, defaultMaxDim, outputMime, outputQuality]);

  // Compute effective natural dimensions after rotation
  const effectiveNatural = useMemo(() => {
    const nw = imgEl?.naturalWidth ?? 1200;
    const nh = imgEl?.naturalHeight ?? 800;
    const swap = Math.abs(rotation) % 180 === 90;
    return swap ? {w: nh, h: nw} : {w: nw, h: nh};
  }, [imgEl, rotation]);

  // Exact aspect ratio of the visible viewport frame
  const targetRatio = useMemo(() => {
    if (preserveFullCanvas) {
      return Math.max(0.4, Math.min(2.6, effectiveNatural.w / Math.max(1, effectiveNatural.h)));
    }
    if (defaultAspect !== 'free') return ASPECT_RATIO_MAP[defaultAspect];
    // For World Codex / free entries, match the rendered card banner aspect (wide ~2.2:1 or image ratio)
    return 16 / 9;
  }, [preserveFullCanvas, defaultAspect, effectiveNatural.w, effectiveNatural.h]);

  // Track exact rendered pixel size of the preview frame for 1:1 drag accuracy
  useEffect(() => {
    const el = frameBoxRef.current;
    if (!el || !open) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoxSize({w: rect.width, h: rect.height});
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, targetRatio, previewSrc]);

  const overflow = useMemo(() => {
    const coverScale = Math.max(
      boxSize.w / Math.max(1, effectiveNatural.w),
      boxSize.h / Math.max(1, effectiveNatural.h)
    );
    const renderedW = effectiveNatural.w * coverScale * frame.zoom;
    const renderedH = effectiveNatural.h * coverScale * frame.zoom;
    return {
      x: Math.max(0, renderedW - boxSize.w),
      y: Math.max(0, renderedH - boxSize.h),
    };
  }, [boxSize.w, boxSize.h, effectiveNatural.w, effectiveNatural.h, frame.zoom]);

  const canDragX = !preserveFullCanvas && overflow.x > 0.5;
  const canDragY = !preserveFullCanvas && overflow.y > 0.5;

  const minimapRect = useMemo(
    () =>
      getVisibleRectInImage(
        effectiveNatural.w,
        effectiveNatural.h,
        boxSize.w,
        boxSize.h,
        frame
      ),
    [effectiveNatural.w, effectiveNatural.h, boxSize.w, boxSize.h, frame]
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    if (preserveFullCanvas) return;
    e.preventDefault();
    setDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: frame.x,
      origY: frame.y,
    };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;

    // Exact algebraic match to `object-position: x% y%` + `transform: scale(zoom)` with `transform-origin: x% y%`
    const nextX =
      overflow.x > 0.5
        ? clampFrameCoord(dragRef.current.origX - (dx / overflow.x) * 100)
        : dragRef.current.origX;
    const nextY =
      overflow.y > 0.5
        ? clampFrameCoord(dragRef.current.origY - (dy / overflow.y) * 100)
        : dragRef.current.origY;

    setFrame((prev) => ({...prev, x: nextX, y: nextY}));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const handleMinimapInteract = (e: React.PointerEvent) => {
    if (preserveFullCanvas || !minimapRef.current) return;
    if (e.buttons !== 1 && e.type === 'pointermove') return;
    const rect = minimapRef.current.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const clickY = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    // Convert desired window center into exact object-position focal percentage
    const maxLeft = Math.max(0, 1 - minimapRect.w);
    const maxTop = Math.max(0, 1 - minimapRect.h);
    const targetLeft = Math.max(0, Math.min(maxLeft, clickX - minimapRect.w / 2));
    const targetTop = Math.max(0, Math.min(maxTop, clickY - minimapRect.h / 2));
    setFrame((prev) => ({
      ...prev,
      x: maxLeft > 0.001 ? clampFrameCoord((targetLeft / maxLeft) * 100) : 50,
      y: maxTop > 0.001 ? clampFrameCoord((targetTop / maxTop) * 100) : 50,
    }));
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (preserveFullCanvas) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setFrame((prev) => ({...prev, zoom: clampFrameZoom(prev.zoom + delta)}));
  };

  const handleReset = () => {
    setFrame(fallbackFrame);
    setRotation(0);
    setFlipX(false);
  };

  const handleApply = async () => {
    if (!src) return;
    setSaving(true);
    try {
      const nextUrl = imgEl
        ? await prepareNonDestructiveImage(src, imgEl, {
            maxDim: defaultMaxDim,
            rotation,
            flipX,
            mime: outputMime,
            quality: outputQuality,
          })
        : src;
      onConfirm(nextUrl, preserveFullCanvas ? DEFAULT_IMAGE_FRAME : frame);
    } finally {
      setSaving(false);
    }
  };

  if (!open || !src) return null;

  const isPortraitish = targetRatio < 0.85;
  const maxPreviewWidth = isPortraitish ? 270 : targetRatio <= 1.05 ? 310 : 500;
  const displaySrc = previewSrc ?? src;

  const modal = (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[120] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-5"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[94dvh] w-full max-w-[580px] flex-col overflow-hidden rounded-3xl border border-white/20 bg-white/95 shadow-2xl dark:bg-zinc-900/95"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-900/10 px-4 py-3 sm:px-5 dark:border-white/10">
          <div>
            <h3
              className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {title}
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {preserveFullCanvas
                ? 'Full map is kept uncropped so pins stay aligned'
                : 'Full image is kept — drag to choose what shows inside the frame'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel image positioning"
            className="glass-icon-btn h-8 w-8 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5 sm:px-5">
          {/* Exact WYSIWYG Frame Preview */}
          <div className="flex flex-col items-center gap-3">
            <div
              ref={frameBoxRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheel}
              style={{
                aspectRatio: `${targetRatio}`,
                maxWidth: `${maxPreviewWidth}px`,
              }}
              className={`relative w-full touch-none select-none overflow-hidden rounded-2xl border-2 border-zinc-900/15 bg-zinc-950 shadow-lg dark:border-white/20 ${
                preserveFullCanvas
                  ? ''
                  : canDragX || canDragY
                    ? dragging
                      ? 'cursor-grabbing'
                      : 'cursor-grab'
                    : ''
              }`}
            >
              <img
                src={displaySrc}
                alt="Frame preview"
                draggable={false}
                className={`pointer-events-none h-full w-full ${
                  preserveFullCanvas ? 'object-contain' : 'object-cover'
                }`}
                style={preserveFullCanvas ? undefined : getImageFrameStyle(frame)}
              />

              {/* Subtle rule-of-thirds overlay while dragging */}
              {!preserveFullCanvas && (
                <div
                  className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${
                    dragging ? 'opacity-100' : 'opacity-25'
                  }`}
                >
                  <div className="absolute inset-x-0 top-1/3 h-px bg-white/60 shadow-sm" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-white/60 shadow-sm" />
                  <div className="absolute inset-y-0 left-1/3 w-px bg-white/60 shadow-sm" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-white/60 shadow-sm" />
                </div>
              )}

              {!preserveFullCanvas && (canDragX || canDragY) && (
                <div className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-medium text-white/95 backdrop-blur-sm">
                  <Move className="h-3 w-3" />
                  Drag to reposition
                </div>
              )}
            </div>

            {/* Full-Image Minimap showing exact visible area inside the uncropped image */}
            {!preserveFullCanvas && (
              <div className="flex w-full max-w-[460px] items-center gap-3 rounded-2xl border border-zinc-900/8 bg-zinc-900/[0.03] px-3 py-2 dark:border-white/10 dark:bg-white/[0.04]">
                <div
                  ref={minimapRef}
                  onPointerDown={handleMinimapInteract}
                  onPointerMove={handleMinimapInteract}
                  style={{
                    aspectRatio: `${effectiveNatural.w} / ${Math.max(1, effectiveNatural.h)}`,
                  }}
                  className="relative h-14 shrink-0 cursor-crosshair touch-none select-none overflow-hidden rounded-lg border border-zinc-900/15 bg-zinc-950 dark:border-white/20"
                  title="Click or drag to jump anywhere on the full image"
                >
                  <img
                    src={displaySrc}
                    alt="Full image map"
                    draggable={false}
                    className="pointer-events-none h-full w-full object-fill opacity-45"
                  />
                  {/* Exact visible window */}
                  <div
                    className="pointer-events-none absolute rounded-[2px] border-2 border-[#5AC8FA] bg-transparent shadow-[0_0_0_999px_rgba(0,0,0,0.28)]"
                    style={{
                      left: `${minimapRect.x * 100}%`,
                      top: `${minimapRect.y * 100}%`,
                      width: `${minimapRect.w * 100}%`,
                      height: `${minimapRect.h * 100}%`,
                    }}
                  />
                </div>
                <div className="min-w-0 flex-1 text-[11px] leading-snug text-zinc-600 dark:text-zinc-300">
                  <div className="font-semibold text-zinc-800 dark:text-zinc-100">
                    Visible window
                  </div>
                  <div className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                    Click the thumbnail or drag above. Your original image is never cut off.
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="mt-4 space-y-3">
            {!preserveFullCanvas && (
              <>
                {/* Zoom slider */}
                <label className="flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-200">
                  <ZoomOut className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.02}
                    value={frame.zoom}
                    onChange={(e) =>
                      setFrame((prev) => ({...prev, zoom: clampFrameZoom(Number(e.target.value))}))
                    }
                    aria-label="Image zoom"
                    className="flex-1 accent-[#007AFF]"
                  />
                  <ZoomIn className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  <span className="w-11 text-right text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                    {Math.round(frame.zoom * 100)}%
                  </span>
                </label>

                {/* Quick positions */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {QUICK_POSITIONS.map((p) => {
                      const active =
                        Math.abs(frame.x - p.x) < 1 && Math.abs(frame.y - p.y) < 1;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setFrame((prev) => ({...prev, x: p.x, y: p.y}))}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'bg-[#007AFF] text-white'
                              : 'bg-zinc-900/[0.06] text-zinc-700 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-200 dark:hover:bg-white/[0.14]'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setRotation((r) => (r + 90) % 360)}
                      title="Rotate 90° clockwise"
                      aria-label="Rotate 90 degrees"
                      className="glass-icon-btn h-7 w-7"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setFlipX((f) => !f)}
                      title="Flip horizontally"
                      aria-label="Flip horizontally"
                      className={`glass-icon-btn h-7 w-7 ${flipX ? 'text-[#007AFF] dark:text-[#5AC8FA]' : ''}`}
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      title="Reset position & zoom"
                      aria-label="Reset image adjustments"
                      className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  </div>
                </div>
              </>
            )}

            {preserveFullCanvas && (
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="glass-btn px-3 py-1.5 text-xs font-medium"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Rotate 90°
                </button>
                <button
                  type="button"
                  onClick={() => setFlipX((f) => !f)}
                  className={`glass-btn px-3 py-1.5 text-xs font-medium ${
                    flipX ? '!border-[#007AFF]/50 !text-[#007AFF] dark:!text-[#5AC8FA]' : ''
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  Flip
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="glass-btn px-3 py-1.5 text-xs font-medium"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-zinc-900/10 px-4 py-3 sm:px-5 dark:border-white/10">
          <button
            type="button"
            onClick={onCancel}
            className="glass-btn px-4 py-1.5 text-xs font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleApply()}
            disabled={saving}
            className="glass-btn-primary px-4 py-1.5 text-xs font-medium disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            Save Position
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
