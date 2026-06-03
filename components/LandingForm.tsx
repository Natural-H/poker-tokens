'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createRoom, joinRoom } from '@/lib/client/api';
import {
  DEFAULT_BIG_BLIND,
  DEFAULT_SMALL_BLIND,
  DEFAULT_STARTING_CHIPS,
} from '@/lib/shared/poker';

type Mode = 'home' | 'create' | 'join';

export function LandingForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('home');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [sb, setSb] = useState(DEFAULT_SMALL_BLIND);
  const [bb, setBb] = useState(DEFAULT_BIG_BLIND);
  const [chips, setChips] = useState(DEFAULT_STARTING_CHIPS);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const trimmedName = name.trim();

  function handleCreate() {
    if (!trimmedName) {
      setError('Enter a display name');
      return;
    }
    if (bb < sb) {
      setError('Big blind must be >= small blind');
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await createRoom({
        name: trimmedName,
        smallBlind: sb,
        bigBlind: bb,
        startingChips: chips,
      });
      if (!res.ok) {
        setError(`Could not create room: ${res.error}`);
        return;
      }
      router.push(`/room/${res.code}`);
    });
  }

  function handleJoin() {
    if (!trimmedName) {
      setError('Enter a display name');
      return;
    }
    if (!code.trim()) {
      setError('Enter a room code');
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await joinRoom(code.trim().toUpperCase(), trimmedName);
      if (!res.ok) {
        setError(
          res.error === 'not_found'
            ? 'Room not found'
            : res.error === 'room_full'
              ? 'Room is full'
              : res.message ?? `Could not join: ${res.error}`,
        );
        return;
      }
      router.push(`/room/${code.trim().toUpperCase()}`);
    });
  }

  return (
    <div className='flex flex-1 flex-col items-center justify-center px-4 py-12'>
      <div className='w-full max-w-md rounded-2xl bg-zinc-900/80 p-8 shadow-2xl ring-1 ring-amber-500/20 backdrop-blur'>
        <h1 className='mb-2 text-3xl font-semibold tracking-tight text-amber-400'>
          Poker Tokens
        </h1>
        <p className='mb-6 text-sm text-zinc-300'>
          Texas Hold&apos;em chips, turns, and tokens for your home game.
        </p>

        <label className='mb-4 block'>
          <span className='mb-1 block text-xs font-medium uppercase tracking-wide text-zinc-400'>
            Display name
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            placeholder='e.g. Maverick'
            className='w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-zinc-100 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30'
          />
        </label>

        {mode === 'home' && (
          <div className='flex flex-col gap-3'>
            <button
              onClick={() => setMode('create')}
              className='rounded-lg bg-amber-500 px-4 py-3 font-medium text-zinc-900 transition hover:bg-amber-400 disabled:opacity-50'
            >
              Create a room
            </button>
            <button
              onClick={() => setMode('join')}
              className='rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-3 font-medium text-zinc-100 transition hover:bg-zinc-700'
            >
              Join with code
            </button>
          </div>
        )}

        {mode === 'create' && (
          <div className='flex flex-col gap-4'>
            <div className='grid grid-cols-3 gap-3'>
              <NumberField
                label='Small blind'
                value={sb}
                onChange={setSb}
                min={1}
              />
              <NumberField
                label='Big blind'
                value={bb}
                onChange={setBb}
                min={Math.max(1, sb)}
              />
              <NumberField
                label='Start chips'
                value={chips}
                onChange={setChips}
                min={1}
              />
            </div>
            <div className='flex gap-2'>
              <button
                onClick={() => setMode('home')}
                className='flex-1 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-3 text-zinc-200 hover:bg-zinc-700'
              >
                Back
              </button>
              <button
                onClick={handleCreate}
                disabled={pending}
                className='flex-1 rounded-lg bg-amber-500 px-4 py-3 font-medium text-zinc-900 hover:bg-amber-400 disabled:opacity-50'
              >
                {pending ? 'Creating…' : 'Create room'}
              </button>
            </div>
          </div>
        )}

        {mode === 'join' && (
          <div className='flex flex-col gap-4'>
            <label className='block'>
              <span className='mb-1 block text-xs font-medium uppercase tracking-wide text-zinc-400'>
                Room code
              </span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={6}
                placeholder='ABC123'
                className='w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-center font-mono text-2xl tracking-[0.3em] text-amber-300 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30'
              />
            </label>
            <div className='flex gap-2'>
              <button
                onClick={() => setMode('home')}
                className='flex-1 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-3 text-zinc-200 hover:bg-zinc-700'
              >
                Back
              </button>
              <button
                onClick={handleJoin}
                disabled={pending}
                className='flex-1 rounded-lg bg-amber-500 px-4 py-3 font-medium text-zinc-900 hover:bg-amber-400 disabled:opacity-50'
              >
                {pending ? 'Joining…' : 'Join room'}
              </button>
            </div>
          </div>
        )}

        {error && (
          <p className='mt-4 rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-300 ring-1 ring-red-500/30'>
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  min,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
}) {
  return (
    <label className='block'>
      <span className='mb-1 block text-xs font-medium uppercase tracking-wide text-zinc-400'>
        {label}
      </span>
      <input
        type='number'
        value={value}
        min={min}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(Math.max(0, Math.floor(n)));
        }}
        className='w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-zinc-100 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/30'
      />
    </label>
  );
}
