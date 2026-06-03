import { describe, expect, it } from 'vitest';
import { postBlinds } from '../blinds';
import type { HandState, Player, RoomConfig } from '@/lib/shared/types';

function makePlayer(id: string, seat: number, chips: number): Player {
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

const config: RoomConfig = {
  smallBlind: 5,
  bigBlind: 10,
  startingChips: 1000,
  minPlayers: 2,
  maxPlayers: 10,
};

function makeHand(dealerSeat: number): HandState {
  return {
    id: 'h1',
    street: 'preflop',
    dealerSeat,
    smallBlindSeat: -1,
    bigBlindSeat: -1,
    turnSeat: null,
    currentBet: 0,
    minRaise: 0,
    pots: [],
    bets: {},
    streetBets: {},
    folded: [],
    allIn: [],
    acted: [],
    history: [],
    communityRevealed: 0,
  };
}

describe('postBlinds', () => {
  it('posts SB and BB and sets turn to first left of BB', () => {
    const players = [
      makePlayer('a', 0, 1000),
      makePlayer('b', 1, 1000),
      makePlayer('c', 2, 1000),
    ];
    const hand = makeHand(0);
    const { hand: out, errors } = postBlinds(players, config, hand);
    expect(errors).toEqual([]);
    expect(out.smallBlindSeat).toBe(1);
    expect(out.bigBlindSeat).toBe(2);
    expect(players[0].chips).toBe(1000);
    expect(players[1].chips).toBe(995);
    expect(players[2].chips).toBe(990);
    expect(out.bets).toEqual({ 1: 5, 2: 10 });
    expect(out.currentBet).toBe(10);
    expect(out.minRaise).toBe(10);
    expect(out.turnSeat).toBe(0);
  });

  it('deals an all-in for SB if they have less than SB', () => {
    const players = [
      makePlayer('a', 0, 1000),
      makePlayer('b', 1, 3),
      makePlayer('c', 2, 1000),
    ];
    const hand = makeHand(0);
    const { hand: out, errors } = postBlinds(players, config, hand);
    expect(errors).toEqual([]);
    expect(players[1].chips).toBe(0);
    expect(out.bets[1]).toBe(3);
    expect(out.allIn).toContain(1);
    expect(out.turnSeat).toBe(0);
  });

  it('rejects hand with fewer than 2 players', () => {
    const players = [makePlayer('a', 0, 1000)];
    const hand = makeHand(0);
    const { errors } = postBlinds(players, config, hand);
    expect(errors.length).toBeGreaterThan(0);
  });
});
