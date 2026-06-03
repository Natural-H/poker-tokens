'use client';

interface Props {
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  bigBlind: number;
  isPostflop: boolean;
  chips: number;
  callAmount: number;
}

export function BetInput({
  value,
  onChange,
  min,
  max,
  bigBlind,
  isPostflop,
  chips,
  callAmount,
}: Props) {
  const presets: { label: string; amount: number }[] = [
    { label: 'Min', amount: min },
    { label: '½ Pot', amount: Math.max(min, Math.floor(callAmount + (max - callAmount) / 2)) },
    { label: 'Pot', amount: max },
  ];

  return (
    <div className='flex flex-col gap-2'>
      <input
        type='range'
        min={min}
        max={Math.max(min, max)}
        value={Math.min(value, max)}
        onChange={(e) => onChange(Number(e.target.value))}
        className='w-full accent-amber-500'
      />
      <div className='flex items-center gap-2'>
        <input
          type='number'
          min={min}
          max={chips}
          value={value}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n)) onChange(Math.max(0, Math.floor(n)));
          }}
          className='w-full rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-right font-mono text-sm text-zinc-100'
        />
        <span className='text-xs text-zinc-500'>/ {chips}</span>
      </div>
      <div className='flex gap-1'>
        {presets.map((p) => (
          <button
            key={p.label}
            onClick={() => onChange(Math.min(p.amount, chips))}
            className='flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-1 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-800'
          >
            {p.label}
          </button>
        ))}
        <button
          onClick={() => onChange(chips)}
          className='flex-1 rounded-md border border-red-500/40 bg-red-500/10 px-1 py-0.5 text-[10px] text-red-300 hover:bg-red-500/20'
        >
          All-in
        </button>
      </div>
      {!isPostflop && value < min && value < chips && (
        <p className='text-[10px] text-amber-400'>
          Min {min} (BB {bigBlind})
        </p>
      )}
    </div>
  );
}
