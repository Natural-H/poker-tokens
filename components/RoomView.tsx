'use client';

import { useRoomStream } from '@/hooks/useRoomStream';
import { RoomLobby } from './RoomLobby';
import { GameTable } from './GameTable';
import { ConnectionBanner } from './ConnectionBanner';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { leaveRoom } from '@/lib/client/api';

export function RoomView({ code }: { code: string }) {
  const router = useRouter();
  const { snapshot, connected, error } = useRoomStream(code);

  useEffect(() => {
    return () => {
      if (snapshot?.you) {
        void leaveRoom(code);
      }
    };
  }, [code, snapshot?.you]);

  if (!snapshot) {
    return (
      <main className='flex flex-1 items-center justify-center p-6'>
        <p className='text-zinc-300'>Loading room…</p>
      </main>
    );
  }

  const { room, you } = snapshot;

  if (!you) {
    return (
      <main className='flex flex-1 items-center justify-center p-6'>
        <div className='rounded-2xl bg-zinc-900/80 p-6 text-center ring-1 ring-amber-500/20'>
          <p className='mb-2 text-zinc-200'>You&apos;re not in this room.</p>
          <button
            onClick={() => router.push('/')}
            className='rounded-lg bg-amber-500 px-4 py-2 font-medium text-zinc-900 hover:bg-amber-400'
          >
            Back to home
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className='flex flex-1 flex-col'>
      <div className='flex items-center justify-between border-b border-zinc-800 bg-zinc-900/60 px-4 py-2'>
        <div className='flex items-center gap-3'>
          <span className='text-xs uppercase tracking-wider text-zinc-400'>
            Room
          </span>
          <span className='font-mono text-2xl font-semibold tracking-widest text-amber-300'>
            {code}
          </span>
          {you.isAdmin && (
            <span className='rounded-full bg-amber-500/20 px-2 py-0.5 text-xs text-amber-300 ring-1 ring-amber-400/40'>
              admin
            </span>
          )}
        </div>
        <ConnectionBanner connected={connected} error={error} />
      </div>
      {room.status === 'lobby' ? (
        <RoomLobby code={code} room={room} you={you} />
      ) : (
        <GameTable code={code} room={room} you={you} />
      )}
    </main>
  );
}
