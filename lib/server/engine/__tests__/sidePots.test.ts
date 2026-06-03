import { describe, expect, it } from 'vitest';
import { computePots, totalPots } from '../sidePots';

describe('computePots', () => {
  it('returns empty for no contributions', () => {
    expect(computePots({ bets: {}, folded: [] })).toEqual([]);
  });

  it('makes a single pot when everyone matches', () => {
    const pots = computePots({ bets: { 0: 100, 1: 100, 2: 100 }, folded: [] });
    expect(pots).toEqual([{ amount: 300, eligibleSeats: [0, 1, 2] }]);
  });

  it('builds one side pot when one player is all-in for less', () => {
    const pots = computePots({ bets: { 0: 50, 1: 200, 2: 200 }, folded: [] });
    expect(pots).toEqual([
      { amount: 150, eligibleSeats: [0, 1, 2] },
      { amount: 300, eligibleSeats: [1, 2] },
    ]);
    expect(totalPots(pots)).toBe(450);
  });

  it('handles two players all-in at different levels', () => {
    const pots = computePots({ bets: { 0: 30, 1: 80, 2: 200 }, folded: [] });
    expect(pots).toEqual([
      { amount: 90, eligibleSeats: [0, 1, 2] },
      { amount: 100, eligibleSeats: [1, 2] },
      { amount: 120, eligibleSeats: [2] },
    ]);
    expect(totalPots(pots)).toBe(310);
  });

  it('excludes folded players from eligibility but counts their chips', () => {
    const pots = computePots({ bets: { 0: 100, 1: 200, 2: 50 }, folded: [0] });
    expect(pots).toEqual([
      { amount: 150, eligibleSeats: [2, 1] },
      { amount: 200, eligibleSeats: [1] },
    ]);
    expect(totalPots(pots)).toBe(350);
  });

  it('orders eligible seats by their position in sort', () => {
    const pots = computePots({ bets: { 5: 50, 2: 50, 8: 50 }, folded: [] });
    expect(pots).toEqual([{ amount: 150, eligibleSeats: [2, 5, 8] }]);
  });

  it('handles a player with zero bet (posted blind, then folded preflop)', () => {
    const pots = computePots({ bets: { 0: 5, 1: 0 }, folded: [1] });
    expect(pots).toEqual([{ amount: 5, eligibleSeats: [0] }]);
  });
});
