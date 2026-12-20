import type {CodexState} from '../types.ts';
import {parseImportedState} from './sanitize.ts';

const DRIVE_FILENAME = 'lorecodex_data.json';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

interface TokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  callback: (resp: TokenResponse) => void;
  requestAccessToken: (opts?: {prompt?: string}) => void;
}

interface GoogleIdentityGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (resp: TokenResponse) => void;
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

// Held strictly in memory — never persisted to localStorage or sessionStorage.
let accessToken: string | null = null;
let cachedFileId: string | null = null;
let tokenClient: TokenClient | null = null;
let gisLoadPromise: Promise<void> | null = null;

const DEFAULT_GOOGLE_CLIENT_ID =
  '691677483653-t1kf084r0eefjr4l894l11422p5rfvvl.apps.googleusercontent.com';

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
  return accessToken !== null;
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
    });
  }
  return tokenClient;
}

export async function connectGoogleDrive(): Promise<void> {
  const client = await ensureTokenClient();
  await new Promise<void>((resolve, reject) => {
    client.callback = (resp: TokenResponse) => {
      if (resp.error || !resp.access_token) {
        reject(new Error(resp.error_description || resp.error || 'Google sign-in was cancelled.'));
        return;
      }
      accessToken = resp.access_token;
      resolve();
    };
    client.requestAccessToken({prompt: 'consent'});
  });
}

export function disconnectGoogleDrive(): void {
  const tokenToRevoke = accessToken;
  accessToken = null;
  cachedFileId = null;
  if (tokenToRevoke && window.google?.accounts?.oauth2) {
    try {
      window.google.accounts.oauth2.revoke(tokenToRevoke);
    } catch {
      // Best-effort revoke
    }
  }
}

async function authorizedFetch(url: string, init: RequestInit = {}): Promise<Response> {
  if (!accessToken) {
    throw new Error('Not signed in to Google Drive.');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, {...init, headers});
  if (res.status === 401) {
    accessToken = null;
    cachedFileId = null;
    throw new Error('Your Google session expired. Please sign in again.');
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Google Drive request failed (${res.status})${detail ? `: ${detail.slice(0, 120)}` : ''}`);
  }
  return res;
}

export async function findDriveFileId(): Promise<string | null> {
  const params = new URLSearchParams({
    q: `name='${DRIVE_FILENAME}' and trashed=false`,
    fields: 'files(id, name, modifiedTime)',
    spaces: 'drive',
    pageSize: '1',
  });
  const res = await authorizedFetch(`${DRIVE_API_BASE}/files?${params.toString()}`);
  const data = (await res.json()) as {files?: Array<{id?: string}>};
  const firstId = data.files?.[0]?.id;
  cachedFileId = typeof firstId === 'string' ? firstId : null;
  return cachedFileId;
}

export async function pullStateFromDrive(): Promise<CodexState | null> {
  const fileId = await findDriveFileId();
  if (!fileId) return null;

  const res = await authorizedFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`
  );
  const text = await res.text();
  return parseImportedState(text);
}

export async function pushStateToDrive(state: CodexState): Promise<string> {
  const fileId = cachedFileId ?? (await findDriveFileId());
  const metadata = {
    name: DRIVE_FILENAME,
    mimeType: 'application/json',
  };
  const fileContent = JSON.stringify(state, null, 2);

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

  const res = await authorizedFetch(url, {
    method,
    headers: {
      'Content-Type': `multipart/related; boundary="${boundary}"`,
    },
    body,
  });

  const data = (await res.json()) as {id?: string};
  if (typeof data.id === 'string') {
    cachedFileId = data.id;
  }
  return cachedFileId ?? '';
}
