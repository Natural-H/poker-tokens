import { describe, expect, it } from 'vitest';
import { applyAction, getLegalActions, type EngineContext } from '../betting';
import type { HandState, Player } from '@/lib/shared/types';

function player(id: string, seat: number, chips: number): Player {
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

function makeHand(): HandState {
  return {
    id: 'h1',
    street: 'preflop',
    dealerSeat: 0,
    smallBlindSeat: 1,
    bigBlindSeat: 2,
    turnSeat: 0,
    currentBet: 10,
    minRaise: 10,
    pots: [{ amount: 15, eligibleSeats: [0, 1, 2] }],
    bets: { 1: 5, 2: 10 },
    streetBets: { 1: 5, 2: 10 },
    folded: [],
    allIn: [],
    acted: [],
    history: [],
    communityRevealed: 0,
  };
}

function makeCtx(hand: HandState, players: Player[]): EngineContext {
  return { hand, players, bigBlind: 10, seatOrder: players.map((p) => p.seat) };
}

describe('betting engine — preflop', () => {
  it('rejects action when not your turn', () => {
    const players = [player('a', 0, 1000), player('b', 1, 1000), player('c', 2, 990)];
    const hand = makeHand();
    const res = applyAction(makeCtx(hand, players), 1, { type: 'call' });
    expect(res.ok).toBe(false);
  });

  it('folds and advances turn to next player', () => {
    const players = [player('a', 0, 1000), player('b', 1, 995), player('c', 2, 990)];
    const hand = makeHand();
    const res = applyAction(makeCtx(hand, players), 0, { type: 'fold' });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.hand.turnSeat).toBe(1);
    expect(res.hand.folded).toContain(0);
  });

  it('calls and advances turn', () => {
    const players = [player('a', 0, 1000), player('b', 1, 995), player('c', 2, 990)];
    const hand = makeHand();
    const res = applyAction(makeCtx(hand, players), 0, { type: 'call' });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(players[0].chips).toBe(990);
    expect(res.hand.bets[0]).toBe(10);
    expect(res.hand.turnSeat).toBe(1);
  });

  it('check is rejected when there is a bet to call', () => {
    const players = [player('a', 0, 1000), player('b', 1, 995), player('c', 2, 990)];
    const hand = makeHand();
    const res = applyAction(makeCtx(hand, players), 0, { type: 'check' });
    expect(res.ok).toBe(false);
  });

  it('raises to a legal amount and re-opens action', () => {
    const players = [player('a', 0, 1000), player('b', 1, 995), player('c', 2, 990)];
    const hand = makeHand();
    const res = applyAction(makeCtx(hand, players), 0, { type: 'raise', amount: 30 });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.hand.currentBet).toBe(30);
    expect(res.hand.minRaise).toBe(20);
    expect(res.hand.acted).toEqual([0]);
    expect(res.hand.turnSeat).toBe(1);
  });

  it('rejects raise below minimum legal', () => {
    const players = [player('a', 0, 1000), player('b', 1, 995), player('c', 2, 990)];
    const hand = makeHand();
    const res = applyAction(makeCtx(hand, players), 0, { type: 'raise', amount: 15 });
    expect(res.ok).toBe(false);
  });

  it('allows all-in raise for less than min increment without re-opening', () => {
    const players = [player('a', 0, 15), player('b', 1, 995), player('c', 2, 990)];
    const hand = makeHand();
    const res = applyAction(makeCtx(hand, players), 0, { type: 'allIn' });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(players[0].chips).toBe(0);
    expect(res.hand.bets[0]).toBe(15);
    expect(res.hand.currentBet).toBe(15);
    expect(res.hand.allIn).toContain(0);
    expect(res.hand.minRaise).toBe(10);
  });

  it('full all-in raise does increase min raise', () => {
    const players = [player('a', 0, 50), player('b', 1, 995), player('c', 2, 990)];
    const hand = makeHand();
    const res = applyAction(makeCtx(hand, players), 0, { type: 'allIn' });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.hand.bets[0]).toBe(50);
    expect(res.hand.currentBet).toBe(50);
    expect(res.hand.minRaise).toBe(40);
  });

  it('full round: all call → advance street and set flop turn', () => {
    const players = [player('a', 0, 990), player('b', 1, 990), player('c', 2, 990)];
    const hand = makeHand();
    hand.turnSeat = 0;
    let ctx = makeCtx(hand, players);
    let res = applyAction(ctx, 0, { type: 'call' });
    expect(res.ok).toBe(true);
    if (res.ok) ctx = { ...ctx, hand: res.hand, players: res.players };
    res = applyAction(ctx, 1, { type: 'call' });
    expect(res.ok).toBe(true);
    if (res.ok) ctx = { ...ctx, hand: res.hand, players: res.players };
    res = applyAction(ctx, 2, { type: 'check' });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.hand.street).toBe('flop');
    expect(res.hand.communityRevealed).toBe(3);
    expect(res.hand.currentBet).toBe(0);
    expect(res.hand.minRaise).toBe(0);
    expect(res.hand.turnSeat).toBe(1);
  });

  it('last player standing ends hand in settled state', () => {
    const players = [player('a', 0, 1000), player('b', 1, 995), player('c', 2, 990)];
    const hand = makeHand();
    hand.turnSeat = 0;
    let ctx = makeCtx(hand, players);
    let res = applyAction(ctx, 0, { type: 'fold' });
    if (res.ok) ctx = { ...ctx, hand: res.hand, players: res.players };
    res = applyAction(ctx, 1, { type: 'fold' });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.hand.street).toBe('settled');
    expect(res.hand.turnSeat).toBeNull();
  });
});

describe('getLegalActions', () => {
  it('exposes check/call/bet/raise/fold/allIn correctly preflop with bet to call', () => {
    const players = [player('a', 0, 1000)];
    const hand = makeHand();
    const actions = getLegalActions(hand, players[0], 10);
    expect(actions.canCheck).toBe(false);
    expect(actions.canCall).toBe(true);
    expect(actions.callAmount).toBe(10);
    expect(actions.canBet).toBe(false);
    expect(actions.canRaise).toBe(true);
    expect(actions.canFold).toBe(true);
    expect(actions.canAllIn).toBe(true);
  });

  it('exposes check postflop when no bet', () => {
    const players = [player('a', 0, 1000)];
    const hand = makeHand();
    hand.street = 'flop';
    hand.currentBet = 0;
    hand.bets[0] = 0;
    hand.streetBets[0] = 0;
    const actions = getLegalActions(hand, players[0], 10);
    expect(actions.canCheck).toBe(true);
    expect(actions.canBet).toBe(true);
    expect(actions.canRaise).toBe(false);
  });
});
