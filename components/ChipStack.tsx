'use client';

import type { ChipColor } from '@/lib/shared/types';
import { breakdownChips, formatChips } from '@/lib/shared/chips';

const COLOR_MAP: Record<
  ChipColor,
  { face: string; edge: string; dashes: string; label: string }
> = {
  white: { face: '#f8fafc', edge: '#cbd5e1', dashes: '#94a3b8', label: '#1e293b' },
  red: { face: '#ef4444', edge: '#991b1b', dashes: '#fecaca', label: '#ffffff' },
  green: { face: '#10b981', edge: '#065f46', dashes: '#a7f3d0', label: '#ffffff' },
  black: { face: '#18181b', edge: '#09090b', dashes: '#71717a', label: '#ffffff' },
  purple: { face: '#a855f7', edge: '#6b21a8', dashes: '#e9d5ff', label: '#ffffff' },
  orange: { face: '#f97316', edge: '#9a3412', dashes: '#fed7aa', label: '#ffffff' },
  blue: { face: '#2563eb', edge: '#1e3a8a', dashes: '#bfdbfe', label: '#ffffff' },
};

function labelFor(value: number): string {
  if (value >= 1000) return `${value / 1000}K`;
  return String(value);
}

export function PokerChip({
  color,
  value,
  size = 28,
}: {
  color: ChipColor;
  value: number;
  size?: number;
}) {
  const c = COLOR_MAP[color];
  const r = size / 2;
  const innerR = r * 0.78;
  const labelSize = Math.max(7, Math.floor(size * 0.32));
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-label={`${value} chip`}
      role='img'
      className='shrink-0 drop-shadow-sm'
    >
      <circle cx={r} cy={r} r={r - 0.5} fill={c.edge} />
      <circle cx={r} cy={r} r={innerR} fill={c.face} />
      {Array.from({ length: 8 }).map((_, i) => {
        const angle = (i * Math.PI) / 4;
        const x1 = r + Math.cos(angle) * (innerR - 0.5);
        const y1 = r + Math.sin(angle) * (innerR - 0.5);
        const x2 = r + Math.cos(angle) * (r - 1.2);
        const y2 = r + Math.sin(angle) * (r - 1.2);
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={c.dashes}
            strokeWidth={1.2}
            strokeLinecap='round'
          />
        );
      })}
      <text
        x={r}
        y={r}
        fill={c.label}
        fontSize={labelSize}
        fontWeight={700}
        textAnchor='middle'
        dominantBaseline='central'
        style={{ fontFamily: 'system-ui, sans-serif' }}
      >
        {labelFor(value)}
      </text>
    </svg>
  );
}

export function ChipStack({ chips }: { chips: number }) {
  const breakdown = breakdownChips(chips);
  if (breakdown.length === 0) return null;

  return (
    <div
      className='flex w-full flex-wrap items-center justify-center gap-1.5'
      title={`${formatChips(chips)} chips`}
    >
      {breakdown.map((b, i) => {
        const stacks = Math.min(b.count, 3);
        const extra = b.count - stacks;
        return (
          <div key={i} className='flex items-center'>
            <div className='flex'>
              {Array.from({ length: stacks }).map((_, j) => (
                <div
                  key={j}
                  className='-ml-1.5 first:ml-0'
                  style={{ zIndex: stacks - j }}
                >
                  <PokerChip color={b.color} value={b.value} size={26} />
                </div>
              ))}
            </div>
            {b.count > 1 && (
              <span className='ml-1 font-mono text-[10px] text-zinc-300'>
                ×{b.count}
              </span>
            )}
            {extra > 0 && (
              <span className='ml-0.5 text-[10px] text-zinc-500'>
                +{extra}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
