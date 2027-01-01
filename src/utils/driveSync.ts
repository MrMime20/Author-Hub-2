import type {CodexState} from '../types.ts';
import {parseImportedState} from './sanitize.ts';
import {buildPersistPayload} from './storage.ts';

const DRIVE_FILENAME = 'lorecodex_data.json';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const DRIVE_SESSION_PREF_KEY = 'lorecodex_drive_session_pref';

interface DriveSessionPref {
  connected: boolean;
  lastSyncedAt?: string;
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  callback: (resp: TokenResponse) => void;
  error_callback?: (err: {type?: string; message?: string}) => void;
  requestAccessToken: (opts?: {prompt?: string}) => void;
}

interface GoogleIdentityGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (resp: TokenResponse) => void;
        error_callback?: (err: {type?: string; message?: string}) => void;
      }) => TokenClient;
      revoke: (token: string, done?: () => void) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentityGlobal;
  }
}

// Held strictly in memory — raw OAuth access tokens are NEVER stored in localStorage/sessionStorage.
let accessToken: string | null = null;
let tokenExpiresAt = 0;
let cachedFileId: string | null = null;
let tokenClient: TokenClient | null = null;
let gisLoadPromise: Promise<void> | null = null;
let pendingTokenPromise: Promise<void> | null = null;

const DEFAULT_GOOGLE_CLIENT_ID =
  '691677483653-t1kf084r0eefjr4l894l11422p5rfvvl.apps.googleusercontent.com';

function readSessionPref(): DriveSessionPref {
  try {
    const raw = localStorage.getItem(DRIVE_SESSION_PREF_KEY);
    if (!raw) return {connected: false};
    const parsed = JSON.parse(raw) as Partial<DriveSessionPref>;
    return {
      connected: Boolean(parsed.connected),
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : undefined,
    };
  } catch {
    return {connected: false};
  }
}

function writeSessionPref(pref: DriveSessionPref): void {
  try {
    if (!pref.connected) {
      localStorage.removeItem(DRIVE_SESSION_PREF_KEY);
    } else {
      localStorage.setItem(DRIVE_SESSION_PREF_KEY, JSON.stringify(pref));
    }
  } catch {
    // ignore storage restrictions
  }
}

export function isDriveSessionRemembered(): boolean {
  return readSessionPref().connected;
}

export function getLastDriveSyncTime(): string | undefined {
  return readSessionPref().lastSyncedAt;
}

export function recordDriveSyncTime(isoTime = new Date().toISOString()): void {
  const current = readSessionPref();
  writeSessionPref({...current, connected: true, lastSyncedAt: isoTime});
}

export function getGoogleClientId(): string {
  const raw = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';
  const trimmed = raw.trim();
  if (trimmed && !trimmed.includes('YOUR_GOOGLE_CLIENT_ID') && !trimmed.startsWith('GOCSPX-')) {
    return trimmed;
  }
  return DEFAULT_GOOGLE_CLIENT_ID;
}

export function isDriveConfigured(): boolean {
  return getGoogleClientId().length > 0;
}

export function isDriveConnected(): boolean {
  return accessToken !== null && Date.now() < tokenExpiresAt;
}

function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), {once: true});
      existing.addEventListener('error', () => reject(new Error('Could not load Google sign-in script.')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Could not load Google sign-in script.'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

async function ensureTokenClient(): Promise<TokenClient> {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error('Google Drive sync is not configured in this environment.');
  }
  await loadGisScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google sign-in library failed to initialize.');
  }
  if (!tokenClient) {
    tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: () => {},
      error_callback: () => {},
    });
  }
  return tokenClient;
}

function requestToken(prompt: '' | 'none' | 'consent' | 'select_account', timeoutMs?: number): Promise<void> {
  if (pendingTokenPromise) return pendingTokenPromise;

  pendingTokenPromise = (async () => {
    const client = await ensureTokenClient();
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      let timer: number | null = null;

      const finish = (err?: Error) => {
        if (settled) return;
        settled = true;
        if (timer !== null) window.clearTimeout(timer);
        if (err) reject(err);
        else resolve();
      };

      if (timeoutMs) {
        timer = window.setTimeout(() => {
          finish(new Error('Silent Google session restore timed out.'));
        }, timeoutMs);
      }

      client.callback = (resp: TokenResponse) => {
        if (resp.error || !resp.access_token) {
          finish(new Error(resp.error_description || resp.error || 'Google sign-in was cancelled.'));
          return;
        }
        accessToken = resp.access_token;
        const expiresInSec = Number(resp.expires_in) || 3500;
        tokenExpiresAt = Date.now() + expiresInSec * 1000;
        finish();
      };

      client.error_callback = (err) => {
        finish(new Error(err?.message || err?.type || 'Google sign-in popup was closed.'));
      };

      client.requestAccessToken({prompt});
    });
  })().finally(() => {
    pendingTokenPromise = null;
  });

  return pendingTokenPromise;
}

/**
 * Interactive sign-in (or one-tap resume without re-asking for consent when previously granted).
 */
export async function connectGoogleDrive(options?: {forceAccountPicker?: boolean}): Promise<void> {
  const prompt = options?.forceAccountPicker ? 'select_account' : '';
  await requestToken(prompt);
  const current = readSessionPref();
  writeSessionPref({...current, connected: true});
}

/**
 * Silently restores an in-memory Google Drive access token on page reload using the browser's
 * existing Google session cookie. Never stores the raw access token in web storage.
 */
export async function trySilentDriveReconnect(): Promise<boolean> {
  if (!isDriveConfigured() || !isDriveSessionRemembered()) {
    return false;
  }
  if (isDriveConnected()) {
    return true;
  }
  try {
    await requestToken('none', 6500);
    return accessToken !== null;
  } catch {
    // Keep the remembered connection flag intact so the user sees a one-click Resume button
    // instead of appearing completely signed out after a reload.
    return false;
  }
}

export function disconnectGoogleDrive(): void {
  const tokenToRevoke = accessToken;
  accessToken = null;
  tokenExpiresAt = 0;
  cachedFileId = null;
  writeSessionPref({connected: false});
  if (tokenToRevoke && window.google?.accounts?.oauth2) {
    try {
      window.google.accounts.oauth2.revoke(tokenToRevoke);
    } catch {
      // Best-effort revoke
    }
  }
}

async function authorizedFetch(
  url: string,
  init: RequestInit = {},
  allowSilentRefresh = true
): Promise<Response> {
  // Proactively refresh shortly before token expiry so long writing sessions never drop out.
  if (allowSilentRefresh && (!accessToken || Date.now() >= tokenExpiresAt - 60_000)) {
    const refreshed = await trySilentDriveReconnect();
    if (!refreshed && !accessToken) {
      throw new Error('Your Google session expired. Click Resume Drive to continue syncing.');
    }
  }

  if (!accessToken) {
    throw new Error('Not signed in to Google Drive.');
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, {...init, headers});

  if (res.status === 401) {
    accessToken = null;
    tokenExpiresAt = 0;
    if (allowSilentRefresh) {
      const refreshed = await trySilentDriveReconnect();
      if (refreshed) {
        return authorizedFetch(url, init, false);
      }
    }
    cachedFileId = null;
    throw new Error('Your Google session expired. Click Resume Drive to continue syncing.');
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const err = new Error(
      `Google Drive request failed (${res.status})${detail ? `: ${detail.slice(0, 160)}` : ''}`
    ) as Error & {status?: number};
    err.status = res.status;
    console.error('[DriveSync] HTTP error:', res.status, url, detail.slice(0, 300));
    throw err;
  }
  return res;
}

export interface DriveFileInfo {
  id: string;
  modifiedTime?: string;
}

export async function findDriveFileInfo(): Promise<DriveFileInfo | null> {
  const params = new URLSearchParams({
    q: `name='${DRIVE_FILENAME}' and trashed=false`,
    fields: 'files(id, name, modifiedTime)',
    spaces: 'drive',
    pageSize: '5',
    orderBy: 'modifiedTime desc',
  });
  const res = await authorizedFetch(`${DRIVE_API_BASE}/files?${params.toString()}`);
  const data = (await res.json()) as {files?: Array<{id?: string; modifiedTime?: string}>};
  const first = data.files?.[0];
  if (first && typeof first.id === 'string') {
    cachedFileId = first.id;
    return {
      id: first.id,
      modifiedTime: typeof first.modifiedTime === 'string' ? first.modifiedTime : undefined,
    };
  }
  cachedFileId = null;
  return null;
}

export async function findDriveFileId(): Promise<string | null> {
  return (await findDriveFileInfo())?.id ?? null;
}

export interface DriveBackupPayload {
  state: CodexState;
  worldDictionaries?: unknown[];
  modifiedTime?: string;
}

function countCalendars(state: CodexState): number {
  let total = 0;
  for (const p of state.projects) {
    total += p.calendars?.length ?? 0;
  }
  return total;
}

export async function pullBackupFromDrive(): Promise<DriveBackupPayload | null> {
  const info = await findDriveFileInfo();
  if (!info) {
    console.info('[DriveSync] No existing backup file found in Drive.');
    return null;
  }

  const res = await authorizedFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(info.id)}?alt=media`
  );
  const text = await res.text();
  if (!text.trim()) {
    console.error('[DriveSync] Drive backup file was empty:', info.id);
    throw new Error('The Google Drive backup file is empty or unreadable.');
  }
  const state = parseImportedState(text);
  if (!state) {
    console.error('[DriveSync] Failed to parse Drive backup JSON (bytes:', text.length, ')');
    throw new Error(
      'Could not parse your Google Drive backup file. Local data was kept safe so nothing is overwritten.'
    );
  }
  let worldDictionaries: unknown[] | undefined;
  try {
    const raw = JSON.parse(text) as {worldDictionaries?: unknown};
    if (Array.isArray(raw?.worldDictionaries)) {
      worldDictionaries = raw.worldDictionaries;
    }
  } catch (err) {
    console.warn('[DriveSync] Could not parse optional worldDictionaries:', err);
  }
  console.info(
    `[DriveSync] Pulled backup: ${state.projects.length} project(s), ${countCalendars(state)} calendar(s), ${text.length.toLocaleString()} bytes.`
  );
  return {state, worldDictionaries, modifiedTime: info.modifiedTime};
}

export async function pullStateFromDrive(): Promise<CodexState | null> {
  return (await pullBackupFromDrive())?.state ?? null;
}

export async function pushStateToDrive(
  state: CodexState,
  worldDictionaries?: unknown[],
  retriedAfter404 = false
): Promise<string> {
  const baseState = buildPersistPayload(state);
  const fileId = cachedFileId ?? (await findDriveFileId());
  const metadata = {
    name: DRIVE_FILENAME,
    mimeType: 'application/json',
  };
  const payload =
    worldDictionaries && worldDictionaries.length > 0
      ? {...baseState, worldDictionaries}
      : baseState;
  let fileContent: string;
  try {
    fileContent = JSON.stringify(payload);
  } catch (err) {
    console.error('[DriveSync] Failed to serialize library for Google Drive:', err);
    throw new Error('Could not prepare your library for Google Drive upload (serialization error).');
  }

  const boundary = `lorecodex-${Date.now()}`;
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    fileContent,
    `--${boundary}--`,
  ].join('\r\n');

  const url = fileId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(fileId)}?uploadType=multipart`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart`;
  const method = fileId ? 'PATCH' : 'POST';

  const calendarCount = countCalendars(baseState);
  let res: Response;
  try {
    res = await authorizedFetch(url, {
      method,
      headers: {
        'Content-Type': `multipart/related; boundary="${boundary}"`,
      },
      body,
    });
  } catch (err) {
    const status = (err as {status?: number})?.status;
    if (status === 404 && fileId && !retriedAfter404) {
      console.warn('[DriveSync] Cached Drive file ID returned 404; re-searching and retrying upload.', fileId);
      cachedFileId = null;
      return pushStateToDrive(state, worldDictionaries, true);
    }
    console.error(
      `[DriveSync] Upload failed (${method}, ${baseState.projects.length} projects, ${calendarCount} calendars, ${fileContent.length.toLocaleString()} bytes):`,
      err
    );
    throw err;
  }

  const data = (await res.json()) as {id?: string};
  if (typeof data.id === 'string') {
    cachedFileId = data.id;
  }
  recordDriveSyncTime();
  console.info(
    `[DriveSync] Uploaded backup (${method}): ${baseState.projects.length} project(s), ${calendarCount} calendar(s), ${fileContent.length.toLocaleString()} bytes.`
  );
  return cachedFileId ?? '';
}
