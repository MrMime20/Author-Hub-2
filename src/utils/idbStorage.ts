import type {CodexState} from '../types.ts';
import {buildPersistPayload, countCodexTotals, sanitizeLoadedState} from './storage.ts';

const IDB_NAME = 'author_hub_idb_v1';
const IDB_VERSION = 2;
const IDB_STORE = 'state';
const IDB_BACKUP_STORE = 'backups';
const IDB_RECORD_KEY = 'codex_state_v1';
const IDB_META_KEY = 'lorecodex_idb_meta_v1';
const IDB_LAST_AUTO_BACKUP_KEY = 'lorecodex_last_auto_backup_v1';
const MAX_ROLLING_BACKUPS = 12;
const AUTO_BACKUP_INTERVAL_MS = 15 * 60 * 1000;

interface IdbEnvelope {
  schemaVersion: 1;
  savedAt: string;
  payload: CodexState;
}

export type BackupReason = 'auto' | 'manual' | 'pre-restore';

export interface RollingBackupMeta {
  id: string;
  createdAt: string;
  reason: BackupReason;
  label?: string;
  projectCount: number;
  noteCount: number;
  sizeBytes: number;
}

interface RollingBackupRecord extends RollingBackupMeta {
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
      if (!db.objectStoreNames.contains(IDB_BACKUP_STORE)) {
        db.createObjectStore(IDB_BACKUP_STORE, {keyPath: 'id'});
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
  options?: {localMirrorOk?: boolean; savedAt?: string; prebuiltPayload?: CodexState}
): Promise<boolean> {
  if (!isIndexedDbAvailable()) return false;
  const savedAt = options?.savedAt ?? new Date().toISOString();
  const payload = options?.prebuiltPayload ?? buildPersistPayload(state);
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

function estimateStateBytes(payload: CodexState): number {
  try {
    return new Blob([JSON.stringify(payload)]).size;
  } catch {
    return 0;
  }
}

function countAllNotes(state: CodexState): number {
  let total = 0;
  for (const p of state.projects) {
    total += countCodexTotals(p.nodes).notes;
  }
  return total;
}

function getLastAutoBackupMs(): number {
  try {
    const raw = localStorage.getItem(IDB_LAST_AUTO_BACKUP_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) ? num : 0;
  } catch {
    return 0;
  }
}

function setLastAutoBackupMs(ms: number): void {
  try {
    localStorage.setItem(IDB_LAST_AUTO_BACKUP_KEY, String(ms));
  } catch {
    // Ignore quota failures
  }
}

export async function saveRollingBackup(
  state: CodexState,
  reason: BackupReason = 'manual',
  label?: string,
  prebuiltPayload?: CodexState
): Promise<RollingBackupMeta | null> {
  if (!isIndexedDbAvailable()) return null;
  const payload = prebuiltPayload ?? buildPersistPayload(state);
  const now = new Date();
  const id = `bak_${now.getTime()}_${Math.random().toString(36).slice(2, 7)}`;
  const record: RollingBackupRecord = {
    id,
    createdAt: now.toISOString(),
    reason,
    label,
    projectCount: payload.projects.length,
    noteCount: countAllNotes(payload),
    sizeBytes: estimateStateBytes(payload),
    payload,
  };

  try {
    const db = await getDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_BACKUP_STORE, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Backup write failed.'));
      tx.onabort = () => reject(tx.error ?? new Error('Backup transaction aborted.'));
      const store = tx.objectStore(IDB_BACKUP_STORE);
      store.put(record);
    });

    if (reason === 'auto') {
      setLastAutoBackupMs(now.getTime());
    }

    // Prune oldest auto backups beyond MAX_ROLLING_BACKUPS while keeping manual/pre-restore safest
    const all = await listRollingBackups();
    if (all.length > MAX_ROLLING_BACKUPS) {
      const toDelete = all
        .slice(MAX_ROLLING_BACKUPS)
        .map((m) => m.id);
      if (toDelete.length > 0) {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(IDB_BACKUP_STORE, 'readwrite');
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error ?? new Error('Backup prune failed.'));
          const store = tx.objectStore(IDB_BACKUP_STORE);
          for (const delId of toDelete) store.delete(delId);
        });
      }
    }

    const {payload: _unused, ...meta} = record;
    void _unused;
    return meta;
  } catch (err) {
    console.warn('Failed to save rolling backup:', err);
    return null;
  }
}

export function maybeAutoBackup(state: CodexState, prebuiltPayload?: CodexState): void {
  if (!isIndexedDbAvailable() || state.projects.length === 0) return;
  const elapsed = Date.now() - getLastAutoBackupMs();
  if (elapsed < AUTO_BACKUP_INTERVAL_MS) return;
  // Set optimistically to prevent concurrent triggers during async write
  setLastAutoBackupMs(Date.now());
  void saveRollingBackup(state, 'auto', undefined, prebuiltPayload);
}

export async function listRollingBackups(): Promise<RollingBackupMeta[]> {
  if (!isIndexedDbAvailable()) return [];
  try {
    const db = await getDb();
    const records = await new Promise<RollingBackupRecord[]>((resolve, reject) => {
      const tx = db.transaction(IDB_BACKUP_STORE, 'readonly');
      const store = tx.objectStore(IDB_BACKUP_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as RollingBackupRecord[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error('Failed to list backups.'));
    });

    return records
      .map(({payload: _p, ...meta}) => {
        void _p;
        return meta;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch (err) {
    console.warn('Failed to list rolling backups:', err);
    return [];
  }
}

export async function loadRollingBackup(id: string): Promise<CodexState | null> {
  if (!isIndexedDbAvailable()) return null;
  try {
    const db = await getDb();
    const record = await new Promise<RollingBackupRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_BACKUP_STORE, 'readonly');
      const store = tx.objectStore(IDB_BACKUP_STORE);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result as RollingBackupRecord | undefined);
      req.onerror = () => reject(req.error ?? new Error('Failed to load backup.'));
    });
    if (!record || !record.payload) return null;
    return sanitizeLoadedState(record.payload);
  } catch (err) {
    console.warn('Failed to load rolling backup:', err);
    return null;
  }
}

export async function deleteRollingBackup(id: string): Promise<boolean> {
  if (!isIndexedDbAvailable()) return false;
  try {
    const db = await getDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_BACKUP_STORE, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete backup.'));
      tx.objectStore(IDB_BACKUP_STORE).delete(id);
    });
    return true;
  } catch (err) {
    console.warn('Failed to delete rolling backup:', err);
    return false;
  }
}
