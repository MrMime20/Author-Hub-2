import type {CodexState} from '../types.ts';

export const DRIVE_ASSET_PREFIX = 'drive-asset://';
const DRIVE_ASSET_FOLDER_NAME = 'AuthorHub_Assets';
const ASSET_MAP_STORAGE_KEY = 'lorecodex_drive_asset_map_v1';
const ASSET_IDB_NAME = 'author_hub_assets_v1';
const ASSET_IDB_STORE = 'assets';
const MIN_OFFLOAD_DATA_URL_LEN = 8192; // Only offload images >= ~8KB

export interface DriveAssetManifestEntry {
  fileId: string;
  mimeType: string;
  bytes: number;
  name?: string;
}

export type DriveAssetManifest = Record<string, DriveAssetManifestEntry>;

interface LocalAssetMap {
  folderId?: string;
  entries: Record<string, DriveAssetManifestEntry>;
}

export type DriveAuthorizedFetch = (
  url: string,
  init?: RequestInit,
  allowSilentRefresh?: boolean
) => Promise<Response>;

let assetDbPromise: Promise<IDBDatabase | null> | null = null;

function openAssetDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (assetDbPromise) return assetDbPromise;
  assetDbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(ASSET_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(ASSET_IDB_STORE)) {
          db.createObjectStore(ASSET_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return assetDbPromise;
}

async function idbGetAsset(hash: string): Promise<string | null> {
  const db = await openAssetDb();
  if (!db) return null;
  return new Promise<string | null>((resolve) => {
    try {
      const tx = db.transaction(ASSET_IDB_STORE, 'readonly');
      const req = tx.objectStore(ASSET_IDB_STORE).get(hash);
      req.onsuccess = () => {
        resolve(typeof req.result === 'string' ? req.result : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPutAsset(hash: string, dataUrl: string): Promise<void> {
  const db = await openAssetDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(ASSET_IDB_STORE, 'readwrite');
      tx.objectStore(ASSET_IDB_STORE).put(dataUrl, hash);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

function readLocalAssetMap(): LocalAssetMap {
  try {
    const raw = localStorage.getItem(ASSET_MAP_STORAGE_KEY);
    if (!raw) return {entries: {}};
    const parsed = JSON.parse(raw) as Partial<LocalAssetMap>;
    return {
      folderId: typeof parsed.folderId === 'string' ? parsed.folderId : undefined,
      entries: parsed.entries && typeof parsed.entries === 'object' ? parsed.entries : {},
    };
  } catch {
    return {entries: {}};
  }
}

function writeLocalAssetMap(map: LocalAssetMap): void {
  try {
    localStorage.setItem(ASSET_MAP_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage limits
  }
}

export function clearDriveAssetCacheMap(): void {
  try {
    localStorage.removeItem(ASSET_MAP_STORAGE_KEY);
  } catch {
    // ignore
  }
}

async function hashDataUrl(dataUrl: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(dataUrl);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      const bytes = new Uint8Array(buf);
      let hex = '';
      for (let i = 0; i < 16; i += 1) {
        hex += bytes[i].toString(16).padStart(2, '0');
      }
      return hex;
    }
  } catch {
    // Fallback below
  }
  // Deterministic 64-bit FNV-1a-style hex fallback
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < dataUrl.length; i += 1) {
    const c = dataUrl.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0') +
    dataUrl.length.toString(16).padStart(8, '0')
  );
}

function parseDataImageUrl(dataUrl: string): {mimeType: string; base64: string; ext: string} | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const base64 = match[2];
  let ext = 'bin';
  if (mimeType.includes('png')) ext = 'png';
  else if (mimeType.includes('jpeg') || mimeType.includes('jpg')) ext = 'jpg';
  else if (mimeType.includes('webp')) ext = 'webp';
  else if (mimeType.includes('gif')) ext = 'gif';
  else if (mimeType.includes('svg')) ext = 'svg';
  return {mimeType, base64, ext};
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not decode Drive image asset.'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Could not read Drive image asset.'));
    reader.readAsDataURL(blob);
  });
}

async function ensureAssetFolderId(
  authorizedFetch: DriveAuthorizedFetch,
  apiBase: string,
  map: LocalAssetMap
): Promise<string> {
  if (map.folderId) {
    return map.folderId;
  }
  const params = new URLSearchParams({
    q: `name='${DRIVE_ASSET_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id, name)',
    spaces: 'drive',
    pageSize: '5',
  });
  const searchRes = await authorizedFetch(`${apiBase}/files?${params.toString()}`);
  const searchData = (await searchRes.json()) as {files?: Array<{id?: string}>};
  const existingId = searchData.files?.[0]?.id;
  if (existingId) {
    map.folderId = existingId;
    writeLocalAssetMap(map);
    return existingId;
  }

  const createRes = await authorizedFetch(`${apiBase}/files`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json; charset=UTF-8'},
    body: JSON.stringify({
      name: DRIVE_ASSET_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const created = (await createRes.json()) as {id?: string};
  if (!created.id) {
    throw new Error('Drive did not return a folder ID for AuthorHub_Assets.');
  }
  map.folderId = created.id;
  writeLocalAssetMap(map);
  return created.id;
}

async function findAssetFileByName(
  fileName: string,
  authorizedFetch: DriveAuthorizedFetch,
  apiBase: string
): Promise<string | null> {
  const params = new URLSearchParams({
    q: `name='${fileName}' and trashed=false`,
    fields: 'files(id, name)',
    spaces: 'drive',
    pageSize: '3',
  });
  const res = await authorizedFetch(`${apiBase}/files?${params.toString()}`);
  const data = (await res.json()) as {files?: Array<{id?: string}>};
  return data.files?.[0]?.id ?? null;
}

async function uploadSingleAsset(
  fileName: string,
  mimeType: string,
  bytes: Uint8Array,
  folderId: string,
  authorizedFetch: DriveAuthorizedFetch,
  uploadBase: string
): Promise<string> {
  const metadata = {
    name: fileName,
    parents: [folderId],
    mimeType,
  };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], {type: 'application/json'}));
  form.append('file', new Blob([bytes as unknown as BlobPart], {type: mimeType}));

  const res = await authorizedFetch(`${uploadBase}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    body: form,
  });
  const data = (await res.json()) as {id?: string};
  if (!data.id) {
    throw new Error(`Drive upload did not return an ID for ${fileName}.`);
  }
  return data.id;
}

export interface OffloadImagesResult {
  state: CodexState;
  manifest: DriveAssetManifest;
  uploadedCount: number;
  reusedCount: number;
  failedCount: number;
  savedBytes: number;
}

/**
 * Walks a deep clone of the state payload being uploaded to Google Drive and offloads
 * large embedded `data:image/...` strings into individual files inside `AuthorHub_Assets`.
 *
 * SAFETY GUARANTEE:
 * - Never mutates the caller's live state object.
 * - If any individual asset upload fails, leaves the original `data:image/...` string
 *   untouched in the JSON payload so no image can ever be lost.
 */
export async function offloadImagesForDrive(
  state: CodexState,
  authorizedFetch: DriveAuthorizedFetch,
  apiBase: string,
  uploadBase: string
): Promise<OffloadImagesResult> {
  const cloned = JSON.parse(JSON.stringify(state)) as CodexState;
  const localMap = readLocalAssetMap();
  const manifest: DriveAssetManifest = {};
  const uniqueImages = new Map<string, {hash: string; dataUrl: string}>();

  // First pass: discover candidate data:image URLs (skip small icons/thumbnails < 8KB)
  const collect = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) collect(item);
      return;
    }
    const obj = node as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      const val = obj[key];
      if (
        typeof val === 'string' &&
        val.length >= MIN_OFFLOAD_DATA_URL_LEN &&
        val.startsWith('data:image/')
      ) {
        if (!uniqueImages.has(val)) {
          uniqueImages.set(val, {hash: '', dataUrl: val});
        }
      } else if (val && typeof val === 'object') {
        collect(val);
      }
    }
  };
  collect(cloned);

  if (uniqueImages.size === 0) {
    return {
      state: cloned,
      manifest,
      uploadedCount: 0,
      reusedCount: 0,
      failedCount: 0,
      savedBytes: 0,
    };
  }

  let uploadedCount = 0;
  let reusedCount = 0;
  let failedCount = 0;
  let savedBytes = 0;
  let folderId: string | null = localMap.folderId ?? null;
  const urlToRef = new Map<string, string>();

  for (const [dataUrl] of uniqueImages) {
    const parsed = parseDataImageUrl(dataUrl);
    if (!parsed) continue;
    const hash = await hashDataUrl(dataUrl);
    const ref = `${DRIVE_ASSET_PREFIX}${hash}`;
    const fileName = `asset_${hash}.${parsed.ext}`;

    // Cache locally in IndexedDB for instant offline/reload hydration
    await idbPutAsset(hash, dataUrl);

    const existing = localMap.entries[hash];
    if (existing?.fileId) {
      manifest[hash] = existing;
      urlToRef.set(dataUrl, ref);
      reusedCount += 1;
      savedBytes += Math.max(0, dataUrl.length - ref.length);
      continue;
    }

    try {
      // Check if another device already uploaded this exact content-hashed asset
      const foundId = await findAssetFileByName(fileName, authorizedFetch, apiBase);
      if (foundId) {
        const entry: DriveAssetManifestEntry = {
          fileId: foundId,
          mimeType: parsed.mimeType,
          bytes: Math.floor((parsed.base64.length * 3) / 4),
          name: fileName,
        };
        localMap.entries[hash] = entry;
        manifest[hash] = entry;
        urlToRef.set(dataUrl, ref);
        reusedCount += 1;
        savedBytes += Math.max(0, dataUrl.length - ref.length);
        continue;
      }

      if (!folderId) {
        folderId = await ensureAssetFolderId(authorizedFetch, apiBase, localMap);
      }
      const rawBytes = base64ToUint8Array(parsed.base64);
      const uploadedId = await uploadSingleAsset(
        fileName,
        parsed.mimeType,
        rawBytes,
        folderId,
        authorizedFetch,
        uploadBase
      );
      const entry: DriveAssetManifestEntry = {
        fileId: uploadedId,
        mimeType: parsed.mimeType,
        bytes: rawBytes.byteLength,
        name: fileName,
      };
      localMap.entries[hash] = entry;
      manifest[hash] = entry;
      urlToRef.set(dataUrl, ref);
      uploadedCount += 1;
      savedBytes += Math.max(0, dataUrl.length - ref.length);
    } catch (err) {
      failedCount += 1;
      console.warn(
        `[DriveAssets] Keeping image inline in JSON because Drive upload failed for ${fileName}:`,
        err
      );
      // Leave original data:image/... intact in cloned payload
    }
  }

  writeLocalAssetMap(localMap);

  // Second pass: replace successfully uploaded image strings in the cloned payload only
  const replace = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) {
        const val = node[i];
        if (typeof val === 'string') {
          const ref = urlToRef.get(val);
          if (ref) node[i] = ref;
        } else if (val && typeof val === 'object') {
          replace(val);
        }
      }
      return;
    }
    const obj = node as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      const val = obj[key];
      if (typeof val === 'string') {
        const ref = urlToRef.get(val);
        if (ref) obj[key] = ref;
      } else if (val && typeof val === 'object') {
        replace(val);
      }
    }
  };
  if (urlToRef.size > 0) {
    replace(cloned);
  }

  return {
    state: cloned,
    manifest,
    uploadedCount,
    reusedCount,
    failedCount,
    savedBytes,
  };
}

export interface HydrateImagesResult {
  restoredCount: number;
  failedCount: number;
}

/**
 * Walks raw parsed Drive backup JSON BEFORE `parseImportedState()` runs and resolves
 * any `drive-asset://<hash>` references back into real `data:image/...` strings
 * using local IndexedDB cache first, then Google Drive download.
 *
 * Returning full data URLs ensures local storage, IndexedDB, JSON export/import,
 * Reader Mode, and every `<img>` tag continue working identically with zero schema change.
 */
export async function hydrateImagesFromDrive(
  rawJson: unknown,
  manifest: DriveAssetManifest | undefined,
  authorizedFetch: DriveAuthorizedFetch,
  apiBase: string
): Promise<HydrateImagesResult> {
  const refs = new Set<string>();
  const collect = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) {
        if (typeof item === 'string' && item.startsWith(DRIVE_ASSET_PREFIX)) {
          refs.add(item);
        } else if (item && typeof item === 'object') {
          collect(item);
        }
      }
      return;
    }
    const obj = node as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      const val = obj[key];
      if (typeof val === 'string' && val.startsWith(DRIVE_ASSET_PREFIX)) {
        refs.add(val);
      } else if (val && typeof val === 'object') {
        collect(val);
      }
    }
  };
  collect(rawJson);

  if (refs.size === 0) {
    return {restoredCount: 0, failedCount: 0};
  }

  const localMap = readLocalAssetMap();
  const resolved = new Map<string, string>();
  let restoredCount = 0;
  let failedCount = 0;

  for (const ref of refs) {
    const hash = ref.slice(DRIVE_ASSET_PREFIX.length);
    if (!hash) continue;

    // 1. Check local IndexedDB cache first (zero network!)
    const cached = await idbGetAsset(hash);
    if (cached && cached.startsWith('data:image/')) {
      resolved.set(ref, cached);
      restoredCount += 1;
      continue;
    }

    // 2. Download from Google Drive using manifest entry or local map
    const entry = manifest?.[hash] ?? localMap.entries[hash];
    let fileId: string | undefined = entry?.fileId;

    try {
      if (!fileId && entry?.name) {
        fileId = (await findAssetFileByName(entry.name, authorizedFetch, apiBase)) ?? undefined;
      }
      if (!fileId) {
        throw new Error(`Missing Drive fileId for asset ${hash}`);
      }
      const res = await authorizedFetch(`${apiBase}/files/${encodeURIComponent(fileId)}?alt=media`);
      const blob = await res.blob();
      const dataUrl = await blobToDataUrl(blob);
      await idbPutAsset(hash, dataUrl);
      if (entry) {
        localMap.entries[hash] = entry;
      }
      resolved.set(ref, dataUrl);
      restoredCount += 1;
    } catch (err) {
      failedCount += 1;
      console.error(`[DriveAssets] Failed to hydrate asset ${hash}:`, err);
      // Leave ref unset — clear unresolved ref below so broken img URL doesn't hang? No, keep as empty?
      // Better: leave untouched ONLY if not found; log clearly so user sees asset failure in sync drawer.
    }
  }

  writeLocalAssetMap(localMap);

  if (resolved.size > 0) {
    const replace = (node: unknown) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i += 1) {
          const val = node[i];
          if (typeof val === 'string') {
            const dataUrl = resolved.get(val);
            if (dataUrl) node[i] = dataUrl;
          } else if (val && typeof val === 'object') {
            replace(val);
          }
        }
        return;
      }
      const obj = node as Record<string, unknown>;
      for (const key of Object.keys(obj)) {
        const val = obj[key];
        if (typeof val === 'string') {
          const dataUrl = resolved.get(val);
          if (dataUrl) obj[key] = dataUrl;
        } else if (val && typeof val === 'object') {
          replace(val);
        }
      }
    };
    replace(rawJson);
  }

  return {restoredCount, failedCount};
}
