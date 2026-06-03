import { NextResponse } from 'next/server';
import { JoinRoomSchema } from '@/lib/shared/schemas';
import {
  RoomError,
  addPlayer,
  getRoom,
  withLock,
} from '@/lib/server/rooms';
import { generatePlayerId } from '@/lib/server/ids';
import { readPlayerCookie, writePlayerCookie } from '@/lib/server/cookie';
import { broadcast } from '@/lib/server/sse';

export async function POST(
  req: Request,
  ctx: { params: Promise<{ code: string }> },
) {
  const { code } = await ctx.params;
  const room = getRoom(code);
  if (!room) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }
  const parsed = JoinRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
  }

  const cookie = await readPlayerCookie();
  let playerId: string;
  if (cookie && cookie.roomCode === code) {
    playerId = cookie.playerId;
  } else {
    playerId = generatePlayerId();
  }

  try {
    const result = await withLock(code, () =>
      addPlayer({ code, name: parsed.data.name, playerId, startingChips: room.config.startingChips }),
    );
    await writePlayerCookie({ playerId, roomCode: code });
    const fresh = getRoom(code);
    if (fresh) broadcast(code, fresh);
    return NextResponse.json({
      playerId,
      seat: result.player.seat,
      pendingJoin: result.pendingJoin,
    });
  } catch (e) {
    if (e instanceof RoomError) {
      const status =
        e.code === 'not_found'
          ? 404
          : e.code === 'room_full'
            ? 409
            : 400;
      return NextResponse.json({ error: e.code, message: e.message }, { status });
    }
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
}
