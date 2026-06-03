import { redirect } from 'next/navigation';
import { getRoom } from '@/lib/server/rooms';
import { readPlayerCookie } from '@/lib/server/cookie';
import { RoomView } from '@/components/RoomView';
import { JoinRoomForm } from '@/components/JoinRoomForm';

export default async function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const room = getRoom(code);
  if (!room) redirect('/');
  const cookie = await readPlayerCookie();
  if (!cookie || cookie.roomCode !== code) {
    return <JoinRoomForm code={code} />;
  }
  return <RoomView code={code} />;
}
