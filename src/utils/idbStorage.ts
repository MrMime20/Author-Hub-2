import type {CodexState} from '../types.ts';
import {buildPersistPayload, sanitizeLoadedState} from './storage.ts';

const IDB_NAME = 'author_hub_idb_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'state';
const IDB_RECORD_KEY = 'codex_state_v1';
const IDB_META_KEY = 'lorecodex_idb_meta_v1';

interface IdbEnvelope {
  schemaVersion: 1;
  savedAt: string;
  payload: CodexState;
}

export interface IdbLoadResult {
  state: CodexState;
  savedAt: string;
}

function isIndexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
    req.onblocked = () => reject(new Error('IndexedDB open blocked.'));
  });
}

let cachedDbPromise: Promise<IDBDatabase> | null = null;

function getDb(): Promise<IDBDatabase> {
  if (!cachedDbPromise) {
    cachedDbPromise = openDatabase().catch((err) => {
      cachedDbPromise = null;
      throw err;
    });
  }
  return cachedDbPromise;
}

function writeMetaTimestamp(savedAt: string, localMirrorOk: boolean): void {
  try {
    localStorage.setItem(IDB_META_KEY, JSON.stringify({savedAt, localMirrorOk}));
  } catch {
    // Ignore when localStorage itself is at quota
  }
}

export function readIdbMeta(): {savedAt: string; localMirrorOk: boolean} | null {
  try {
    const raw = localStorage.getItem(IDB_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {savedAt?: unknown; localMirrorOk?: unknown};
    if (typeof parsed.savedAt !== 'string') return null;
    return {
      savedAt: parsed.savedAt,
      localMirrorOk: Boolean(parsed.localMirrorOk),
    };
  } catch {
    return null;
  }
}

export async function loadStateFromIndexedDB(): Promise<IdbLoadResult | null> {
  if (!isIndexedDbAvailable()) return null;
  try {
    const db = await getDb();
    const record = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_RECORD_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed.'));
    });

    if (!record || typeof record !== 'object') return null;
    const maybeEnv = record as Partial<IdbEnvelope>;
    const rawState =
      maybeEnv.payload && typeof maybeEnv.payload === 'object'
        ? maybeEnv.payload
        : (record as Partial<CodexState>);
    const sanitized = sanitizeLoadedState(rawState);
    if (!sanitized) return null;

    const savedAt =
      typeof maybeEnv.savedAt === 'string'
        ? maybeEnv.savedAt
        : getLatestProjectTimestamp(sanitized) ?? new Date(0).toISOString();

    return {state: sanitized, savedAt};
  } catch (err) {
    console.warn('Failed to read IndexedDB state:', err);
    return null;
  }
}

export async function saveStateToIndexedDB(
  state: CodexState,
  options?: {localMirrorOk?: boolean; savedAt?: string}
): Promise<boolean> {
  if (!isIndexedDbAvailable()) return false;
  const savedAt = options?.savedAt ?? new Date().toISOString();
  const payload = buildPersistPayload(state);
  const envelope: IdbEnvelope = {
    schemaVersion: 1,
    savedAt,
    payload,
  };
  try {
    const db = await getDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed.'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
      const store = tx.objectStore(IDB_STORE);
      store.put(envelope, IDB_RECORD_KEY);
    });
    writeMetaTimestamp(savedAt, options?.localMirrorOk ?? true);
    return true;
  } catch (err) {
    console.warn('Failed to write IndexedDB state:', err);
    return false;
  }
}

export function getLatestProjectTimestamp(state: CodexState): string | null {
  let latestMs = -1;
  let latestIso: string | null = null;
  for (const p of state.projects) {
    const ms = Date.parse(p.updatedAt);
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latestIso = p.updatedAt;
    }
  }
  return latestIso;
}
