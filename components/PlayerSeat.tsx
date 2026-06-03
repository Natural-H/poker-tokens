'use client';

import type { HandState, Player } from '@/lib/shared/types';
import { ChipStack } from './ChipStack';
import { formatChips } from '@/lib/shared/chips';

export function PlayerSeat({
  player,
  isYou,
  hand,
}: {
  player: Player;
  isYou: boolean;
  hand: HandState;
}) {
  const isDealer = hand.dealerSeat === player.seat;
  const isSB = hand.smallBlindSeat === player.seat;
  const isBB = hand.bigBlindSeat === player.seat;
  const isTurn = hand.turnSeat === player.seat;
  const folded = hand.folded.includes(player.seat);
  const allIn = hand.allIn.includes(player.seat);
  const bet = hand.bets[player.seat] ?? 0;

  return (
    <div
      className={`relative flex min-w-0 flex-col items-center gap-2 overflow-hidden rounded-2xl border-2 p-3 transition ${
        isTurn
          ? 'border-amber-400 bg-amber-500/10 turn-active'
          : folded
            ? 'border-zinc-700 bg-zinc-900/30 opacity-50'
            : 'border-zinc-700 bg-zinc-900/60'
      }`}
    >
      <div className='flex items-center gap-2'>
        <div className='flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/30 text-base font-semibold text-amber-200 ring-1 ring-amber-400/40'>
          {player.name.slice(0, 1).toUpperCase()}
        </div>
        <div className='flex flex-col'>
          <p className='flex items-center gap-1 text-sm font-semibold text-zinc-100'>
            {player.name}
            {isYou && <span className='text-xs text-amber-400'>(you)</span>}
          </p>
          <p className='font-mono text-base font-medium text-amber-300'>
            {formatChips(player.chips)}
          </p>
        </div>
      </div>

      <ChipStack chips={player.chips} />

      <div className='flex min-h-[18px] items-center gap-1'>
        {isDealer && <Badge label='D' color='bg-amber-500 text-zinc-900' />}
        {isSB && <Badge label='SB' color='bg-blue-500 text-white' />}
        {isBB && <Badge label='BB' color='bg-blue-700 text-white' />}
        {player.isAdmin && <Badge label='A' color='bg-purple-500 text-white' />}
        {folded && <Badge label='FOLD' color='bg-zinc-700 text-zinc-300' />}
        {allIn && <Badge label='ALL-IN' color='bg-red-500 text-white' />}
        {!player.isConnected && (
          <Badge label='OFF' color='bg-zinc-800 text-zinc-500' />
        )}
      </div>

      {bet > 0 && (
        <p className='text-[10px] text-amber-200/80'>
          bet: {formatChips(bet)}
        </p>
      )}
    </div>
  );
}

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span
      className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${color}`}
    >
      {label}
    </span>
  );
}
