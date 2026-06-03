'use client';

import type { PlayerSnapshot, Room } from '@/lib/shared/types';

export function StatusBar({ room, you }: { room: Room; you: PlayerSnapshot }) {
  const hand = room.hand;
  if (!hand) return null;
  const turnPlayer = hand.turnSeat !== null
    ? room.players.find((p) => p.seat === hand.turnSeat)
    : null;
  return (
    <div className='flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-900/70 px-4 py-2 ring-1 ring-amber-500/20'>
      <div className='flex items-center gap-3'>
        <span className='rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/30'>
          {hand.street}
        </span>
        <span className='text-sm text-zinc-300'>
          {turnPlayer ? (
            <>
              <span className='font-medium text-amber-200'>{turnPlayer.name}</span>{' '}
              to act
              {turnPlayer.id === you.id && (
                <span className='ml-1 text-amber-400'>(you)</span>
              )}
            </>
          ) : (
            <span className='text-zinc-400'>
              {hand.street === 'showdown' ? 'Awarding pots' : 'Round closed'}
            </span>
          )}
        </span>
      </div>
      <div className='flex items-center gap-3 text-xs text-zinc-400'>
        <span>SB {room.config.smallBlind}</span>
        <span>BB {room.config.bigBlind}</span>
        <span>
          Hand <span className='font-mono text-zinc-300'>{hand.id.slice(-6)}</span>
        </span>
      </div>
    </div>
  );
}
