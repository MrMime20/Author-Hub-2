import {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Headphones,
  List,
  Loader2,
  Minus,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Square,
  X,
} from 'lucide-react';
import type {KokoroTTS} from 'kokoro-js';
import {sanitizeHtml} from '../utils/sanitize.ts';
import {countWordStats, type FlatNoteRef} from '../utils/storage.ts';

interface ReaderModeModalProps {
  open: boolean;
  bookTitle: string;
  bookSubtitle?: string;
  notes: FlatNoteRef[];
  initialNoteId: string | null;
  defaultDark?: boolean;
  onSelectNote?: (noteId: string) => void;
  onClose: () => void;
}

type PaperTheme = 'light' | 'sepia' | 'dark';
type ReaderFont = 'serif' | 'sans' | 'mono';
type ReaderWidth = 'narrow' | 'standard' | 'wide';

const PREFS_KEY = 'author_hub_reader_prefs_v1';

interface ReaderPrefs {
  theme: PaperTheme;
  font: ReaderFont;
  size: number;
  width: ReaderWidth;
  voice?: string;
  speed?: number;
}

const KOKORO_MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

const KOKORO_VOICES: ReadonlyArray<{id: string; label: string; group: string}> = [
  {id: 'af_heart', label: 'Heart (US · Female)', group: 'American'},
  {id: 'af_bella', label: 'Bella (US · Female)', group: 'American'},
  {id: 'af_nicole', label: 'Nicole (US · Female)', group: 'American'},
  {id: 'af_sarah', label: 'Sarah (US · Female)', group: 'American'},
  {id: 'af_sky', label: 'Sky (US · Female)', group: 'American'},
  {id: 'am_adam', label: 'Adam (US · Male)', group: 'American'},
  {id: 'am_michael', label: 'Michael (US · Male)', group: 'American'},
  {id: 'bf_emma', label: 'Emma (UK · Female)', group: 'British'},
  {id: 'bf_isabella', label: 'Isabella (UK · Female)', group: 'British'},
  {id: 'bm_george', label: 'George (UK · Male)', group: 'British'},
  {id: 'bm_lewis', label: 'Lewis (UK · Male)', group: 'British'},
];

const TTS_SPEEDS = [0.8, 0.9, 1.0, 1.1, 1.25, 1.5] as const;

let cachedKokoroPromise: Promise<KokoroTTS> | null = null;
let cachedKokoroInstance: KokoroTTS | null = null;

async function loadKokoroModel(
  onProgress?: (pct: number, label: string) => void
): Promise<KokoroTTS> {
  if (cachedKokoroInstance) return cachedKokoroInstance;
  if (cachedKokoroPromise) return cachedKokoroPromise;

  cachedKokoroPromise = (async () => {
    onProgress?.(4, 'Loading Kokoro engine…');
    const mod = await import('kokoro-js');
    const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;

    const progress_callback = (info: {status?: string; progress?: number; file?: string}) => {
      if (info.status === 'progress' && typeof info.progress === 'number') {
        const name = info.file ? info.file.split('/').pop() : 'model';
        onProgress?.(Math.min(99, Math.round(info.progress)), `Downloading ${name}…`);
      } else if (info.status === 'ready') {
        onProgress?.(100, 'Kokoro ready');
      } else if (info.status === 'initiate') {
        onProgress?.(8, 'Preparing ONNX model…');
      }
    };

    try {
      if (hasWebGpu) {
        onProgress?.(8, 'Initializing WebGPU…');
        const tts = await mod.KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
          dtype: 'fp32',
          device: 'webgpu',
          progress_callback,
        });
        cachedKokoroInstance = tts;
        return tts;
      }
    } catch {
      // Fall back cleanly to WASM quantized model
    }

    onProgress?.(10, 'Initializing ONNX (WASM)…');
    const tts = await mod.KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback,
    });
    cachedKokoroInstance = tts;
    return tts;
  })();

  try {
    return await cachedKokoroPromise;
  } catch (err) {
    cachedKokoroPromise = null;
    throw err;
  }
}

interface ReadableBlock {
  html: string;
  text: string;
  speakable: boolean;
}

function splitHtmlIntoBlocks(safeHtml: string): ReadableBlock[] {
  if (!safeHtml.trim()) return [];
  const doc = new DOMParser().parseFromString(safeHtml, 'text/html');
  const blocks: ReadableBlock[] = [];

  for (const node of Array.from(doc.body.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (txt) {
        blocks.push({html: `<p>${txt}</p>`, text: txt, speakable: true});
      }
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const txt = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (tag === 'hr') {
      blocks.push({html: el.outerHTML, text: '', speakable: false});
      continue;
    }
    if (!txt && !el.querySelector('img')) continue;
    blocks.push({
      html: el.outerHTML,
      text: txt,
      speakable: txt.length > 0,
    });
  }
  return blocks;
}

function loadPrefs(defaultDark: boolean): ReaderPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<ReaderPrefs>;
      return {
        theme: p.theme === 'sepia' || p.theme === 'dark' || p.theme === 'light' ? p.theme : defaultDark ? 'dark' : 'light',
        font: p.font === 'sans' || p.font === 'mono' || p.font === 'serif' ? p.font : 'serif',
        size: typeof p.size === 'number' && p.size >= 14 && p.size <= 24 ? p.size : 18,
        width: p.width === 'narrow' || p.width === 'wide' || p.width === 'standard' ? p.width : 'standard',
        voice: typeof p.voice === 'string' && KOKORO_VOICES.some((v) => v.id === p.voice) ? p.voice : 'af_heart',
        speed: typeof p.speed === 'number' && p.speed >= 0.5 && p.speed <= 2 ? p.speed : 1.0,
      };
    }
  } catch {
    // ignore
  }
  return {
    theme: defaultDark ? 'dark' : 'light',
    font: 'serif',
    size: 18,
    width: 'standard',
    voice: 'af_heart',
    speed: 1.0,
  };
}

function savePrefs(prefs: ReaderPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function ReaderModeModal({
  open,
  bookTitle,
  bookSubtitle,
  notes,
  initialNoteId,
  defaultDark = false,
  onSelectNote,
  onClose,
}: ReaderModeModalProps) {
  const [prefs, setPrefs] = useState<ReaderPrefs>(() => loadPrefs(defaultDark));
  const [tocOpen, setTocOpen] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [scrollPct, setScrollPct] = useState(0);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Kokoro / ONNX Text-to-Speech state
  const [ttsOpen, setTtsOpen] = useState(false);
  const [ttsStatus, setTtsStatus] = useState<'idle' | 'loading' | 'generating' | 'playing' | 'paused' | 'error'>('idle');
  const [ttsProgress, setTtsProgress] = useState(0);
  const [ttsStatusText, setTtsStatusText] = useState('');
  const [ttsBlockIdx, setTtsBlockIdx] = useState<number | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsRunIdRef = useRef(0);
  const ttsPrefetchRef = useRef<{key: string; promise: Promise<Blob>} | null>(null);
  const blockRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const activeNote = notes[currentIdx] ?? null;
  const safeHtml = useMemo(
    () => (activeNote ? sanitizeHtml(activeNote.node.content || '') : ''),
    [activeNote]
  );
  const blocks = useMemo(() => splitHtmlIntoBlocks(safeHtml), [safeHtml]);
  const voiceId = prefs.voice ?? 'af_heart';
  const ttsSpeed = prefs.speed ?? 1.0;

  const stopTts = (keepBarOpen = true) => {
    ttsRunIdRef.current += 1;
    ttsPrefetchRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setTtsStatus('idle');
    setTtsBlockIdx(null);
    setTtsStatusText('');
    if (!keepBarOpen) {
      setTtsOpen(false);
      setTtsError(null);
    }
  };

  useEffect(() => {
    if (!open) {
      stopTts(false);
      return;
    }
    const idx = initialNoteId ? notes.findIndex((n) => n.id === initialNoteId) : 0;
    setCurrentIdx(idx >= 0 ? idx : 0);
    setScrollPct(0);
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialNoteId, notes]);

  useEffect(() => {
    return () => {
      stopTts(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    savePrefs(prefs);
  }, [prefs]);

  const findNextSpeakable = (fromIdx: number, dir: 1 | -1 = 1): number => {
    let i = fromIdx;
    while (i >= 0 && i < blocks.length) {
      if (blocks[i]?.speakable) return i;
      i += dir;
    }
    return -1;
  };

  const synthesizeBlock = async (tts: KokoroTTS, text: string, voice: string, speed: number): Promise<Blob> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = await tts.generate(text, {voice: voice as any, speed});
    return raw.toBlob();
  };

  const playFromBlock = async (startIdx: number) => {
    const targetIdx = findNextSpeakable(startIdx, 1);
    if (targetIdx === -1) {
      setTtsStatus('idle');
      setTtsBlockIdx(null);
      setTtsStatusText('Nothing to read in this chapter.');
      return;
    }

    const runId = ++ttsRunIdRef.current;
    setTtsError(null);
    setTtsOpen(true);

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }

    let tts = cachedKokoroInstance;
    if (!tts) {
      setTtsStatus('loading');
      setTtsProgress(2);
      setTtsStatusText('Loading Kokoro ONNX voice model…');
      try {
        tts = await loadKokoroModel((pct, label) => {
          if (ttsRunIdRef.current !== runId) return;
          setTtsProgress(pct);
          setTtsStatusText(label);
        });
      } catch (err) {
        if (ttsRunIdRef.current !== runId) return;
        setTtsStatus('error');
        setTtsError(
          err instanceof Error
            ? `Kokoro TTS failed to load: ${err.message}`
            : 'Could not load the Kokoro ONNX model in this browser.'
        );
        return;
      }
    }

    if (ttsRunIdRef.current !== runId) return;

    const currentVoice = voiceId;
    const currentSpeed = ttsSpeed;
    const blockText = blocks[targetIdx].text;
    const cacheKey = `${activeNote?.id ?? ''}:${targetIdx}:${currentVoice}:${currentSpeed}`;

    setTtsBlockIdx(targetIdx);
    setTtsStatus('generating');
    setTtsStatusText(`Generating paragraph ${targetIdx + 1}…`);

    const el = blockRefs.current[targetIdx];
    if (el) {
      el.scrollIntoView({behavior: 'smooth', block: 'center'});
    }

    let blob: Blob;
    try {
      if (ttsPrefetchRef.current && ttsPrefetchRef.current.key === cacheKey) {
        blob = await ttsPrefetchRef.current.promise;
        ttsPrefetchRef.current = null;
      } else {
        blob = await synthesizeBlock(tts, blockText, currentVoice, currentSpeed);
      }
    } catch (err) {
      if (ttsRunIdRef.current !== runId) return;
      setTtsStatus('error');
      setTtsError(err instanceof Error ? err.message : 'Failed to synthesize audio.');
      return;
    }

    if (ttsRunIdRef.current !== runId) return;

    // Prefetch next speakable paragraph in background for seamless flow
    const nextIdx = findNextSpeakable(targetIdx + 1, 1);
    if (nextIdx !== -1) {
      const nextKey = `${activeNote?.id ?? ''}:${nextIdx}:${currentVoice}:${currentSpeed}`;
      const nextPromise = synthesizeBlock(tts, blocks[nextIdx].text, currentVoice, currentSpeed);
      nextPromise.catch(() => {});
      ttsPrefetchRef.current = {key: nextKey, promise: nextPromise};
    } else {
      ttsPrefetchRef.current = null;
    }

    const url = URL.createObjectURL(blob);
    audioUrlRef.current = url;
    const audio = new Audio(url);
    audioRef.current = audio;

    audio.onended = () => {
      if (ttsRunIdRef.current !== runId) return;
      if (audioUrlRef.current === url) {
        URL.revokeObjectURL(url);
        audioUrlRef.current = null;
      }
      if (nextIdx !== -1) {
        void playFromBlock(nextIdx);
      } else {
        setTtsStatus('idle');
        setTtsBlockIdx(null);
        setTtsStatusText('Finished reading chapter.');
      }
    };

    audio.onerror = () => {
      if (ttsRunIdRef.current !== runId) return;
      setTtsStatus('error');
      setTtsError('Audio playback error.');
    };

    try {
      await audio.play();
      if (ttsRunIdRef.current !== runId) return;
      setTtsStatus('playing');
      setTtsStatusText('');
    } catch {
      if (ttsRunIdRef.current !== runId) return;
      setTtsStatus('error');
      setTtsError('Browser blocked autoplay — press Play again.');
    }
  };

  const handleTogglePlayPause = () => {
    if (ttsStatus === 'playing' && audioRef.current) {
      audioRef.current.pause();
      setTtsStatus('paused');
      return;
    }
    if (ttsStatus === 'paused' && audioRef.current) {
      void audioRef.current.play();
      setTtsStatus('playing');
      return;
    }
    void playFromBlock(ttsBlockIdx ?? 0);
  };

  const goTo = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= notes.length) return;
    stopTts(ttsOpen);
    setCurrentIdx(nextIdx);
    setScrollPct(0);
    onSelectNote?.(notes[nextIdx].id);
    if (scrollerRef.current) {
      scrollerRef.current.scrollTo({top: 0, behavior: 'smooth'});
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopTts(false);
        onClose();
      } else if (e.key === 'ArrowRight') {
        if (currentIdx < notes.length - 1) goTo(currentIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        if (currentIdx > 0) goTo(currentIdx - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentIdx, notes.length, ttsOpen]);

  const noteMeta = useMemo(
    () =>
      notes.map((n) => {
        const words = countWordStats(n.node.content || '').words;
        return {id: n.id, words, mins: words > 0 ? Math.max(1, Math.ceil(words / 238)) : 0};
      }),
    [notes]
  );

  const totalBookWords = useMemo(
    () => noteMeta.reduce((acc, m) => acc + m.words, 0),
    [noteMeta]
  );

  if (!open) return null;

  const activeMeta = noteMeta[currentIdx] ?? {words: 0, mins: 0};
  const bookProgressPct =
    notes.length > 0 ? Math.round(((currentIdx + scrollPct / 100) / notes.length) * 100) : 0;

  const paperCls =
    prefs.theme === 'sepia'
      ? 'bg-[#f6efe2] text-[#3a2f24]'
      : prefs.theme === 'dark'
        ? 'bg-[#121215] text-[#e7e5e4]'
        : 'bg-[#fcfcfa] text-[#1c1917]';

  const chromeCls =
    prefs.theme === 'sepia'
      ? 'border-[#d9cbb3]/70 bg-[#efe5d2]/90 text-[#4a3b2c]'
      : prefs.theme === 'dark'
        ? 'border-white/10 bg-[#18181c]/90 text-zinc-200'
        : 'border-zinc-900/10 bg-white/90 text-zinc-700';

  const fontStyle =
    prefs.font === 'serif'
      ? 'Georgia, "Iowan Old Style", "Palatino Linotype", Palatino, serif'
      : prefs.font === 'mono'
        ? 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
        : '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  const widthCls =
    prefs.width === 'narrow'
      ? 'max-w-[56ch]'
      : prefs.width === 'wide'
        ? 'max-w-[82ch]'
        : 'max-w-[66ch]';

  return (
    <div
      className={`animate-glass-backdrop fixed inset-0 z-[105] flex flex-col transition-colors duration-300 ${paperCls}`}
      role="dialog"
      aria-modal="true"
      aria-label="Reader Mode"
    >
      {/* Subtle Top Reading Progress Bar */}
      <div className="h-[3px] w-full shrink-0 bg-black/5 dark:bg-white/10">
        <div
          className="h-full bg-[#007AFF] transition-all duration-200 ease-out dark:bg-[#5AC8FA]"
          style={{width: `${Math.min(100, Math.max(0, bookProgressPct))}%`}}
        />
      </div>

      {/* Minimal Header Toolbar */}
      <header className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 backdrop-blur-md transition-colors duration-300 ${chromeCls}`}>
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setTocOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-current/15 px-2.5 py-1 text-xs font-medium transition hover:bg-current/5"
            title="Toggle Table of Contents"
          >
            <List className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Contents</span>
          </button>
          <div className="min-w-0 pl-1">
            <div className="truncate text-xs font-semibold">{bookTitle}</div>
            <div className="truncate text-[10.5px] opacity-65">
              {activeNote ? `Chapter ${currentIdx + 1} of ${notes.length} · ${activeMeta.mins} min read` : 'Empty book'}
              {totalBookWords > 0 ? ` · ${totalBookWords.toLocaleString()}w total` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Paper Theme */}
          <div className="flex items-center gap-1 rounded-lg border border-current/15 p-0.5">
            {(['light', 'sepia', 'dark'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPrefs((p) => ({...p, theme: t}))}
                title={`${t[0].toUpperCase()}${t.slice(1)} paper`}
                className={`h-5 w-5 rounded-md border transition ${
                  prefs.theme === t ? 'ring-2 ring-[#007AFF] ring-offset-1 ring-offset-transparent' : 'opacity-70 hover:opacity-100'
                } ${
                  t === 'light'
                    ? 'border-zinc-300 bg-[#fcfcfa]'
                    : t === 'sepia'
                      ? 'border-[#d6c29d] bg-[#f6efe2]'
                      : 'border-zinc-600 bg-[#18181b]'
                }`}
                aria-label={`${t} theme`}
              />
            ))}
          </div>

          {/* Font Family */}
          <div className="hidden items-center rounded-lg border border-current/15 p-0.5 text-[11px] sm:flex">
            {(['serif', 'sans', 'mono'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setPrefs((p) => ({...p, font: f}))}
                className={`rounded-md px-2 py-0.5 font-medium transition ${
                  prefs.font === f ? 'bg-[#007AFF] text-white' : 'opacity-70 hover:opacity-100'
                }`}
              >
                {f === 'serif' ? 'Serif' : f === 'sans' ? 'Sans' : 'Mono'}
              </button>
            ))}
          </div>

          {/* Width */}
          <div className="hidden items-center rounded-lg border border-current/15 p-0.5 text-[11px] md:flex">
            {(['narrow', 'standard', 'wide'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPrefs((p) => ({...p, width: w}))}
                className={`rounded-md px-2 py-0.5 font-medium transition ${
                  prefs.width === w ? 'bg-current/12 opacity-100' : 'opacity-65 hover:opacity-100'
                }`}
              >
                {w === 'narrow' ? 'Slim' : w === 'standard' ? 'Med' : 'Wide'}
              </button>
            ))}
          </div>

          {/* Font Size */}
          <div className="flex items-center rounded-lg border border-current/15">
            <button
              type="button"
              onClick={() => setPrefs((p) => ({...p, size: Math.max(14, p.size - 1)}))}
              aria-label="Decrease font size"
              className="px-1.5 py-1 opacity-75 hover:opacity-100"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-7 text-center text-[11px] font-medium tabular-nums">
              {prefs.size}
            </span>
            <button
              type="button"
              onClick={() => setPrefs((p) => ({...p, size: Math.min(24, p.size + 1)}))}
              aria-label="Increase font size"
              className="px-1.5 py-1 opacity-75 hover:opacity-100"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          {/* Listen (Kokoro / ONNX TTS) */}
          <button
            type="button"
            onClick={() => {
              if (ttsOpen) {
                stopTts(false);
              } else {
                setTtsOpen(true);
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              ttsOpen
                ? 'border-[#007AFF]/60 bg-[#007AFF]/14 text-[#0058B8] dark:border-[#5AC8FA]/50 dark:bg-[#5AC8FA]/18 dark:text-[#7DD3FC]'
                : 'border-current/15 hover:bg-current/10'
            }`}
            title="Read aloud with Kokoro ONNX Text-to-Speech"
          >
            <Headphones className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Listen</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopTts(false);
              onClose();
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-current/15 px-2.5 py-1 text-xs font-medium transition hover:bg-current/10"
          >
            <X className="h-3.5 w-3.5" />
            Exit
          </button>
        </div>
      </header>

      {/* Collapsible Kokoro / ONNX Text-to-Speech Bar */}
      {ttsOpen && (
        <div
          className={`animate-fade-slide-up flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b px-4 py-2 text-xs backdrop-blur-md transition-colors duration-300 ${chromeCls}`}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const prev = ttsBlockIdx !== null ? findNextSpeakable(ttsBlockIdx - 1, -1) : -1;
                if (prev !== -1) void playFromBlock(prev);
              }}
              disabled={ttsBlockIdx === null || ttsBlockIdx <= 0}
              aria-label="Previous paragraph"
              className="rounded-lg border border-current/15 p-1.5 transition hover:bg-current/10 disabled:opacity-35"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleTogglePlayPause}
              disabled={ttsStatus === 'loading' || ttsStatus === 'generating' || blocks.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#007AFF] px-3 py-1.5 font-medium text-white shadow-sm transition hover:bg-[#0066D6] disabled:opacity-65"
            >
              {ttsStatus === 'loading' || ttsStatus === 'generating' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : ttsStatus === 'playing' ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>
                {ttsStatus === 'loading'
                  ? 'Loading…'
                  : ttsStatus === 'generating'
                    ? 'Speaking…'
                    : ttsStatus === 'playing'
                      ? 'Pause'
                      : ttsStatus === 'paused'
                        ? 'Resume'
                        : 'Play'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = ttsBlockIdx !== null ? findNextSpeakable(ttsBlockIdx + 1, 1) : findNextSpeakable(0, 1);
                if (next !== -1) void playFromBlock(next);
              }}
              disabled={blocks.length === 0}
              aria-label="Next paragraph"
              className="rounded-lg border border-current/15 p-1.5 transition hover:bg-current/10 disabled:opacity-35"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => stopTts(true)}
              disabled={ttsStatus === 'idle'}
              aria-label="Stop reading"
              className="rounded-lg border border-current/15 p-1.5 transition hover:bg-current/10 disabled:opacity-35"
            >
              <Square className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-2 sm:justify-center">
            {ttsStatus === 'loading' ? (
              <div className="flex w-full max-w-xs items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-current/15">
                  <div
                    className="h-full bg-[#007AFF] transition-all duration-200"
                    style={{width: `${ttsProgress}%`}}
                  />
                </div>
                <span className="shrink-0 text-[10.5px] opacity-75 tabular-nums">
                  {ttsProgress}% · {ttsStatusText}
                </span>
              </div>
            ) : ttsError ? (
              <span className="truncate text-[11px] font-medium text-red-500">{ttsError}</span>
            ) : (
              <span className="truncate text-[11px] opacity-70">
                {ttsStatusText ||
                  (ttsBlockIdx !== null
                    ? `Kokoro ONNX · Paragraph ${ttsBlockIdx + 1} of ${blocks.length}`
                    : 'Kokoro ONNX · Click any paragraph to read from there')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={voiceId}
              onChange={(e) => {
                setPrefs((p) => ({...p, voice: e.target.value}));
                ttsPrefetchRef.current = null;
              }}
              aria-label="Kokoro voice"
              className="rounded-lg border border-current/15 bg-transparent px-2 py-1 text-[11px] outline-none"
            >
              {KOKORO_VOICES.map((v) => (
                <option key={v.id} value={v.id} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                  {v.label}
                </option>
              ))}
            </select>
            <select
              value={ttsSpeed}
              onChange={(e) => {
                setPrefs((p) => ({...p, speed: Number(e.target.value)}));
                ttsPrefetchRef.current = null;
              }}
              aria-label="Speaking speed"
              className="rounded-lg border border-current/15 bg-transparent px-1.5 py-1 text-[11px] tabular-nums outline-none"
            >
              {TTS_SPEEDS.map((sp) => (
                <option key={sp} value={sp} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                  {sp}×
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Main Reader Body */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Smooth Slide-Out Table of Contents */}
        <aside
          className={`side-drawer-shell shrink-0 overflow-hidden border-r transition-all duration-300 ${chromeCls}`}
          data-open={tocOpen ? 'true' : 'false'}
          style={{width: tocOpen ? '18rem' : '0px', opacity: tocOpen ? 1 : 0}}
        >
          <div className="flex h-full w-72 flex-col">
            <div className="border-b border-current/10 px-4 py-3 text-[11px] font-semibold uppercase tracking-wider opacity-65">
              Table of Contents
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {notes.map((n, idx) => {
                const meta = noteMeta[idx];
                const active = idx === currentIdx;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      goTo(idx);
                      setTocOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                      active
                        ? 'bg-[#007AFF]/14 font-semibold text-[#0058B8] dark:text-[#7DD3FC]'
                        : 'opacity-80 hover:bg-current/5 hover:opacity-100'
                    }`}
                  >
                    <span className="min-w-0 truncate">
                      <span className="mr-1.5 opacity-50 tabular-nums">{idx + 1}.</span>
                      {n.name}
                    </span>
                    <span className="shrink-0 text-[10px] opacity-55 tabular-nums">
                      {meta?.mins > 0 ? `${meta.mins}m` : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Scrollable Book Page */}
        <div
          ref={scrollerRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
            setScrollPct(Math.round((el.scrollTop / maxScroll) * 100));
          }}
          className="min-h-0 flex-1 overflow-y-auto px-6 py-12 sm:px-10 sm:py-16"
        >
          {!activeNote ? (
            <div className="py-24 text-center opacity-70">
              <BookOpen className="mx-auto h-10 w-10 opacity-50" />
              <p className="mt-3 text-sm">Add a chapter to read your book here.</p>
            </div>
          ) : (
            <article
              key={activeNote.id}
              className={`animate-fade-slide-up mx-auto ${widthCls}`}
              style={{
                fontFamily: fontStyle,
                fontSize: `${prefs.size}px`,
                lineHeight: 1.78,
              }}
            >
              {/* Chapter Title Page Header */}
              <div className="mb-10 border-b border-current/12 pb-6 text-center">
                {currentIdx === 0 && bookSubtitle && (
                  <p className="mb-2 text-[0.75em] uppercase tracking-[0.2em] opacity-55">
                    {bookSubtitle}
                  </p>
                )}
                <div className="text-[0.7em] font-semibold uppercase tracking-[0.22em] opacity-50">
                  {activeNote.folderPath ? activeNote.folderPath : `Chapter ${currentIdx + 1}`}
                </div>
                <h1 className="mt-2 text-[1.9em] font-semibold leading-tight tracking-tight">
                  {activeNote.name}
                </h1>
                <div className="mt-2 text-[0.68em] opacity-50 tabular-nums">
                  {activeMeta.words.toLocaleString()} words · ~{activeMeta.mins} min read
                </div>
              </div>

              {/* Rendered Prose (block-level so Kokoro TTS can highlight & jump on click) */}
              {blocks.length > 0 ? (
                <div className="prose-reader space-y-4 [&_a]:underline [&_a]:decoration-current/35 [&_a]:underline-offset-2 [&_blockquote]:border-l-2 [&_blockquote]:border-current/25 [&_blockquote]:pl-5 [&_blockquote]:italic [&_blockquote]:opacity-85 [&_h1]:mt-8 [&_h1]:text-[1.45em] [&_h1]:font-semibold [&_h2]:mt-7 [&_h2]:text-[1.25em] [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:text-[1.1em] [&_h3]:font-semibold [&_hr]:my-8 [&_hr]:border-current/15 [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:text-pretty [&_ul]:list-disc [&_ul]:pl-6">
                  {blocks.map((block, idx) => {
                    const isActiveBlock = ttsOpen && ttsBlockIdx === idx;
                    return (
                      <div
                        key={idx}
                        ref={(el) => {
                          blockRefs.current[idx] = el;
                        }}
                        onClick={
                          ttsOpen && block.speakable
                            ? () => {
                                void playFromBlock(idx);
                              }
                            : undefined
                        }
                        className={`rounded-lg transition-colors duration-300 ${
                          ttsOpen && block.speakable ? 'cursor-pointer hover:bg-[#007AFF]/[0.06]' : ''
                        } ${
                          isActiveBlock
                            ? 'bg-[#007AFF]/[0.12] px-2.5 py-1 -mx-2.5 ring-1 ring-[#007AFF]/25'
                            : ''
                        }`}
                        dangerouslySetInnerHTML={{__html: block.html}}
                      />
                    );
                  })}
                </div>
              ) : (
                <p className="py-12 text-center italic opacity-55">
                  This chapter is currently empty.
                </p>
              )}

              {/* Chapter Footer Navigation */}
              <nav className="mt-16 flex items-center justify-between gap-4 border-t border-current/12 pt-8 font-sans text-xs">
                {currentIdx > 0 ? (
                  <button
                    type="button"
                    onClick={() => goTo(currentIdx - 1)}
                    className="group flex max-w-[46%] items-center gap-2 rounded-xl border border-current/15 px-3.5 py-2.5 text-left transition hover:bg-current/5"
                  >
                    <ChevronLeft className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-x-0.5" />
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider opacity-55">Previous</div>
                      <div className="truncate font-semibold">{notes[currentIdx - 1].name}</div>
                    </div>
                  </button>
                ) : (
                  <span />
                )}

                {currentIdx < notes.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => goTo(currentIdx + 1)}
                    className="group flex max-w-[46%] items-center gap-2 rounded-xl border border-current/15 px-3.5 py-2.5 text-right transition hover:bg-current/5"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider opacity-55">Next</div>
                      <div className="truncate font-semibold">{notes[currentIdx + 1].name}</div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </button>
                ) : (
                  <span className="text-[11px] italic opacity-55">End of manuscript</span>
                )}
              </nav>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
