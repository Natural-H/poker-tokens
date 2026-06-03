'use client';

import { useState } from 'react';
import type { HandState } from '@/lib/shared/types';
import { sendEvent } from '@/lib/client/api';
import { Modal } from './RebuyDialog';

interface Props {
  code: string;
  hand: HandState;
  onClose: () => void;
}

export function AwardPotDialog({ code, hand, onClose }: Props) {
  const [potIdx, setPotIdx] = useState(0);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pots = hand.pots;
  const current = pots[potIdx];

  function toggle(seat: number) {
    const next = new Set(selected);
    if (next.has(seat)) next.delete(seat);
    else next.add(seat);
    setSelected(next);
  }

  async function award() {
    if (!current) return;
    if (selected.size === 0) {
      setError('Select at least one seat');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await sendEvent(code, {
      type: 'awardPot',
      payload: { potIdx, seats: [...selected] },
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message ?? res.error);
      return;
    }
    setSelected(new Set());
    if (potIdx + 1 < pots.length) {
      setPotIdx(potIdx + 1);
    } else {
      onClose();
    }
  }

  if (!current) {
    return (
      <Modal title='No pots' onClose={onClose}>
        <p className='text-sm text-zinc-300'>All pots have been awarded.</p>
        <button
          onClick={onClose}
          className='mt-3 w-full rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-zinc-900'
        >
          Close
        </button>
      </Modal>
    );
  }

  return (
    <Modal title={`Award pot ${potIdx + 1} of ${pots.length} (${current.amount})`} onClose={onClose}>
      <p className='mb-2 text-xs text-zinc-400'>
        Select seat(s) to award. Splitting shares the pot equally (remainder to the first).
      </p>
      <ul className='flex flex-col gap-1 rounded-md bg-zinc-900 p-2'>
        {current.eligibleSeats.map((seat) => (
          <li key={seat}>
            <button
              onClick={() => toggle(seat)}
              className={`w-full rounded-md px-2 py-1.5 text-left text-sm ${
                selected.has(seat)
                  ? 'bg-amber-500/30 text-amber-200'
                  : 'hover:bg-zinc-800'
              }`}
            >
              Seat {seat}
              {selected.has(seat) && selected.size > 1 && (
                <span className='ml-2 text-[10px] text-amber-400'>
                  {Math.floor(current.amount / selected.size)} each
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {error && <p className='mt-2 text-xs text-red-400'>{error}</p>}
      <div className='mt-3 flex gap-2'>
        <button
          onClick={onClose}
          className='flex-1 rounded-md border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700'
        >
          Cancel
        </button>
        <button
          onClick={award}
          disabled={busy || selected.size === 0}
          className='flex-1 rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-zinc-900 hover:bg-amber-400 disabled:opacity-50'
        >
          {potIdx + 1 < pots.length ? 'Award & next' : 'Award & finish'}
        </button>
      </div>
    </Modal>
  );
}
