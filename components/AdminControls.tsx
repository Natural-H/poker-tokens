'use client';

import { useState } from 'react';
import type { PlayerSnapshot, Room } from '@/lib/shared/types';
import { sendEvent } from '@/lib/client/api';

interface Props {
  code: string;
  room: Room;
  you: PlayerSnapshot;
  onRebuy: () => void;
  onAwardPot: () => void;
}

export function AdminControls({ code, room, you, onRebuy, onAwardPot }: Props) {
  const [busy, setBusy] = useState(false);
  const [showPromote, setShowPromote] = useState(false);

  const isShowdown = room.hand?.street === 'showdown' || room.hand?.street === 'settled';
  const isInHand = room.status === 'inHand';

  async function endHandNow() {
    setBusy(true);
    await sendEvent(code, { type: 'endHand' });
    setBusy(false);
  }

  async function promote(playerId: string) {
    setBusy(true);
    await sendEvent(code, { type: 'promoteAdmin', payload: { playerId } });
    setBusy(false);
    setShowPromote(false);
  }

  async function forceAction(seat: number, action: 'fold' | 'check' | 'call') {
    setBusy(true);
    await sendEvent(code, { type: 'forceAction', payload: { seat, action } });
    setBusy(false);
  }

  const turnSeat = room.hand?.turnSeat;
  const turnPlayer = turnSeat !== null && turnSeat !== undefined
    ? room.players.find((p) => p.seat === turnSeat)
    : null;
  const turnDisconnected = turnPlayer && !turnPlayer.isConnected;

  return (
    <div className='flex flex-col gap-2 rounded-xl bg-purple-900/20 p-3 ring-1 ring-purple-500/30'>
      <h3 className='text-xs font-semibold uppercase tracking-wider text-purple-300'>
        Admin
      </h3>

      {isShowdown && room.hand && room.hand.pots.length > 0 && (
        <button
          onClick={onAwardPot}
          className='rounded-md bg-amber-500 px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-amber-400'
        >
          Award {room.hand.pots.length} pot{room.hand.pots.length === 1 ? '' : 's'}
        </button>
      )}

      {isShowdown && room.hand && room.hand.pots.length === 0 && (
        <button
          onClick={() => {
            void sendEvent(code, { type: 'startHand' });
          }}
          disabled={busy}
          className='rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-emerald-400 disabled:opacity-50'
        >
          Start next hand
        </button>
      )}

      {isInHand && (
        <button
          onClick={endHandNow}
          disabled={busy}
          className='rounded-md border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700 disabled:opacity-50'
        >
          End hand now
        </button>
      )}

      {room.status === 'betweenHands' && !isInHand && (
        <button
          onClick={() => {
            void sendEvent(code, { type: 'startHand' });
          }}
          disabled={busy}
          className='rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-emerald-400 disabled:opacity-50'
        >
          Start hand
        </button>
      )}

      <button
        onClick={onRebuy}
        className='rounded-md border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700'
      >
        Rebuy chips
      </button>

      <button
        onClick={() => setShowPromote((v) => !v)}
        className='rounded-md border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700'
      >
        Transfer admin
      </button>

      {showPromote && (
        <ul className='flex flex-col gap-1 rounded-md bg-zinc-900 p-2'>
          {room.players
            .filter((p) => p.id !== you.id && p.seat >= 0)
            .map((p) => (
              <li key={p.id} className='flex items-center justify-between'>
                <span className='text-xs text-zinc-200'>{p.name}</span>
                <button
                  onClick={() => promote(p.id)}
                  disabled={busy}
                  className='rounded bg-purple-500/30 px-2 py-0.5 text-[10px] text-purple-200 hover:bg-purple-500/50'
                >
                  make admin
                </button>
              </li>
            ))}
        </ul>
      )}

      {turnDisconnected && turnSeat !== null && turnSeat !== undefined && (
        <div className='rounded-md bg-amber-500/10 p-2 ring-1 ring-amber-500/30'>
          <p className='mb-1 text-[10px] text-amber-300'>
            {turnPlayer?.name} is disconnected
          </p>
          <div className='flex gap-1'>
            <button
              onClick={() => forceAction(turnSeat, 'fold')}
              disabled={busy}
              className='flex-1 rounded bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-200 hover:bg-zinc-700'
            >
              force fold
            </button>
            <button
              onClick={() => forceAction(turnSeat, 'check')}
              disabled={busy}
              className='flex-1 rounded bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-200 hover:bg-zinc-700'
            >
              force check
            </button>
            <button
              onClick={() => forceAction(turnSeat, 'call')}
              disabled={busy}
              className='flex-1 rounded bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-200 hover:bg-zinc-700'
            >
              force call
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
