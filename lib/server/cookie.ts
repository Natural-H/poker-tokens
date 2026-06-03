import { cookies } from 'next/headers';
import {
  COOKIE_MAX_AGE_SECONDS,
  COOKIE_NAME,
  resolveCookieSameSite,
  resolveCookieSecure,
} from '@/lib/shared/poker';
import { sign, verify } from './ids';

export interface PlayerCookie {
  playerId: string;
  roomCode: string;
}

export function encodePlayerCookie(p: PlayerCookie): string {
  const payload = Buffer.from(JSON.stringify(p)).toString('base64url');
  return sign(payload);
}

export function decodePlayerCookie(raw: string | undefined | null): PlayerCookie | null {
  if (!raw) return null;
  const payload = verify(raw);
  if (!payload) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof parsed.playerId === 'string' && typeof parsed.roomCode === 'string') {
      return { playerId: parsed.playerId, roomCode: parsed.roomCode };
    }
  } catch {
    return null;
  }
  return null;
}

export async function readPlayerCookie(): Promise<PlayerCookie | null> {
  const c = await cookies();
  const raw = c.get(COOKIE_NAME)?.value;
  return decodePlayerCookie(raw);
}

export async function writePlayerCookie(p: PlayerCookie): Promise<void> {
  const c = await cookies();
  c.set(COOKIE_NAME, encodePlayerCookie(p), {
    httpOnly: true,
    sameSite: resolveCookieSameSite(),
    secure: resolveCookieSecure(),
    path: '/',
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}

export async function clearPlayerCookie(): Promise<void> {
  const c = await cookies();
  c.delete(COOKIE_NAME);
}
