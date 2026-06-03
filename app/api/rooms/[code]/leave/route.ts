import { NextResponse } from 'next/server';
import { removePlayer, withLock } from '@/lib/server/rooms';
import { clearPlayerCookie, readPlayerCookie } from '@/lib/server/cookie';
import { broadcast } from '@/lib/server/sse';

export async function POST(
  _req: Request,
  ctx: { params: Promise<{ code: string }> },
) {
  const { code } = await ctx.params;
  const cookie = await readPlayerCookie();
  if (!cookie || cookie.roomCode !== code) {
    await clearPlayerCookie();
    return NextResponse.json({ ok: true });
  }
  await withLock(code, () => {
    removePlayer(code, cookie.playerId);
  });
  const { getRoom } = await import('@/lib/server/rooms');
  const fresh = getRoom(code);
  if (fresh) broadcast(code, fresh);
  await clearPlayerCookie();
  return NextResponse.json({ ok: true });
}
