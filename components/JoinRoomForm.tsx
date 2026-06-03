'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { joinRoom } from '@/lib/client/api';

export function JoinRoomForm({ code }: { code: string }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (!name.trim()) {
      setError('Enter a display name');
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await joinRoom(code, name.trim());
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
      router.refresh();
    });
  }

  return (
    <main className='flex flex-1 flex-col items-center justify-center px-4 py-12'>
      <div className='w-full max-w-sm rounded-2xl bg-zinc-900/80 p-6 shadow-2xl ring-1 ring-amber-500/20 backdrop-blur'>
        <p className='mb-1 text-xs uppercase tracking-wider text-zinc-400'>
          You&apos;ve been invited to
        </p>
        <h1 className='mb-4 font-mono text-3xl font-semibold tracking-widest text-amber-300'>
          {code}
        </h1>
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
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
          />
        </label>
        {error && (
          <p className='mb-3 rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-300 ring-1 ring-red-500/30'>
            {error}
          </p>
        )}
        <button
          onClick={submit}
          disabled={pending}
          className='w-full rounded-lg bg-amber-500 px-4 py-2.5 font-medium text-zinc-900 transition hover:bg-amber-400 disabled:opacity-50'
        >
          {pending ? 'Joining…' : 'Join room'}
        </button>
      </div>
    </main>
  );
}
