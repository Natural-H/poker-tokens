'use client';

import type { ChipColor } from '@/lib/shared/types';
import { CHIP_COLORS, breakdownChips, formatChips } from '@/lib/shared/chips';

export function ChipStack({
  chips,
  max = 4,
}: {
  chips: number;
  max?: number;
}) {
  const breakdown = breakdownChips(chips);
  const visible = breakdown.slice(0, max);
  const overflow = breakdown.length - visible.length;

  return (
    <div className='flex items-end gap-1'>
      {visible.map((b, i) => (
        <Chip key={i} value={b.value} color={b.color} count={b.count} />
      ))}
      {overflow > 0 && (
        <span className='ml-1 text-xs text-zinc-400'>+{overflow}</span>
      )}
    </div>
  );
}

function Chip({
  value,
  color,
  count,
}: {
  value: number;
  color: ChipColor;
  count: number;
}) {
  const c = CHIP_COLORS[color];
  return (
    <div className='flex items-center gap-0.5'>
      {Array.from({ length: Math.min(count, 5) }).map((_, i) => (
        <div
          key={i}
          className={`relative h-5 w-5 rounded-full ${c.bg} ring-2 ${c.ring}`}
          style={{ marginLeft: i === 0 ? 0 : -4 }}
        >
          <span
            className={`absolute inset-0 flex items-center justify-center text-[8px] font-bold ${c.text}`}
          >
            {value >= 1000 ? `${value / 1000}k` : value}
          </span>
        </div>
      ))}
      {count > 5 && (
        <span className='text-[10px] text-zinc-400'>x{count}</span>
      )}
      <span className='ml-1 text-xs font-mono text-zinc-300'>
        {formatChips(value * count)}
      </span>
    </div>
  );
}
