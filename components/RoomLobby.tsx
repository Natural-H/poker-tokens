'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Player, PlayerSnapshot, Room } from '@/lib/shared/types';
import { leaveRoom, sendEvent } from '@/lib/client/api';

interface Props {
  code: string;
  room: Room;
  you: PlayerSnapshot;
}

export function RoomLobby({ code, room, you }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const seated = [...room.players].sort((a, b) => a.seat - b.seat);
  const pending = room.players.filter((p) => p.pendingJoin);
  const max = room.config.maxPlayers;
  const min = room.config.minPlayers;
  const canStart = seated.length >= min;

  function leave() {
    setBusy(true);
    void leaveRoom(code).then(() => router.push('/'));
  }

  async function approve(player: Player) {
    setBusy(true);
    setPendingId(player.id);
    const usedSeats = new Set(seated.filter((p) => !p.pendingJoin).map((p) => p.seat));
    let seat = 0;
    while (usedSeats.has(seat) && seat < max) seat++;
    if (seat >= max) {
      setBusy(false);
      return;
    }
    await sendEvent(code, {
      type: 'approveJoin',
      payload: { playerId: player.id, seat },
    });
    setBusy(false);
    setPendingId(null);
  }

  async function reject(player: Player) {
    setBusy(true);
    await sendEvent(code, { type: 'rejectJoin', payload: { playerId: player.id } });
    setBusy(false);
  }

  return (
    <div className='flex flex-1 flex-col gap-6 p-4 md:p-8'>
      <div className='grid gap-6 md:grid-cols-[1fr_320px]'>
        <section className='rounded-2xl bg-zinc-900/70 p-6 ring-1 ring-amber-500/20'>
          <header className='mb-4 flex items-center justify-between'>
            <h2 className='text-lg font-semibold text-amber-300'>Seats</h2>
            <span className='text-sm text-zinc-400'>
              {seated.length}/{max} seated · {pending.length} waiting
            </span>
          </header>
          <div className='grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5'>
            {Array.from({ length: max }).map((_, seat) => {
              const occupant = seated.find((p) => p.seat === seat);
              return (
                <div
                  key={seat}
                  className={`rounded-xl border-2 p-3 ${
                    occupant
                      ? 'border-amber-500/40 bg-amber-500/5'
                      : 'border-dashed border-zinc-700 bg-zinc-900/30'
                  }`}
                >
                  <div className='mb-1 text-[10px] uppercase tracking-wider text-zinc-500'>
                    Seat {seat}
                  </div>
                  {occupant ? (
                    <PlayerChip player={occupant} isYou={occupant.id === you.id} />
                  ) : (
                    <p className='text-sm text-zinc-500'>Empty</p>
                  )}
                </div>
              );
            })}
          </div>

          {pending.length > 0 && you.isAdmin && (
            <div className='mt-6 rounded-xl bg-zinc-800/70 p-4 ring-1 ring-amber-500/30'>
              <h3 className='mb-3 text-sm font-semibold text-amber-300'>
                Waiting to join
              </h3>
              <ul className='flex flex-col gap-2'>
                {pending.map((p) => (
                  <li
                    key={p.id}
                    className='flex items-center justify-between rounded-lg bg-zinc-900 px-3 py-2'
                  >
                    <span className='text-sm text-zinc-200'>{p.name}</span>
                    <div className='flex gap-2'>
                      <button
                        onClick={() => reject(p)}
                        disabled={busy}
                        className='rounded-md border border-zinc-700 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800 disabled:opacity-50'
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => approve(p)}
                        disabled={busy && pendingId === p.id}
                        className='rounded-md bg-amber-500 px-2 py-1 text-xs font-medium text-zinc-900 hover:bg-amber-400 disabled:opacity-50'
                      >
                        Approve
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <aside className='flex flex-col gap-4'>
          <ConfigCard code={code} room={room} you={you} />

          {you.isAdmin ? (
            <button
              onClick={async () => {
                setBusy(true);
                await sendEvent(code, { type: 'startHand' });
                setBusy(false);
              }}
              disabled={!canStart || busy}
              className='rounded-xl bg-amber-500 px-4 py-3 font-semibold text-zinc-900 transition hover:bg-amber-400 disabled:opacity-50'
            >
              {canStart ? 'Start hand' : `Need ${min - seated.length} more player${min - seated.length === 1 ? '' : 's'}`}
            </button>
          ) : (
            <div className='rounded-xl bg-zinc-900/70 p-4 text-sm text-zinc-400 ring-1 ring-amber-500/20'>
              Waiting for the admin to start the hand.
            </div>
          )}

          <button
            onClick={leave}
            disabled={busy}
            className='rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-700 disabled:opacity-50'
          >
            Leave room
          </button>
        </aside>
      </div>

      <ShareCode code={code} />
    </div>
  );
}

function PlayerChip({ player, isYou }: { player: Player; isYou: boolean }) {
  return (
    <div className='flex items-center gap-2'>
      <div className='flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/30 text-sm font-semibold text-amber-200 ring-1 ring-amber-400/40'>
        {player.name.slice(0, 1).toUpperCase()}
      </div>
      <div className='min-w-0 flex-1'>
        <p className='truncate text-sm font-medium text-zinc-100'>
          {player.name}
          {isYou && <span className='ml-1 text-xs text-amber-400'>(you)</span>}
        </p>
        <p className='text-xs text-zinc-400'>{player.chips} chips</p>
      </div>
      {player.isAdmin && (
        <span className='text-[10px] uppercase text-amber-400'>admin</span>
      )}
    </div>
  );
}

function ConfigCard({
  code,
  room,
  you,
}: {
  code: string;
  room: Room;
  you: PlayerSnapshot;
}) {
  const [sb, setSb] = useState(room.config.smallBlind);
  const [bb, setBb] = useState(room.config.bigBlind);
  const [chips, setChips] = useState(room.config.startingChips);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    await sendEvent(code, {
      type: 'setConfig',
      payload: { smallBlind: sb, bigBlind: bb, startingChips: chips },
    });
    setBusy(false);
  }

  if (!you.isAdmin) {
    return (
      <div className='rounded-xl bg-zinc-900/70 p-4 ring-1 ring-amber-500/20'>
        <h3 className='mb-2 text-sm font-semibold text-amber-300'>Blinds</h3>
        <p className='text-sm text-zinc-300'>
          {room.config.smallBlind}/{room.config.bigBlind} · start {room.config.startingChips}
        </p>
      </div>
    );
  }

  return (
    <div className='rounded-xl bg-zinc-900/70 p-4 ring-1 ring-amber-500/20'>
      <h3 className='mb-3 text-sm font-semibold text-amber-300'>Blinds & start</h3>
      <div className='grid grid-cols-3 gap-2'>
        <Field label='SB' value={sb} onChange={setSb} min={1} />
        <Field label='BB' value={bb} onChange={setBb} min={Math.max(1, sb)} />
        <Field label='Chips' value={chips} onChange={setChips} min={1} />
      </div>
      <button
        onClick={save}
        disabled={busy}
        className='mt-3 w-full rounded-md bg-amber-500 px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-amber-400 disabled:opacity-50'
      >
        Save config
      </button>
    </div>
  );
}

function Field({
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
      <span className='mb-1 block text-[10px] uppercase tracking-wider text-zinc-400'>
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
        className='w-full rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1 text-sm text-zinc-100'
      />
    </label>
  );
}

function ShareCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className='rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-amber-500/20'>
      <p className='mb-2 text-sm text-zinc-300'>
        Share this code with your group:
      </p>
      <div className='flex items-center gap-3'>
        <code className='flex-1 rounded-md bg-zinc-800 px-3 py-2 text-center font-mono text-2xl tracking-[0.4em] text-amber-300'>
          {code}
        </code>
        <button
          onClick={() => {
            void navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className='rounded-md border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-700'
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}
