'use client';

import type { ClientEvent } from '@/lib/shared/types';

export async function sendEvent(
  code: string,
  event: ClientEvent,
): Promise<{ ok: true; version: number } | { ok: false; error: string; message?: string }> {
  const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(event),
  });
  const data = (await res.json().catch(() => ({}))) as {
    version?: number;
    error?: string;
    message?: string;
  };
  if (!res.ok) {
    return { ok: false, error: data.error ?? 'http_error', message: data.message };
  }
  return { ok: true, version: data.version ?? 0 };
}

export async function createRoom(input: {
  name: string;
  smallBlind: number;
  bigBlind: number;
  startingChips: number;
}): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({}))) as {
    code?: string;
    error?: string;
  };
  if (!res.ok || !data.code) {
    return { ok: false, error: data.error ?? 'http_error' };
  }
  return { ok: true, code: data.code };
}

export async function joinRoom(
  code: string,
  name: string,
): Promise<{ ok: true; pendingJoin: boolean } | { ok: false; error: string; message?: string }> {
  console.log(name)
  const res = await fetch(`/api/rooms/${encodeURIComponent(code)}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ name }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    pendingJoin?: boolean;
    error?: string;
    message?: string;
  };
  if (!res.ok) {
    return { ok: false, error: data.error ?? 'http_error', message: data.message };
  }
  return { ok: true, pendingJoin: data.pendingJoin ?? false };
}

export async function leaveRoom(code: string): Promise<void> {
  await fetch(`/api/rooms/${encodeURIComponent(code)}/leave`, {
    method: 'POST',
    credentials: 'include',
  });
}
