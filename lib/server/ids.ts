import { randomBytes, randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@/lib/shared/poker';

export function generatePlayerId(): string {
  return randomUUID();
}

export function generateRoomCode(): string {
  const bytes = randomBytes(ROOM_CODE_LENGTH);
  let out = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    out += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return out;
}

let cachedSecret: string | null = null;

declare global {
  var __pokerSecret: string | undefined;
}

export function getSecret(): string {
  if (globalThis.__pokerSecret) return globalThis.__pokerSecret;
  if (cachedSecret) {
    globalThis.__pokerSecret = cachedSecret;
    return cachedSecret;
  }
  const env = process.env.ROOM_SECRET;
  if (env && env.length >= 16) {
    cachedSecret = env;
    globalThis.__pokerSecret = env;
    return env;
  }
  cachedSecret = randomBytes(32).toString('hex');
  globalThis.__pokerSecret = cachedSecret;
  if (process.env.NODE_ENV === 'production' && !env) {
    console.warn(
      '[poker-tokens] ROOM_SECRET not set in production; using a random secret (cookies will not survive restart).',
    );
  }
  return cachedSecret;
}

export function sign(value: string): string {
  const sig = createHmac('sha256', getSecret()).update(value).digest('base64url');
  return `${value}.${sig}`;
}

export function verify(signed: string | undefined | null): string | null {
  if (!signed) return null;
  const idx = signed.lastIndexOf('.');
  if (idx < 0) return null;
  const value = signed.slice(0, idx);
  const sig = signed.slice(idx + 1);
  const expected = createHmac('sha256', getSecret()).update(value).digest('base64url');
  try {
    const a = Buffer.from(sig, 'base64url');
    const b = Buffer.from(expected, 'base64url');
    if (a.length !== b.length) return null;
    return timingSafeEqual(a, b) ? value : null;
  } catch {
    return null;
  }
}
