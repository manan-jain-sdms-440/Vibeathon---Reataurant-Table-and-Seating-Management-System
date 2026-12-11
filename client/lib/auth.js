import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';

export const ACCESS_KEY = 'tg_access';
export const REFRESH_KEY = 'tg_refresh';
export const RESTAURANT_KEY = 'tg_restaurant';
export const SESSION_EXPIRES_KEY = 'tg_session_expires';

const hasWindow = () => typeof window !== 'undefined';

export function getAccessToken() {
  return hasWindow() ? window.localStorage.getItem(ACCESS_KEY) : null;
}

export function getRefreshToken() {
  return hasWindow() ? window.localStorage.getItem(REFRESH_KEY) : null;
}

export function getRestaurant() {
  if (!hasWindow()) return null;
  try {
    return JSON.parse(window.localStorage.getItem(RESTAURANT_KEY) || 'null');
  } catch {
    return null;
  }
}

export function getSessionExpiresAt() {
  if (!hasWindow()) return null;
  const v = window.localStorage.getItem(SESSION_EXPIRES_KEY);
  return v && !Number.isNaN(new Date(v).getTime()) ? v : null;
}

export function isSessionExpired() {
  const exp = getSessionExpiresAt();
  return Boolean(exp) && new Date(exp).getTime() <= Date.now();
}

/** Saves the login/register response: { accessToken, refreshToken, restaurant, sessionExpiresAt? }. */
export function setSession({ accessToken, refreshToken, restaurant, sessionExpiresAt }) {
  window.localStorage.setItem(ACCESS_KEY, accessToken);
  window.localStorage.setItem(REFRESH_KEY, refreshToken);
  if (restaurant) window.localStorage.setItem(RESTAURANT_KEY, JSON.stringify(restaurant));
  if (sessionExpiresAt) window.localStorage.setItem(SESSION_EXPIRES_KEY, sessionExpiresAt);
}

/** Stores a rotated token pair from POST /api/auth/refresh. */
export function setTokens(accessToken, refreshToken, sessionExpiresAt) {
  window.localStorage.setItem(ACCESS_KEY, accessToken);
  window.localStorage.setItem(REFRESH_KEY, refreshToken);
  if (sessionExpiresAt) window.localStorage.setItem(SESSION_EXPIRES_KEY, sessionExpiresAt);
}

export function saveRestaurant(restaurant) {
  window.localStorage.setItem(RESTAURANT_KEY, JSON.stringify(restaurant));
}

export function clearSession() {
  if (!hasWindow()) return;
  window.localStorage.removeItem(ACCESS_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
  window.localStorage.removeItem(RESTAURANT_KEY);
  window.localStorage.removeItem(SESSION_EXPIRES_KEY);
}

/**
 * Redirects to /home when there is no session. Returns the stored restaurant
 * and refreshes it from GET /api/auth/me.
 */
export function useAuthGuard() {
  const router = useRouter();
  const [restaurant, setRestaurant] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if ((!getAccessToken() && !getRefreshToken()) || isSessionExpired()) {
      clearSession();
      router.replace('/home');
      return;
    }
    setRestaurant(getRestaurant());
    setReady(true);

    let cancelled = false;
    // /api/auth/me is not auto-refreshed by lib/api.js; a 401 here is ignored because
    // the page's own data requests refresh the session (or send the user to /home).
    api('/api/auth/me')
      .then((data) => {
        if (cancelled || !data || !data.restaurant) return;
        saveRestaurant(data.restaurant);
        setRestaurant(data.restaurant);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [router]);

  return { restaurant, ready };
}
