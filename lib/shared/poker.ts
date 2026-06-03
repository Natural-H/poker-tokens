export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;

export const DEFAULT_SMALL_BLIND = 5;
export const DEFAULT_BIG_BLIND = 10;
export const DEFAULT_STARTING_CHIPS = 1000;

export const COOKIE_NAME = 'poker_pid';
export const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export const SSE_HEARTBEAT_MS = 15_000;
export const PRESENCE_TIMEOUT_MS = 30_000;

export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type SameSiteValue = 'lax' | 'strict' | 'none';

export function resolveCookieSameSite(): SameSiteValue {
  const fromEnv = process.env.COOKIE_SAMESITE?.toLowerCase();
  if (fromEnv === 'lax' || fromEnv === 'strict' || fromEnv === 'none') return fromEnv;
  return 'lax';
}

export function resolveCookieSecure(): boolean {
  if (process.env.COOKIE_SECURE) {
    return process.env.COOKIE_SECURE === '1' || process.env.COOKIE_SECURE === 'true';
  }
  if (resolveCookieSameSite() === 'none') return true;
  return false;
}
