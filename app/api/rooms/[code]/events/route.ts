import { NextResponse } from 'next/server';
import { ClientEventSchema } from '@/lib/shared/schemas';
import { readPlayerCookie } from '@/lib/server/cookie';
import { DispatchError, dispatch } from '@/lib/server/dispatch';
import { RoomError, getRoom, withLock } from '@/lib/server/rooms';
import { broadcast } from '@/lib/server/sse';

export async function POST(
  req: Request,
  ctx: { params: Promise<{ code: string }> },
) {
  const { code } = await ctx.params;
  const room = getRoom(code);
  if (!room) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const cookie = await readPlayerCookie();
  if (!cookie || cookie.roomCode !== code) {
    return NextResponse.json({ error: 'not_authorized' }, { status: 401 });
  }
  const playerId = cookie.playerId;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }
  const parsed = ClientEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'invalid_event', issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    await withLock(code, () => {
      const r = getRoom(code);
      if (!r) throw new RoomError('not_found', 'Room not found');
      dispatch(r, playerId, parsed.data);
    });
  } catch (e) {
    if (e instanceof DispatchError) {
      return NextResponse.json({ error: e.code, message: e.message }, { status: 400 });
    }
    if (e instanceof RoomError) {
      const status = e.code === 'not_found' ? 404 : 400;
      return NextResponse.json({ error: e.code, message: e.message }, { status });
    }
    return NextResponse.json(
      { error: 'internal', message: String(e) },
      { status: 500 },
    );
  }

  const fresh = getRoom(code);
  if (fresh) broadcast(code, fresh);
  return NextResponse.json({ ok: true, version: fresh?.version ?? 0 });
}
