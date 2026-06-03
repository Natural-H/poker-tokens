import type { Pot } from '@/lib/shared/types';

export interface SidePotInput {
  bets: Record<number, number>;
  folded: number[];
}

export function computePots(input: SidePotInput): Pot[] {
  const { bets, folded } = input;
  const foldedSet = new Set(folded);
  const contributors = Object.entries(bets)
    .filter(([, amt]) => amt > 0)
    .map(([seat, amt]) => ({ seat: Number(seat), amt }))
    .sort((a, b) => a.amt - b.amt);

  if (contributors.length === 0) return [];

  const pots: Pot[] = [];
  let prev = 0;
  for (let i = 0; i < contributors.length; i++) {
    const level = contributors[i].amt;
    if (level <= prev) continue;
    const delta = level - prev;
    const contributorsAtOrAbove = contributors.length - i;
    const amount = delta * contributorsAtOrAbove;
    const eligible = contributors
      .slice(i)
      .map((c) => c.seat)
      .filter((s) => !foldedSet.has(s));
    if (eligible.length > 0 && amount > 0) {
      const last = pots[pots.length - 1];
      const sameEligibility =
        last &&
        last.eligibleSeats.length === eligible.length &&
        last.eligibleSeats.every((s, idx) => s === eligible[idx]);
      if (sameEligibility) {
        last.amount += amount;
      } else {
        pots.push({ amount, eligibleSeats: eligible });
      }
    }
    prev = level;
  }

  return pots;
}

export function totalPots(pots: Pot[]): number {
  return pots.reduce((sum, p) => sum + p.amount, 0);
}
