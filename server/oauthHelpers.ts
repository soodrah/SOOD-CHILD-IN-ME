import crypto from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;

interface PendingStateEntry {
  nonceHash: string;
  expiresAt: number;
}

export interface YouTubeSessionTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  sessionExpiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __ytOauthPendingStates?: Map<string, PendingStateEntry>;
  __ytOauthSessions?: Map<string, YouTubeSessionTokens>;
};

const pendingStates = (globalStore.__ytOauthPendingStates ??= new Map());
const sessions = (globalStore.__ytOauthSessions ??= new Map());

export const STATE_COOKIE_NAME = 'yt_oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'yt_oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  try {
    return originHeader === getExpectedOrigin();
  } catch {
    return false;
  }
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): boolean {
  if (!incomingState || !cookieNonce) return false;
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return false;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

export function saveSessionTokens(
  sessionId: string,
  accessToken: string,
  expiresInSec = 3600,
  refreshToken?: string,
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.sessionExpiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  const existing = sessions.get(sessionId);
  sessions.set(sessionId, {
    accessToken,
    refreshToken: refreshToken ?? existing?.refreshToken,
    expiresAt: now + Math.max(60, expiresInSec - 60) * 1000,
    sessionExpiresAt: now + SESSION_TTL_MS,
  });
}

export async function getValidYouTubeAccessToken(
  sessionId: string | undefined,
): Promise<string | null> {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  const now = Date.now();
  if (entry.sessionExpiresAt <= now) {
    sessions.delete(sessionId);
    return null;
  }
  if (entry.expiresAt > now) {
    return entry.accessToken;
  }
  if (!entry.refreshToken) {
    sessions.delete(sessionId);
    return null;
  }
  const clientId = process.env['YOUTUBE_CLIENT_ID'] || '';
  const clientSecret = process.env['YOUTUBE_CLIENT_SECRET'] || '';
  if (!clientId || !clientSecret) {
    return null;
  }
  try {
    const resp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: entry.refreshToken,
      }),
    });
    if (!resp.ok) {
      sessions.delete(sessionId);
      return null;
    }
    const data = (await resp.json()) as {
      access_token?: string;
      expires_in?: number;
      refresh_token?: string;
    };
    if (!data.access_token) {
      sessions.delete(sessionId);
      return null;
    }
    saveSessionTokens(
      sessionId,
      data.access_token,
      data.expires_in ?? 3600,
      data.refresh_token,
    );
    return data.access_token;
  } catch {
    return null;
  }
}

export function hasSession(sessionId: string | undefined): boolean {
  if (!sessionId) return false;
  const entry = sessions.get(sessionId);
  if (!entry) return false;
  if (entry.sessionExpiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return false;
  }
  return true;
}

export function deleteSessionToken(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'YouTube connected. This window will close automatically.'
    : 'Connection cancelled or failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>YouTube Connection</title></head>
  <body style="font-family: sans-serif; background:#FAF8F4; color:#1F2421; padding:32px; text-align:center;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
