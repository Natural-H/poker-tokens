'use client';

import { useState } from 'react';
import type { Player } from '@/lib/shared/types';
import { sendEvent } from '@/lib/client/api';

interface Props {
  code: string;
  players: Player[];
  onClose: () => void;
}

export function RebuyDialog({ code, players, onClose }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<'set' | 'add'>('set');
  const [amount, setAmount] = useState(1000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function apply() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    const res = await sendEvent(code, {
      type: 'rebuy',
      payload: { playerId: selected, amount, mode },
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message ?? res.error);
      return;
    }
    onClose();
  }

  return (
    <Modal title='Rebuy chips' onClose={onClose}>
      <div className='flex flex-col gap-3'>
        <p className='text-sm text-zinc-300'>Select a player</p>
        <ul className='flex max-h-48 flex-col gap-1 overflow-y-auto rounded-md bg-zinc-900 p-2'>
          {players.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => setSelected(p.id)}
                className={`w-full rounded-md px-2 py-1.5 text-left text-sm ${
                  selected === p.id
                    ? 'bg-amber-500/30 text-amber-200'
                    : 'hover:bg-zinc-800'
                }`}
              >
                <span className='font-medium'>{p.name}</span>
                <span className='ml-2 text-xs text-zinc-400'>
                  currently {p.chips}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className='flex gap-2'>
          <button
            onClick={() => setMode('set')}
            className={`flex-1 rounded-md px-2 py-1.5 text-xs ${
              mode === 'set'
                ? 'bg-amber-500 text-zinc-900'
                : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            Set to
          </button>
          <button
            onClick={() => setMode('add')}
            className={`flex-1 rounded-md px-2 py-1.5 text-xs ${
              mode === 'add'
                ? 'bg-amber-500 text-zinc-900'
                : 'bg-zinc-800 text-zinc-300'
            }`}
          >
            Add
          </button>
        </div>
        <label className='block'>
          <span className='mb-1 block text-xs text-zinc-400'>Amount</span>
          <input
            type='number'
            min={0}
            value={amount}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n)) setAmount(Math.max(0, Math.floor(n)));
            }}
            className='w-full rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 font-mono text-sm text-zinc-100'
          />
        </label>
        {error && <p className='text-xs text-red-400'>{error}</p>}
        <div className='flex gap-2'>
          <button
            onClick={onClose}
            className='flex-1 rounded-md border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700'
          >
            Cancel
          </button>
          <button
            onClick={apply}
            disabled={!selected || busy}
            className='flex-1 rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-zinc-900 hover:bg-amber-400 disabled:opacity-50'
          >
            {busy ? 'Applying…' : 'Apply'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className='fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4'
      onClick={onClose}
    >
      <div
        className='w-full max-w-sm rounded-2xl bg-zinc-900 p-5 shadow-2xl ring-1 ring-amber-500/30'
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className='mb-3 text-lg font-semibold text-amber-300'>{title}</h2>
        {children}
      </div>
    </div>
  );
}
