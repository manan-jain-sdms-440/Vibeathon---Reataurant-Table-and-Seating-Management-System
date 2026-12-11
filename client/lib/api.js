import { clearSession, getAccessToken, getRefreshToken, setTokens } from './auth';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8090';

function makeError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function send(path, method, body, accessToken) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw makeError('Cannot reach the TableGuard server. Check that the API is running and try again.', 0);
  }
}

// One in-flight refresh shared by all concurrent 401s.
let refreshPromise = null;

function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refreshToken = getRefreshToken();
      if (!refreshToken) throw makeError('Session expired, please sign in again', 401);
      const res = await send('/api/auth/refresh', 'POST', { refreshToken });
      if (!res.ok) throw makeError('Session expired, please sign in again', 401);
      const data = await res.json();
      setTokens(data.accessToken, data.refreshToken, data.sessionExpiresAt);
      return data.accessToken;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function parse(res) {
  if (res.status === 204) return null;
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = makeError((data && data.error) || `Request failed with status ${res.status}`, res.status);
    if (data && data.fields && typeof data.fields === 'object') err.fields = data.fields;
    throw err;
  }
  return data;
}

/**
 * Fetch wrapper for the TableGuard API.
 * Sends `Authorization: Bearer <tg_access>` (unless auth: false). On a 401 from a
 * non-/api/auth/ endpoint it refreshes the session once and retries the request once.
 * Throws an Error whose message is the server's `error` and whose `.status` is the HTTP status.
 */
export async function api(path, { method = 'GET', body, auth = true } = {}) {
  let res = await send(path, method, body, auth ? getAccessToken() : null);

  if (res.status === 401 && auth && !path.startsWith('/api/auth/')) {
    let newToken;
    try {
      newToken = await refreshSession();
    } catch (err) {
      clearSession();
      if (typeof window !== 'undefined') window.location.href = '/home';
      throw makeError(err.message || 'Session expired, please sign in again', 401);
    }
    res = await send(path, method, body, newToken);
  }

  return parse(res);
}

/** Revokes the refresh token (errors ignored), clears storage and goes to /home. */
export async function logout() {
  const refreshToken = getRefreshToken();
  if (refreshToken) {
    try {
      await send('/api/auth/logout', 'POST', { refreshToken });
    } catch {
      // ignore
    }
  }
  clearSession();
  window.location.href = '/home';
}
