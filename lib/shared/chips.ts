import type { ChipColor, ChipDenomination } from './types';

export const CHIP_DENOMINATIONS: readonly ChipDenomination[] = [
  { value: 5000, color: 'blue' },
  { value: 1000, color: 'orange' },
  { value: 500, color: 'purple' },
  { value: 100, color: 'black' },
  { value: 25, color: 'green' },
  { value: 5, color: 'red' },
  { value: 1, color: 'white' },
] as const;

export const CHIP_COLORS: Record<ChipColor, { bg: string; ring: string; text: string }> = {
  white: { bg: 'bg-white', ring: 'ring-zinc-300', text: 'text-zinc-900' },
  red: { bg: 'bg-red-500', ring: 'ring-red-700', text: 'text-white' },
  green: { bg: 'bg-emerald-500', ring: 'ring-emerald-700', text: 'text-white' },
  black: { bg: 'bg-zinc-900', ring: 'ring-zinc-700', text: 'text-white' },
  purple: { bg: 'bg-purple-500', ring: 'ring-purple-700', text: 'text-white' },
  orange: { bg: 'bg-orange-500', ring: 'ring-orange-700', text: 'text-white' },
  blue: { bg: 'bg-blue-600', ring: 'ring-blue-800', text: 'text-white' },
};

export interface ChipBreakdown {
  value: number;
  count: number;
  color: ChipColor;
}

export function breakdownChips(chips: number): ChipBreakdown[] {
  if (chips <= 0) return [];
  const result: ChipBreakdown[] = [];
  let remaining = chips;
  for (const denom of CHIP_DENOMINATIONS) {
    if (remaining < denom.value) continue;
    const count = Math.floor(remaining / denom.value);
    if (count > 0) {
      result.push({ value: denom.value, count, color: denom.color });
      remaining -= count * denom.value;
    }
  }
  return result;
}

export function formatChips(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) {
    const k = n / 1000;
    return (k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)) + 'k';
  }
  const m = n / 1_000_000;
  return (m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)) + 'M';
}
