import {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Cpu,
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
  Volume2,
  X,
} from 'lucide-react';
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
type TtsEngine = 'browser' | 'piper' | 'edge';

const PREFS_KEY = 'author_hub_reader_prefs_v1';

interface ReaderPrefs {
  theme: PaperTheme;
  font: ReaderFont;
  size: number;
  width: ReaderWidth;
  ttsEngine?: TtsEngine;
  piperVoice?: string;
  edgeVoice?: string;
  browserVoice?: string;
  speed?: number;
}

const PIPER_VOICES: ReadonlyArray<{id: string; label: string}> = [
  {id: 'en_US-amy-medium', label: 'Amy (US · Female)'},
  {id: 'en_US-lessac-medium', label: 'Lessac (US · Female)'},
  {id: 'en_US-hfc_female-medium', label: 'HFC (US · Female)'},
  {id: 'en_US-kristin-medium', label: 'Kristin (US · Female)'},
  {id: 'en_US-ryan-medium', label: 'Ryan (US · Male)'},
  {id: 'en_US-hfc_male-medium', label: 'HFC (US · Male)'},
  {id: 'en_US-joe-medium', label: 'Joe (US · Male)'},
  {id: 'en_US-kusal-medium', label: 'Kusal (US · Male)'},
  {id: 'en_GB-alba-medium', label: 'Alba (UK · Female)'},
  {id: 'en_GB-cori-medium', label: 'Cori (UK · Female)'},
  {id: 'en_GB-jenny_dioco-medium', label: 'Jenny (UK · Female)'},
  {id: 'en_GB-alan-medium', label: 'Alan (UK · Male)'},
  {id: 'en_GB-northern_english_male-medium', label: 'Northern (UK · Male)'},
];

const EDGE_VOICES: ReadonlyArray<{id: string; label: string}> = [
  {id: 'en-US-AriaNeural', label: 'Aria (US · Female)'},
  {id: 'en-US-JennyNeural', label: 'Jenny (US · Female)'},
  {id: 'en-US-EmmaNeural', label: 'Emma (US · Female)'},
  {id: 'en-US-GuyNeural', label: 'Guy (US · Male)'},
  {id: 'en-US-AndrewNeural', label: 'Andrew (US · Male)'},
  {id: 'en-US-BrianNeural', label: 'Brian (US · Male)'},
  {id: 'en-GB-SoniaNeural', label: 'Sonia (UK · Female)'},
  {id: 'en-GB-LibbyNeural', label: 'Libby (UK · Female)'},
  {id: 'en-GB-RyanNeural', label: 'Ryan (UK · Male)'},
  {id: 'en-AU-NatashaNeural', label: 'Natasha (AU · Female)'},
];

const TTS_SPEEDS = [0.8, 0.9, 1.0, 1.1, 1.25, 1.5] as const;

// ---------------------------------------------------------------------------
// Dedicated Web Worker client for @mintplex-labs/piper-tts-web (zero UI freeze!)
// ---------------------------------------------------------------------------
interface PiperPendingRequest {
  resolve: (blob: Blob) => void;
  reject: (err: Error) => void;
  onProgress?: (pct: number, label: string) => void;
}

class PiperWorkerClient {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, PiperPendingRequest>();
  private readyVoices = new Set<string>();

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('../workers/piperTtsWorker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (ev: MessageEvent) => {
      const msg = ev.data as
        | {type: 'progress'; id: number; pct: number; label: string}
        | {type: 'ready'; id: number; voiceId: string}
        | {type: 'audio'; id: number; buffer: ArrayBuffer; mime: string}
        | {type: 'error'; id: number; message: string};
      if (!msg) return;
      const req = this.pending.get(msg.id);
      if (!req) return;
      if (msg.type === 'progress') {
        req.onProgress?.(msg.pct, msg.label);
      } else if (msg.type === 'ready') {
        this.readyVoices.add(msg.voiceId);
        this.pending.delete(msg.id);
        req.resolve(new Blob());
      } else if (msg.type === 'audio') {
        this.pending.delete(msg.id);
        req.resolve(new Blob([msg.buffer], {type: msg.mime || 'audio/wav'}));
      } else if (msg.type === 'error') {
        this.pending.delete(msg.id);
        req.reject(new Error(msg.message));
      }
    };
    worker.onerror = (ev) => {
      const err = new Error(ev.message || 'Piper TTS worker crashed.');
      for (const req of this.pending.values()) {
        req.reject(err);
      }
      this.pending.clear();
      this.worker?.terminate();
      this.worker = null;
    };
    this.worker = worker;
    return worker;
  }

  isVoiceReady(voiceId: string): boolean {
    return this.readyVoices.has(voiceId);
  }

  async init(voiceId: string, onProgress?: (pct: number, label: string) => void): Promise<void> {
    if (this.readyVoices.has(voiceId)) return;
    const worker = this.ensureWorker();
    const id = this.nextId++;
    await new Promise<Blob>((resolve, reject) => {
      this.pending.set(id, {resolve, reject, onProgress});
      worker.postMessage({type: 'init', id, voiceId});
    });
    this.readyVoices.add(voiceId);
  }

  async predict(
    voiceId: string,
    text: string,
    onProgress?: (pct: number, label: string) => void
  ): Promise<Blob> {
    const worker = this.ensureWorker();
    const id = this.nextId++;
    const blob = await new Promise<Blob>((resolve, reject) => {
      this.pending.set(id, {resolve, reject, onProgress});
      worker.postMessage({type: 'predict', id, voiceId, text});
    });
    this.readyVoices.add(voiceId);
    return blob;
  }
}

const piperClient = new PiperWorkerClient();

async function synthesizeEdgeTts(text: string, voice: string, speed: number): Promise<Blob> {
  const mod = await import('edge-tts-universal/browser');
  const pct = Math.round((speed - 1) * 100);
  const rate = `${pct >= 0 ? '+' : ''}${pct}%`;
  const client = new mod.EdgeTTSBrowser(text, voice, {rate});
  const result = await client.synthesize();
  if (!result.audio || result.audio.size === 0) {
    throw new Error('No audio returned by Edge TTS.');
  }
  return result.audio;
}

// ---------------------------------------------------------------------------
// Block & sentence chunk helpers
// ---------------------------------------------------------------------------
interface ReadableBlock {
  html: string;
  text: string;
  speakable: boolean;
}

interface SpeechChunk {
  blockIdx: number;
  text: string;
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

function buildSpeechChunks(blocks: ReadableBlock[], maxChunkLen = 220): SpeechChunk[] {
  const chunks: SpeechChunk[] = [];

  const splitLong = (sentence: string): string[] => {
    const clean = sentence.replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    if (clean.length <= maxChunkLen) return [clean];

    const parts = clean.split(/(?<=[,;:\u2014])\s+/);
    const out: string[] = [];
    let current = '';
    for (const part of parts) {
      if (!part.trim()) continue;
      if (!current) current = part;
      else if (current.length + 1 + part.length <= maxChunkLen) current += ' ' + part;
      else {
        out.push(current.trim());
        current = part;
      }
    }
    if (current.trim()) out.push(current.trim());
    return out;
  };

  blocks.forEach((block, blockIdx) => {
    if (!block.speakable) return;
    const text = block.text.replace(/\s+/g, ' ').trim();
    if (!text) return;

    const rawSentences = text.match(/[^.!?…]+(?:[.!?…]+["'”’)]*|\s*$)/g) ?? [text];
    let merged = '';
    for (const raw of rawSentences) {
      const s = raw.trim();
      if (!s) continue;
      if (s.length > maxChunkLen) {
        if (merged) {
          chunks.push({blockIdx, text: merged});
          merged = '';
        }
        for (const sub of splitLong(s)) {
          chunks.push({blockIdx, text: sub});
        }
      } else if (!merged) {
        merged = s;
      } else if (merged.length + 1 + s.length <= maxChunkLen) {
        merged += ' ' + s;
      } else {
        chunks.push({blockIdx, text: merged});
        merged = s;
      }
    }
    if (merged) {
      chunks.push({blockIdx, text: merged});
    }
  });

  return chunks;
}

function loadPrefs(defaultDark: boolean): ReaderPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<ReaderPrefs>;
      const engine: TtsEngine =
        p.ttsEngine === 'browser' || p.ttsEngine === 'piper' || p.ttsEngine === 'edge'
          ? p.ttsEngine
          : 'piper';
      return {
        theme:
          p.theme === 'sepia' || p.theme === 'dark' || p.theme === 'light'
            ? p.theme
            : defaultDark
              ? 'dark'
              : 'light',
        font: p.font === 'sans' || p.font === 'mono' || p.font === 'serif' ? p.font : 'serif',
        size: typeof p.size === 'number' && p.size >= 14 && p.size <= 24 ? p.size : 18,
        width:
          p.width === 'narrow' || p.width === 'wide' || p.width === 'standard'
            ? p.width
            : 'standard',
        ttsEngine: engine,
        piperVoice:
          typeof p.piperVoice === 'string' && PIPER_VOICES.some((v) => v.id === p.piperVoice)
            ? p.piperVoice
            : 'en_US-amy-medium',
        edgeVoice:
          typeof p.edgeVoice === 'string' && EDGE_VOICES.some((v) => v.id === p.edgeVoice)
            ? p.edgeVoice
            : 'en-US-AriaNeural',
        browserVoice: typeof p.browserVoice === 'string' ? p.browserVoice : '',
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
    ttsEngine: 'piper',
    piperVoice: 'en_US-amy-medium',
    edgeVoice: 'en-US-AriaNeural',
    browserVoice: '',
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

  // Triple-engine non-blocking TTS state: Piper AI (Worker + OPFS), Edge Neural, Browser Voice
  const [ttsOpen, setTtsOpen] = useState(false);
  const [ttsStatus, setTtsStatus] = useState<
    'idle' | 'loading' | 'generating' | 'playing' | 'paused' | 'error'
  >('idle');
  const [ttsProgress, setTtsProgress] = useState(0);
  const [ttsStatusText, setTtsStatusText] = useState('');
  const [ttsBlockIdx, setTtsBlockIdx] = useState<number | null>(null);
  const [ttsChunkIdx, setTtsChunkIdx] = useState<number | null>(null);
  const [bufferedCount, setBufferedCount] = useState(0);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsRunIdRef = useRef(0);
  const bufferRunIdRef = useRef(0);
  const audioCacheRef = useRef<Map<string, Blob>>(new Map());
  const inFlightChunkRef = useRef<Map<string, Promise<Blob>>>(new Map());
  const blockRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const activeNote = notes[currentIdx] ?? null;
  const safeHtml = useMemo(
    () => (activeNote ? sanitizeHtml(activeNote.node.content || '') : ''),
    [activeNote]
  );
  const blocks = useMemo(() => splitHtmlIntoBlocks(safeHtml), [safeHtml]);
  const ttsEngine: TtsEngine =
    prefs.ttsEngine === 'browser' || prefs.ttsEngine === 'edge' ? prefs.ttsEngine : 'piper';
  const speechChunks = useMemo(
    () => buildSpeechChunks(blocks, ttsEngine === 'edge' ? 360 : 210),
    [blocks, ttsEngine]
  );

  const piperVoice = prefs.piperVoice ?? 'en_US-amy-medium';
  const edgeVoice = prefs.edgeVoice ?? 'en-US-AriaNeural';
  const browserVoiceURI = prefs.browserVoice ?? '';
  const ttsSpeed = prefs.speed ?? 1.0;

  const activeNoteIdRef = useRef<string>('');
  activeNoteIdRef.current = activeNote?.id ?? '';

  const hasWebSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!hasWebSpeech) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      const sorted = [...list].sort((a, b) => {
        const aEn = a.lang.toLowerCase().startsWith('en') ? 0 : 1;
        const bEn = b.lang.toLowerCase().startsWith('en') ? 0 : 1;
        if (aEn !== bEn) return aEn - bEn;
        const aNat = /natural|neural|google|samantha|daniel|aria|jenny|guy|enhanced/i.test(a.name)
          ? 0
          : 1;
        const bNat = /natural|neural|google|samantha|daniel|aria|jenny|guy|enhanced/i.test(b.name)
          ? 0
          : 1;
        if (aNat !== bNat) return aNat - bNat;
        return a.name.localeCompare(b.name);
      });
      setBrowserVoices(sorted);
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [hasWebSpeech]);

  const activeVoiceKey =
    ttsEngine === 'piper' ? `piper:${piperVoice}` : `edge:${edgeVoice}:${ttsSpeed}`;

  const chunkCacheKey = (noteId: string, cIdx: number, voiceKey: string) =>
    `${noteId}::${cIdx}::${voiceKey}`;

  const stopBrowserSpeech = () => {
    if (hasWebSpeech) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  };

  const stopTts = (keepBarOpen = true) => {
    ttsRunIdRef.current += 1;
    bufferRunIdRef.current += 1;
    stopBrowserSpeech();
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
    setTtsChunkIdx(null);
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
      audioCacheRef.current.clear();
      inFlightChunkRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    savePrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    const noteId = activeNote?.id ?? '';
    let count = 0;
    for (let i = 0; i < speechChunks.length; i++) {
      if (audioCacheRef.current.has(chunkCacheKey(noteId, i, activeVoiceKey))) {
        count++;
      }
    }
    setBufferedCount(count);
  }, [activeNote?.id, speechChunks.length, activeVoiceKey]);

  const findNextSpeakable = (fromIdx: number, dir: 1 | -1 = 1): number => {
    let i = fromIdx;
    while (i >= 0 && i < blocks.length) {
      if (blocks[i]?.speakable) return i;
      i += dir;
    }
    return -1;
  };

  const firstChunkIndexForBlock = (blockIdx: number): number =>
    speechChunks.findIndex((c) => c.blockIdx >= blockIdx);

  const getOrGenerateChunk = (
    engine: 'piper' | 'edge',
    noteId: string,
    cIdx: number,
    voice: string,
    speed: number,
    onProgress?: (pct: number, label: string) => void
  ): Promise<Blob> => {
    const voiceKey = engine === 'piper' ? `piper:${voice}` : `edge:${voice}:${speed}`;
    const key = chunkCacheKey(noteId, cIdx, voiceKey);
    const cached = audioCacheRef.current.get(key);
    if (cached) return Promise.resolve(cached);

    const existing = inFlightChunkRef.current.get(key);
    if (existing) return existing;

    const text = speechChunks[cIdx].text;
    const genPromise =
      engine === 'piper'
        ? piperClient.predict(voice, text, onProgress)
        : synthesizeEdgeTts(text, voice, speed);

    const tracked = genPromise
      .then((blob) => {
        audioCacheRef.current.set(key, blob);
        inFlightChunkRef.current.delete(key);
        if (activeNoteIdRef.current === noteId) {
          let ready = 0;
          for (let i = 0; i < speechChunks.length; i++) {
            if (audioCacheRef.current.has(chunkCacheKey(noteId, i, voiceKey))) {
              ready++;
            }
          }
          setBufferedCount(ready);
        }
        return blob;
      })
      .catch((err) => {
        inFlightChunkRef.current.delete(key);
        throw err;
      });

    inFlightChunkRef.current.set(key, tracked);
    return tracked;
  };

  const startBackgroundBuffering = (
    engine: 'piper' | 'edge',
    noteId: string,
    fromChunkIdx: number,
    voice: string,
    speed: number
  ) => {
    const myBufRun = ++bufferRunIdRef.current;
    const voiceKey = engine === 'piper' ? `piper:${voice}` : `edge:${voice}:${speed}`;
    // Limit background lookahead for Edge to 4 chunks ahead to be polite to the endpoint;
    // Piper runs locally in a Web Worker so it can buffer the whole chapter smoothly!
    const maxEnd =
      engine === 'edge' ? Math.min(speechChunks.length, fromChunkIdx + 4) : speechChunks.length;

    void (async () => {
      for (let i = fromChunkIdx; i < maxEnd; i++) {
        if (bufferRunIdRef.current !== myBufRun) return;
        const key = chunkCacheKey(noteId, i, voiceKey);
        if (audioCacheRef.current.has(key)) continue;
        try {
          await getOrGenerateChunk(engine, noteId, i, voice, speed);
        } catch {
          return;
        }
      }
    })();
  };

  const playBrowserFromBlock = (
    startIdx: number,
    voiceUriOverride?: string,
    speedOverride?: number
  ) => {
    if (!hasWebSpeech) {
      setTtsStatus('error');
      setTtsError('Browser speech synthesis is not supported here.');
      return;
    }
    const targetIdx = findNextSpeakable(startIdx, 1);
    if (targetIdx === -1) {
      setTtsStatus('idle');
      setTtsBlockIdx(null);
      setTtsStatusText('Nothing to read in this chapter.');
      return;
    }

    const useVoiceUri = voiceUriOverride ?? browserVoiceURI;
    const useSpeed = speedOverride ?? ttsSpeed;
    const runId = ++ttsRunIdRef.current;
    stopBrowserSpeech();
    setTtsError(null);
    setTtsOpen(true);
    setTtsBlockIdx(targetIdx);
    setTtsChunkIdx(null);
    setTtsStatus('playing');
    setTtsStatusText('');

    const el = blockRefs.current[targetIdx];
    if (el) el.scrollIntoView({behavior: 'smooth', block: 'center'});

    const utter = new SpeechSynthesisUtterance(blocks[targetIdx].text);
    const chosenVoice = browserVoices.find((v) => v.voiceURI === useVoiceUri);
    if (chosenVoice) utter.voice = chosenVoice;
    utter.rate = useSpeed;

    utter.onend = () => {
      if (ttsRunIdRef.current !== runId) return;
      const nextIdx = findNextSpeakable(targetIdx + 1, 1);
      if (nextIdx !== -1) {
        playBrowserFromBlock(nextIdx, useVoiceUri, useSpeed);
      } else {
        setTtsStatus('idle');
        setTtsBlockIdx(null);
        setTtsStatusText('Finished reading chapter.');
      }
    };

    utter.onerror = (ev) => {
      if (ttsRunIdRef.current !== runId) return;
      if (ev.error === 'canceled' || ev.error === 'interrupted') return;
      setTtsStatus('error');
      setTtsError('Browser voice playback interrupted.');
    };

    window.speechSynthesis.speak(utter);
  };

  const playAudioEngineFromChunk = async (
    engine: 'piper' | 'edge',
    startChunkIdx: number,
    voiceOverride?: string,
    speedOverride?: number
  ) => {
    const noteId = activeNote?.id ?? '';
    if (startChunkIdx < 0 || startChunkIdx >= speechChunks.length) {
      setTtsStatus('idle');
      setTtsBlockIdx(null);
      setTtsChunkIdx(null);
      setTtsStatusText('Nothing to read in this chapter.');
      return;
    }

    const runId = ++ttsRunIdRef.current;
    stopBrowserSpeech();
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

    const currentVoice = voiceOverride ?? (engine === 'piper' ? piperVoice : edgeVoice);
    const currentSpeed = speedOverride ?? ttsSpeed;
    const voiceKey =
      engine === 'piper' ? `piper:${currentVoice}` : `edge:${currentVoice}:${currentSpeed}`;

    // If Piper voice isn't loaded in the worker yet, show live download progress
    if (engine === 'piper' && !piperClient.isVoiceReady(currentVoice)) {
      setTtsStatus('loading');
      setTtsProgress(3);
      setTtsStatusText('Loading Piper worker & OPFS voice…');
      try {
        await piperClient.init(currentVoice, (pct, label) => {
          if (ttsRunIdRef.current !== runId) return;
          setTtsProgress(pct);
          setTtsStatusText(label);
        });
      } catch (err) {
        if (ttsRunIdRef.current !== runId) return;
        setTtsStatus('error');
        setTtsError(
          err instanceof Error
            ? `Piper failed: ${err.message}. Try Browser Voice or Edge.`
            : 'Piper failed to load. Try Browser Voice or Edge.'
        );
        return;
      }
    }

    if (ttsRunIdRef.current !== runId) return;

    const chunk = speechChunks[startChunkIdx];
    const targetBlockIdx = chunk.blockIdx;
    const wasCached = audioCacheRef.current.has(chunkCacheKey(noteId, startChunkIdx, voiceKey));

    setTtsBlockIdx(targetBlockIdx);
    setTtsChunkIdx(startChunkIdx);

    const el = blockRefs.current[targetBlockIdx];
    if (el) el.scrollIntoView({behavior: 'smooth', block: 'center'});

    if (!wasCached) {
      setTtsStatus('generating');
      setTtsStatusText(
        engine === 'piper'
          ? `Piper generating sentence ${startChunkIdx + 1}…`
          : `Streaming Edge Neural sentence ${startChunkIdx + 1}…`
      );
    }

    let blob: Blob;
    try {
      blob = await getOrGenerateChunk(engine, noteId, startChunkIdx, currentVoice, currentSpeed);
    } catch (err) {
      if (ttsRunIdRef.current !== runId) return;
      setTtsStatus('error');
      const msg = err instanceof Error ? err.message : 'Speech generation failed.';
      setTtsError(
        engine === 'edge'
          ? `Edge TTS blocked by browser/network (${msg}). Switch to Piper AI or Browser Voice.`
          : `Piper error: ${msg}`
      );
      return;
    }

    if (ttsRunIdRef.current !== runId) return;

    // Immediately buffer upcoming sentences in the background (Web Worker for Piper = zero freeze!)
    startBackgroundBuffering(engine, noteId, startChunkIdx + 1, currentVoice, currentSpeed);

    const url = URL.createObjectURL(blob);
    audioUrlRef.current = url;
    const audio = new Audio(url);
    // For Piper, apply playbackRate cleanly so changing speed works instantaneously without re-generating!
    audio.playbackRate = engine === 'piper' ? currentSpeed : 1.0;
    audioRef.current = audio;

    audio.onended = () => {
      if (ttsRunIdRef.current !== runId) return;
      if (audioUrlRef.current === url) {
        URL.revokeObjectURL(url);
        audioUrlRef.current = null;
      }
      if (startChunkIdx + 1 < speechChunks.length) {
        void playAudioEngineFromChunk(engine, startChunkIdx + 1, currentVoice, currentSpeed);
      } else {
        setTtsStatus('idle');
        setTtsBlockIdx(null);
        setTtsChunkIdx(null);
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

  const playFromBlock = (startIdx: number) => {
    if (ttsEngine === 'browser') {
      playBrowserFromBlock(startIdx);
      return;
    }
    const cIdx = firstChunkIndexForBlock(startIdx);
    if (cIdx === -1) {
      setTtsStatus('idle');
      setTtsBlockIdx(null);
      setTtsStatusText('Nothing to read in this chapter.');
      return;
    }
    void playAudioEngineFromChunk(ttsEngine, cIdx);
  };

  const handleTogglePlayPause = () => {
    if (ttsEngine === 'browser' && hasWebSpeech) {
      if (ttsStatus === 'playing') {
        window.speechSynthesis.pause();
        setTtsStatus('paused');
        return;
      }
      if (ttsStatus === 'paused') {
        window.speechSynthesis.resume();
        setTtsStatus('playing');
        return;
      }
      playBrowserFromBlock(ttsBlockIdx ?? 0);
      return;
    }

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
    if (ttsEngine !== 'browser' && ttsChunkIdx !== null) {
      void playAudioEngineFromChunk(ttsEngine, ttsChunkIdx);
    } else {
      playFromBlock(ttsBlockIdx ?? 0);
    }
  };

  const switchEngine = (next: TtsEngine) => {
    if (next === ttsEngine) return;
    const resumeBlock = ttsBlockIdx;
    const wasPlaying = ttsStatus === 'playing';
    stopTts(true);
    setPrefs((p) => ({...p, ttsEngine: next}));
    if (wasPlaying && resumeBlock !== null) {
      window.setTimeout(() => {
        if (next === 'browser') {
          playBrowserFromBlock(resumeBlock);
        } else {
          const cIdx = Math.max(0, firstChunkIndexForBlock(resumeBlock));
          void playAudioEngineFromChunk(next, cIdx);
        }
      }, 40);
    }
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
      <header
        className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 backdrop-blur-md transition-colors duration-300 ${chromeCls}`}
      >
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
              {activeNote
                ? `Chapter ${currentIdx + 1} of ${notes.length} · ${activeMeta.mins} min read`
                : 'Empty book'}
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
                  prefs.theme === t
                    ? 'ring-2 ring-[#007AFF] ring-offset-1 ring-offset-transparent'
                    : 'opacity-70 hover:opacity-100'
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

          {/* Listen (Piper AI Worker / Edge Neural / Browser Voice) */}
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
            title="Read aloud with Piper AI (Web Worker), Edge Neural, or Browser Voice"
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

      {/* Triple-Engine TTS Control Bar */}
      {ttsOpen && (
        <div
          className={`animate-fade-slide-up flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b px-4 py-2 text-xs backdrop-blur-md transition-colors duration-300 ${chromeCls}`}
        >
          {/* Engine Switcher + Transport */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center rounded-lg border border-current/15 p-0.5 text-[10.5px]">
              <button
                type="button"
                onClick={() => switchEngine('piper')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                  ttsEngine === 'piper' ? 'bg-[#007AFF] text-white' : 'opacity-70 hover:opacity-100'
                }`}
                title="Piper AI runs in a background Web Worker (OPFS cached, never freezes UI)"
              >
                <Cpu className="h-3 w-3" />
                Piper AI
              </button>
              <button
                type="button"
                onClick={() => switchEngine('edge')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                  ttsEngine === 'edge' ? 'bg-[#007AFF] text-white' : 'opacity-70 hover:opacity-100'
                }`}
                title="Microsoft Edge neural voices (zero download, zero CPU; requires online access)"
              >
                <Cloud className="h-3 w-3" />
                Edge
              </button>
              <button
                type="button"
                onClick={() => switchEngine('browser')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                  ttsEngine === 'browser' ? 'bg-[#007AFF] text-white' : 'opacity-70 hover:opacity-100'
                }`}
                title="Instant built-in system text-to-speech (zero download)"
              >
                <Volume2 className="h-3 w-3" />
                Browser
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const prev = ttsBlockIdx !== null ? findNextSpeakable(ttsBlockIdx - 1, -1) : -1;
                if (prev !== -1) playFromBlock(prev);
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
              disabled={
                ttsStatus === 'loading' || ttsStatus === 'generating' || blocks.length === 0
              }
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
                    ? 'Starting…'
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
                const next =
                  ttsBlockIdx !== null
                    ? findNextSpeakable(ttsBlockIdx + 1, 1)
                    : findNextSpeakable(0, 1);
                if (next !== -1) playFromBlock(next);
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

          {/* Status & Buffer Progress */}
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
            ) : ttsEngine === 'piper' ? (
              <span className="truncate text-[11px] opacity-75 tabular-nums">
                {ttsStatusText ||
                  (ttsBlockIdx !== null
                    ? `Piper Worker · ${(ttsChunkIdx ?? 0) + 1}/${speechChunks.length} · ${bufferedCount}/${speechChunks.length} buffered`
                    : speechChunks.length > 0
                      ? `Piper AI (Web Worker · OPFS) · ${speechChunks.length} chunks${bufferedCount > 0 ? ` (${bufferedCount} cached)` : ''}`
                      : 'Piper AI · Ready')}
              </span>
            ) : ttsEngine === 'edge' ? (
              <span className="truncate text-[11px] opacity-75 tabular-nums">
                {ttsStatusText ||
                  (ttsBlockIdx !== null
                    ? `Edge Neural · ${(ttsChunkIdx ?? 0) + 1}/${speechChunks.length} · ${bufferedCount} cached`
                    : 'Edge Neural · Cloud voices (falls back cleanly if blocked)')}
              </span>
            ) : (
              <span className="truncate text-[11px] opacity-75">
                {ttsStatusText ||
                  (ttsBlockIdx !== null
                    ? `Browser Voice · Paragraph ${ttsBlockIdx + 1} of ${blocks.length}`
                    : 'Browser Voice · Instant playback, click any paragraph')}
              </span>
            )}
          </div>

          {/* Voice & Speed Pickers */}
          <div className="flex items-center gap-1.5">
            {ttsEngine === 'piper' ? (
              <select
                value={piperVoice}
                onChange={(e) => {
                  const nextVoice = e.target.value;
                  bufferRunIdRef.current += 1;
                  setPrefs((p) => ({...p, piperVoice: nextVoice}));
                  if (ttsStatus === 'playing' || ttsStatus === 'paused') {
                    void playAudioEngineFromChunk('piper', ttsChunkIdx ?? 0, nextVoice, ttsSpeed);
                  }
                }}
                aria-label="Piper voice"
                className="max-w-[165px] rounded-lg border border-current/15 bg-transparent px-2 py-1 text-[11px] outline-none"
              >
                {PIPER_VOICES.map((v) => (
                  <option
                    key={v.id}
                    value={v.id}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {v.label}
                  </option>
                ))}
              </select>
            ) : ttsEngine === 'edge' ? (
              <select
                value={edgeVoice}
                onChange={(e) => {
                  const nextVoice = e.target.value;
                  bufferRunIdRef.current += 1;
                  setPrefs((p) => ({...p, edgeVoice: nextVoice}));
                  if (ttsStatus === 'playing' || ttsStatus === 'paused') {
                    void playAudioEngineFromChunk('edge', ttsChunkIdx ?? 0, nextVoice, ttsSpeed);
                  }
                }}
                aria-label="Edge voice"
                className="max-w-[165px] rounded-lg border border-current/15 bg-transparent px-2 py-1 text-[11px] outline-none"
              >
                {EDGE_VOICES.map((v) => (
                  <option
                    key={v.id}
                    value={v.id}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {v.label}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={browserVoiceURI}
                onChange={(e) => {
                  const nextUri = e.target.value;
                  setPrefs((p) => ({...p, browserVoice: nextUri}));
                  if (ttsStatus === 'playing' && ttsBlockIdx !== null) {
                    playBrowserFromBlock(ttsBlockIdx, nextUri, ttsSpeed);
                  }
                }}
                aria-label="Browser voice"
                className="max-w-[165px] rounded-lg border border-current/15 bg-transparent px-2 py-1 text-[11px] outline-none"
              >
                <option
                  value=""
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Default System Voice
                </option>
                {browserVoices.map((v) => (
                  <option
                    key={v.voiceURI}
                    value={v.voiceURI}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            )}
            <select
              value={ttsSpeed}
              onChange={(e) => {
                const nextSpeed = Number(e.target.value);
                setPrefs((p) => ({...p, speed: nextSpeed}));
                if (ttsEngine === 'piper' && audioRef.current) {
                  // Instant pitch-friendly speed change without re-generating!
                  audioRef.current.playbackRate = nextSpeed;
                } else if (ttsStatus === 'playing') {
                  if (ttsEngine === 'browser' && ttsBlockIdx !== null) {
                    playBrowserFromBlock(ttsBlockIdx, browserVoiceURI, nextSpeed);
                  } else if (ttsEngine === 'edge') {
                    bufferRunIdRef.current += 1;
                    void playAudioEngineFromChunk(
                      'edge',
                      ttsChunkIdx ?? 0,
                      edgeVoice,
                      nextSpeed
                    );
                  }
                }
              }}
              aria-label="Speaking speed"
              className="rounded-lg border border-current/15 bg-transparent px-1.5 py-1 text-[11px] tabular-nums outline-none"
            >
              {TTS_SPEEDS.map((sp) => (
                <option
                  key={sp}
                  value={sp}
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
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

              {/* Rendered Prose */}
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
                                playFromBlock(idx);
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
