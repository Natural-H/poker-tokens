'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { PlayerAction, PlayerSnapshot, Room } from '@/lib/shared/types';
import { leaveRoom, sendEvent } from '@/lib/client/api';
import { StatusBar } from './StatusBar';
import { PlayerSeat } from './PlayerSeat';
import { ActionPanel } from './ActionPanel';
import { AdminControls } from './AdminControls';
import { AwardPotDialog } from './AwardPotDialog';
import { RebuyDialog } from './RebuyDialog';

interface Props {
  code: string;
  room: Room;
  you: PlayerSnapshot;
}

export function GameTable({ code, room, you }: Props) {
  const router = useRouter();
  const [rebuyOpen, setRebuyOpen] = useState(false);
  const [awardOpen, setAwardOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!room.hand) {
    return (
      <div className='flex flex-1 items-center justify-center p-6'>
        <p className='text-zinc-300'>No hand in progress.</p>
      </div>
    );
  }

  const seated = [...room.players]
    .filter((p) => p.seat >= 0)
    .sort((a, b) => a.seat - b.seat);

  const youPlayer = room.players.find((p) => p.id === you.id);
  const youAreSeated = !!youPlayer && youPlayer.seat >= 0;
  const youArePending = !!youPlayer && youPlayer.seat < 0;
  const youAreTurning =
    !!room.hand && room.hand.turnSeat !== null && youAreSeated
      ? room.hand.turnSeat === youPlayer!.seat
      : false;
  const isShowdown = room.hand.street === 'showdown' || room.hand.street === 'settled';
  const pots = room.hand.pots;

  async function act(action: PlayerAction) {
    setError(null);
    const res = await sendEvent(code, { type: 'act', payload: { action } });
    if (!res.ok) {
      setError(res.message ?? res.error);
    }
  }

  return (
    <div className='flex flex-1 flex-col'>
      <div className='flex flex-1 flex-col gap-3 p-3 md:flex-row md:p-4'>
        <div className='relative flex-1 overflow-hidden rounded-2xl bg-emerald-900/40 p-4 ring-1 ring-amber-500/20'>
          <StatusBar room={room} you={you} />

          <div className='mt-3 flex flex-1 flex-col items-center justify-center'>
            <div className='grid w-full max-w-3xl grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5'>
              {seated.map((p) => (
                <PlayerSeat
                  key={p.id}
                  player={p}
                  isYou={p.id === you.id}
                  hand={room.hand!}
                />
              ))}
            </div>

            <div className='mt-4 flex flex-col items-center gap-2 rounded-xl bg-zinc-900/60 px-6 py-3 ring-1 ring-amber-500/30'>
              <p className='text-xs uppercase tracking-wider text-zinc-400'>
                Community pot
              </p>
              <p className='font-mono text-2xl font-semibold text-amber-300'>
                {pots.reduce((s, p) => s + p.amount, 0)}
              </p>
              {pots.length > 1 && (
                <p className='text-[10px] text-zinc-500'>
                  {pots.length} pots: {pots.map((p) => p.amount).join(' / ')}
                </p>
              )}
            </div>
          </div>
        </div>

        <aside className='flex w-full flex-col gap-3 md:w-72'>
          {youArePending && (
            <div className='rounded-xl bg-amber-500/10 p-3 text-sm text-amber-300 ring-1 ring-amber-500/30'>
              You&apos;re waiting for the admin to seat you in.
            </div>
          )}

          {youAreSeated && youAreTurning && room.hand && (
            <ActionPanel
              hand={room.hand}
              player={youPlayer!}
              bigBlind={room.config.bigBlind}
              onAct={act}
            />
          )}

          {!youAreTurning && youAreSeated && room.hand && (
            <div className='rounded-xl bg-zinc-900/70 p-3 text-sm text-zinc-400 ring-1 ring-zinc-700'>
              Waiting for the next player…
            </div>
          )}

          {you.isAdmin && (
            <AdminControls
              code={code}
              room={room}
              you={you}
              onRebuy={() => setRebuyOpen(true)}
              onAwardPot={() => setAwardOpen(true)}
            />
          )}

          <button
            onClick={async () => {
              await leaveRoom(code);
              router.push('/');
            }}
            className='rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-700'
          >
            Leave table
          </button>

          {error && (
            <p className='rounded-md bg-red-500/10 px-3 py-2 text-xs text-red-300 ring-1 ring-red-500/30'>
              {error}
            </p>
          )}
        </aside>
      </div>

      {awardOpen && isShowdown && pots.length > 0 && you.isAdmin && (
        <AwardPotDialog
          code={code}
          hand={room.hand}
          players={seated}
          onClose={() => setAwardOpen(false)}
        />
      )}

      {rebuyOpen && you.isAdmin && (
        <RebuyDialog
          code={code}
          players={room.players.filter((p) => p.seat >= 0)}
          onClose={() => setRebuyOpen(false)}
        />
      )}
    </div>
  );
}
