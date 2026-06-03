'use client';

import { useState } from 'react';
import { getLegalActions } from '@/lib/server/engine/betting';
import type { HandState, Player, PlayerAction } from '@/lib/shared/types';
import { BetInput } from './BetInput';

interface Props {
  hand: HandState;
  player: Player;
  bigBlind: number;
  onAct: (action: PlayerAction) => void | Promise<void>;
}

export function ActionPanel({ hand, player, bigBlind, onAct }: Props) {
  const [busy, setBusy] = useState(false);
  const actions = getLegalActions(hand, player, bigBlind);
  const callAmount = actions.callAmount;
  const isPostflop = hand.street === 'flop' || hand.street === 'turn' || hand.street === 'river';
  const [betAmount, setBetAmount] = useState<number>(
    actions.canBet
      ? Math.max(actions.minBet, bigBlind)
      : actions.minRaiseTo,
  );

  const betOrRaiseMin = actions.canBet ? actions.minBet : actions.minRaiseTo;
  const betOrRaiseMax = player.chips;
  const betOrRaiseIsAllIn = betOrRaiseMax > 0 && betAmount >= betOrRaiseMax;
  const betOrRaiseTooLow =
    !betOrRaiseIsAllIn && betAmount < betOrRaiseMin;
  const betOrRaiseType: PlayerAction = actions.canBet
    ? { type: 'bet', amount: betAmount }
    : { type: 'raise', amount: betAmount };

  async function go(action: PlayerAction) {
    setBusy(true);
    try {
      await onAct(action);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className='rounded-xl bg-zinc-900/80 p-3 ring-1 ring-amber-500/30'>
      <h3 className='mb-2 text-xs font-semibold uppercase tracking-wider text-amber-300'>
        Your action
      </h3>
      <div className='flex flex-col gap-2'>
        {actions.canCheck && (
          <button
            disabled={busy}
            onClick={() => go({ type: 'check' })}
            className='rounded-lg bg-emerald-500 px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-emerald-400 disabled:opacity-50'
          >
            Check
          </button>
        )}

        {actions.canCall && (
          <button
            disabled={busy}
            onClick={() => go({ type: 'call' })}
            className='rounded-lg bg-blue-500 px-3 py-2 text-sm font-medium text-white hover:bg-blue-400 disabled:opacity-50'
          >
            Call {callAmount}
          </button>
        )}

        {(actions.canBet || actions.canRaise) && (
          <div className='rounded-lg bg-zinc-800 p-2 ring-1 ring-zinc-700'>
            <BetInput
              value={betAmount}
              onChange={setBetAmount}
              min={betOrRaiseMin}
              max={betOrRaiseMax}
              bigBlind={bigBlind}
              isPostflop={isPostflop}
              chips={player.chips}
              callAmount={callAmount}
            />
            <button
              disabled={busy || betOrRaiseTooLow || betAmount <= 0}
              onClick={() => go(betOrRaiseType)}
              className='mt-2 w-full rounded-lg bg-amber-500 px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-amber-400 disabled:opacity-50'
            >
              {actions.canBet ? `Bet ${betAmount}` : `Raise to ${betAmount}`}
            </button>
            {betOrRaiseTooLow && (
              <p className='mt-1 text-[10px] text-amber-400'>
                {actions.canBet
                  ? `Min bet ${betOrRaiseMin} (BB)`
                  : `Min raise to ${betOrRaiseMin} (current bet ${hand.currentBet} + raise ${hand.minRaise})`}
              </p>
            )}
          </div>
        )}

        {actions.canAllIn && (
          <button
            disabled={busy}
            onClick={() => go({ type: 'allIn' })}
            className='rounded-lg bg-red-500 px-3 py-2 text-sm font-medium text-white hover:bg-red-400 disabled:opacity-50'
          >
            All-in ({player.chips})
          </button>
        )}

        {actions.canFold && (
          <button
            disabled={busy}
            onClick={() => go({ type: 'fold' })}
            className='rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-700 disabled:opacity-50'
          >
            Fold
          </button>
        )}
      </div>
    </div>
  );
}
