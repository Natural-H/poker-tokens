import { NextResponse } from 'next/server';
import { CreateRoomSchema } from '@/lib/shared/schemas';
import { RoomError, createRoom } from '@/lib/server/rooms';
import { writePlayerCookie } from '@/lib/server/cookie';
import { broadcast } from '@/lib/server/sse';

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }
  const parsed = CreateRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'invalid_input', issues: parsed.error.issues },
      { status: 400 },
    );
  }
  try {
    const { room, adminId } = createRoom({
      adminName: parsed.data.name,
      smallBlind: parsed.data.smallBlind,
      bigBlind: parsed.data.bigBlind,
      startingChips: parsed.data.startingChips,
    });
    await writePlayerCookie({ playerId: adminId, roomCode: room.code });
    broadcast(room.code, room);
    return NextResponse.json({ code: room.code, playerId: adminId });
  } catch (e) {
    if (e instanceof RoomError) {
      return NextResponse.json({ error: e.code, message: e.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
}
