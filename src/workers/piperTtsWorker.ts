import {TtsSession, type Progress, type VoiceId} from '@mintplex-labs/piper-tts-web';

type WorkerRequest =
  | {type: 'init'; id: number; voiceId: VoiceId}
  | {type: 'predict'; id: number; voiceId: VoiceId; text: string};

type WorkerResponse =
  | {type: 'progress'; id: number; pct: number; label: string}
  | {type: 'ready'; id: number; voiceId: VoiceId}
  | {type: 'audio'; id: number; buffer: ArrayBuffer; mime: string}
  | {type: 'error'; id: number; message: string};

let activeVoiceId: VoiceId | null = null;
let sessionPromise: Promise<TtsSession> | null = null;

function post(msg: WorkerResponse, transfer?: Transferable[]) {
  if (transfer && transfer.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (self as any).postMessage(msg, transfer);
  } else {
    self.postMessage(msg);
  }
}

async function ensureSession(voiceId: VoiceId, reqId: number): Promise<TtsSession> {
  if (activeVoiceId === voiceId && sessionPromise) {
    return sessionPromise;
  }

  activeVoiceId = voiceId;
  sessionPromise = (async () => {
    const progress = (p: Progress) => {
      const pct = p.total > 0 ? Math.min(99, Math.round((p.loaded / p.total) * 100)) : 12;
      const mbLoaded = (p.loaded / (1024 * 1024)).toFixed(1);
      const mbTotal = p.total > 0 ? (p.total / (1024 * 1024)).toFixed(1) : '?';
      post({
        type: 'progress',
        id: reqId,
        pct,
        label: p.total > 0 ? `Downloading voice (${mbLoaded}/${mbTotal} MB)…` : 'Preparing Piper voice…',
      });
    };

    post({type: 'progress', id: reqId, pct: 5, label: 'Loading Piper WASM engine…'});
    const session = await TtsSession.create({
      voiceId,
      progress,
    });
    return session;
  })();

  try {
    return await sessionPromise;
  } catch (err) {
    if (activeVoiceId === voiceId) {
      activeVoiceId = null;
      sessionPromise = null;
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
      const blob = await session.predict(msg.text);
      const buffer = await blob.arrayBuffer();
      post(
        {
          type: 'audio',
          id: msg.id,
          buffer,
          mime: blob.type || 'audio/wav',
        },
        [buffer]
      );
    } catch (err) {
      post({
        type: 'error',
        id: msg.id,
        message: err instanceof Error ? err.message : 'Failed to synthesize speech.',
      });
    }
  }
});
