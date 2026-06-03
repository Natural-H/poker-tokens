import { createSseResponse } from '@/lib/server/sse';
import { getRoom } from '@/lib/server/rooms';
import { readPlayerCookie } from '@/lib/server/cookie';

export async function GET(
  req: Request,
  ctx: { params: Promise<{ code: string }> },
) {
  const { code } = await ctx.params;
  const room = getRoom(code);
  if (!room) {
    return new Response('Room not found', { status: 404 });
  }
  const cookie = await readPlayerCookie();
  const playerId =
    cookie && cookie.roomCode === code ? cookie.playerId : null;
  return createSseResponse(code, req, playerId);
}
