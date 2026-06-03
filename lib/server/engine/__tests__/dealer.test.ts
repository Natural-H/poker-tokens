import { describe, expect, it } from 'vitest';
import {
  firstToAct,
  getSeatedPlayers,
  nextSeat,
  rotateDealerButton,
} from '../dealer';
import type { Player } from '@/lib/shared/types';

function p(id: string, seat: number, chips = 1000): Player {
  return {
    id,
    name: id,
    seat,
    chips,
    isAdmin: false,
    isConnected: true,
    lastSeenAt: 0,
    pendingJoin: false,
  };
}

describe('dealer', () => {
  it('rotates the button left by one seat', () => {
    expect(rotateDealerButton([0, 1, 2, 3], 1)).toBe(2);
    expect(rotateDealerButton([0, 1, 2, 3], 3)).toBe(0);
  });

  it('picks last seat when starting from null', () => {
    expect(rotateDealerButton([0, 1, 2], null)).toBe(2);
  });

  it('firstToAct returns the next non-skipped seat', () => {
    expect(firstToAct([0, 1, 2, 3], 1, new Set([2]))).toBe(3);
    expect(firstToAct([0, 1, 2, 3], 3, new Set([0, 1, 2]))).toBe(3);
  });

  it('firstToAct wraps around', () => {
    expect(firstToAct([0, 1, 2], 2, new Set())).toBe(0);
  });

  it('nextSeat walks forward', () => {
    expect(nextSeat([0, 1, 2, 3], 1)).toBe(2);
    expect(nextSeat([0, 1, 2, 3], 3)).toBe(0);
  });

  it('getSeatedPlayers returns sorted by seat', () => {
    const players = [p('c', 2), p('a', 0), p('b', 1)];
    const seats = getSeatedPlayers({ players, config: {} } as never);
    expect(seats.map((s) => s.seat)).toEqual([0, 1, 2]);
  });
});
