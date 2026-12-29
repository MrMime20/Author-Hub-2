import {TtsSession, type Progress, type VoiceId} from '@mintplex-labs/piper-tts-web';
import {
  applyPronunciationGuide,
  normalizeTextForTts,
  splitAtEmDashPauses,
  type PronunciationRule,
} from '../utils/ttsNormalizer.ts';

type WorkerRequest =
  | {type: 'init'; id: number; voiceId: VoiceId}
  | {
      type: 'predict';
      id: number;
      voiceId: VoiceId;
      text: string;
      pauseMs?: number;
      pronunciations?: PronunciationRule[];
    };

type WorkerResponse =
  | {type: 'progress'; id: number; pct: number; label: string}
  | {type: 'ready'; id: number; voiceId: string}
  | {type: 'audio'; id: number; buffer: ArrayBuffer; mime: string}
  | {type: 'error'; id: number; message: string};

// Override @mintplex-labs/piper-tts-web@1.0.5's outdated cdnjs 1.18.0 default
// so ONNX Runtime Web matches the installed 1.31.1 build (with CORS + .mjs files).
const PIPER_WASM_PATHS = {
  onnxWasm: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/',
  piperWasm:
    'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm',
  piperData:
    'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data',
};

let activeVoiceId: VoiceId | null = null;
let sessionPromise: Promise<TtsSession> | null = null;

function clearUpstreamSingleton(): void {
  const ctor = TtsSession as unknown as {_instance: TtsSession | null};
  if (ctor && '_instance' in ctor) {
    ctor._instance = null;
  }
}

function post(msg: WorkerResponse, transfer?: Transferable[]) {
  if (transfer && transfer.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (self as any).postMessage(msg, transfer);
  } else {
    self.postMessage(msg);
  }
}

/**
 * Concatenates multiple 16-bit mono PCM WAV buffers with a real silent gap between them.
 * Used so Piper pauses genuinely at em dashes (— / --) instead of rushing past them.
 */
function concatWavBuffersWithPause(buffers: ArrayBuffer[], pauseMs: number): ArrayBuffer {
  if (buffers.length === 1) return buffers[0];

  const firstView = new DataView(buffers[0]);
  const numChannels = firstView.getUint16(22, true) || 1;
  const sampleRate = firstView.getUint32(24, true) || 22050;
  const bitsPerSample = firstView.getUint16(34, true) || 16;
  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  const blockAlign = numChannels * bytesPerSample;
  const pauseBytes = Math.round((sampleRate * Math.max(80, Math.min(1200, pauseMs))) / 1000) * blockAlign;

  const pcmChunks: Uint8Array[] = [];
  let totalPcmBytes = 0;

  for (let i = 0; i < buffers.length; i++) {
    const buf = buffers[i];
    if (buf.byteLength <= 44) continue;
    const pcm = new Uint8Array(buf, 44);
    pcmChunks.push(pcm);
    totalPcmBytes += pcm.byteLength;
    if (i < buffers.length - 1) {
      totalPcmBytes += pauseBytes;
    }
  }

  const out = new ArrayBuffer(44 + totalPcmBytes);
  const outView = new DataView(out);
  const outBytes = new Uint8Array(out);
  // Copy WAV header from first chunk
  outBytes.set(new Uint8Array(buffers[0], 0, 44), 0);
  // Patch RIFF size and data chunk size
  outView.setUint32(4, 36 + totalPcmBytes, true);
  outView.setUint32(40, totalPcmBytes, true);

  let offset = 44;
  for (let i = 0; i < pcmChunks.length; i++) {
    outBytes.set(pcmChunks[i], offset);
    offset += pcmChunks[i].byteLength;
    if (i < pcmChunks.length - 1) {
      // Zero-filled bytes are exact silence in signed 16-bit PCM
      offset += pauseBytes;
    }
  }

  return out;
}

async function ensureSession(voiceId: VoiceId, reqId: number): Promise<TtsSession> {
  if (activeVoiceId === voiceId && sessionPromise) {
    return sessionPromise;
  }

  clearUpstreamSingleton();
  activeVoiceId = voiceId;
  sessionPromise = (async () => {
    const progress = (p: Progress) => {
      if (p.url?.startsWith('tts://')) return;
      const pct = p.total > 0 ? Math.min(99, Math.round((p.loaded / p.total) * 100)) : 12;
      const mbLoaded = (p.loaded / (1024 * 1024)).toFixed(1);
      const mbTotal = p.total > 0 ? (p.total / (1024 * 1024)).toFixed(1) : '?';
      post({
        type: 'progress',
        id: reqId,
        pct,
        label:
          p.total > 0
            ? `Downloading voice (${mbLoaded}/${mbTotal} MB)…`
            : 'Preparing Piper voice…',
      });
    };

    post({type: 'progress', id: reqId, pct: 5, label: 'Loading Piper speech engine…'});

    const session = await TtsSession.create({
      voiceId,
      progress,
      wasmPaths: PIPER_WASM_PATHS,
    });
    return session;
  })();

  try {
    return await sessionPromise;
  } catch (err) {
    if (activeVoiceId === voiceId) {
      activeVoiceId = null;
      sessionPromise = null;
      clearUpstreamSingleton();
    }
    throw err;
  }
}

self.addEventListener('message', async (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  if (!msg) return;

  if (msg.type === 'init') {
    try {
      await ensureSession(msg.voiceId, msg.id);
      post({type: 'ready', id: msg.id, voiceId: msg.voiceId});
    } catch (err) {
      post({
        type: 'error',
        id: msg.id,
        message: err instanceof Error ? err.message : 'Failed to initialize Piper voice model.',
      });
    }
    return;
  }

  if (msg.type === 'predict') {
    try {
      const session = await ensureSession(msg.voiceId, msg.id);
      const baseNormalized = normalizeTextForTts(msg.text);
      const normalized = applyPronunciationGuide(baseNormalized, msg.pronunciations);
      const clauses = splitAtEmDashPauses(normalized);

      if (clauses.length <= 1) {
        const blob = await session.predict(clauses[0] || normalized);
        const buffer = await blob.arrayBuffer();
        post({type: 'audio', id: msg.id, buffer, mime: blob.type || 'audio/wav'}, [buffer]);
        return;
      }

      // Synthesize each em-dash clause separately and stitch with a crisp real silence gap
      const wavBuffers: ArrayBuffer[] = [];
      let mime = 'audio/x-wav';
      for (let i = 0; i < clauses.length; i++) {
        let clause = clauses[i];
        // Ensure soft trailing cadence before an em-dash pause if it lacks punctuation
        if (i < clauses.length - 1 && !/[.,!?;:]$/.test(clause)) {
          clause = `${clause},`;
        }
        const blob = await session.predict(clause);
        mime = blob.type || mime;
        wavBuffers.push(await blob.arrayBuffer());
      }

      const merged = concatWavBuffersWithPause(wavBuffers, msg.pauseMs ?? 280);
      post({type: 'audio', id: msg.id, buffer: merged, mime}, [merged]);
    } catch (err) {
      post({
        type: 'error',
        id: msg.id,
        message: err instanceof Error ? err.message : 'Failed to synthesize speech.',
      });
    }
  }
});
