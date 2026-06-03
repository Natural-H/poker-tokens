import { describe, expect, it } from 'vitest';
import { applyAction, getLegalActions, type EngineContext } from '../betting';
import type { HandState, Player } from '@/lib/shared/types';

function player(id: string, seat: number, chips: number): Player {
  return {
    id, name: id, seat, chips,
    isAdmin: false, isConnected: true, lastSeenAt: 0, pendingJoin: false,
  };
}

const seatOrder = [0, 1];

function freshHandPreflop(): HandState {
  return {
    id: 'h1', street: 'preflop',
    dealerSeat: 0, smallBlindSeat: 0, bigBlindSeat: 1,
    turnSeat: 0, currentBet: 10, minRaise: 10,
    pots: [{ amount: 15, eligibleSeats: [0, 1, 2] }],
    bets: { 0: 5, 1: 10 },
    streetBets: { 0: 5, 1: 10 },
    folded: [], allIn: [], acted: [],
    history: [], communityRevealed: 0,
  };
}

describe('postflop toCall uses street-bet (not hand-total)', () => {
  it('player sees correct call amount on the flop after a bet', () => {
    const players = [player('Among', 0, 1000), player('Yeah', 1, 1000)];
    const hand = freshHandPreflop();
    let ctx: EngineContext = { hand, players, bigBlind: 10, seatOrder };

    // preflop: Among calls 5 (to 10), Yeah checks → flop
    let r = applyAction(ctx, 0, { type: 'call' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };

    r = applyAction(ctx, 1, { type: 'check' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    expect(r.hand.street).toBe('flop');
    expect(r.hand.streetBets).toEqual({});

    // flop: Yeah bets 20
    r = applyAction(ctx, 1, { type: 'bet', amount: 20 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    expect(r.hand.currentBet).toBe(20);
    expect(r.hand.streetBets[1]).toBe(20);
    expect(r.hand.bets[1]).toBe(30); // 10 preflop + 20 flop

    // Among's turn. toCall = currentBet(20) - streetBets[0](0) = 20.
    // NOT currentBet(20) - bets[0](10) = 10.
    const legal = getLegalActions(r.hand, players[0], 10);
    expect(legal.canCall).toBe(true);
    expect(legal.callAmount).toBe(20);
    expect(legal.canCheck).toBe(false);
  });

  it('call on the flop deducts the full toCall from chips and updates streetBets', () => {
    const players = [player('Among', 0, 1000), player('Yeah', 1, 1000)];
    const hand = freshHandPreflop();
    let ctx: EngineContext = { hand, players, bigBlind: 10, seatOrder };

    let r = applyAction(ctx, 0, { type: 'call' });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    r = applyAction(ctx, 1, { type: 'check' });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };

    r = applyAction(ctx, 1, { type: 'bet', amount: 20 });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };

    r = applyAction(ctx, 0, { type: 'call' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Among put in 20 (full call), not 10
    expect(players[0].chips).toBe(1000 - 5 - 20); // 975
    expect(r.hand.bets[0]).toBe(30); // 10 preflop + 20 flop
    expect(r.hand.bets[1]).toBe(30); // 10 preflop + 20 flop
    // The call closed the betting round, so we should be on the turn now
    // and streetBets should be reset
    expect(r.hand.street).toBe('turn');
    expect(r.hand.streetBets).toEqual({});
    expect(r.hand.currentBet).toBe(0);
  });

  it('player who matched preflop can CHECK on the flop when no bet is made', () => {
    const players = [player('Among', 0, 1000), player('Yeah', 1, 1000)];
    const hand = freshHandPreflop();
    let ctx: EngineContext = { hand, players, bigBlind: 10, seatOrder };

    let r = applyAction(ctx, 0, { type: 'call' });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    r = applyAction(ctx, 1, { type: 'check' });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };

    // Flop, Among acts first (postflop, left of dealer which is seat 0 in HU means seat 1 = BB).
    // Actually in HU postflop, BB acts first. So Yeah (seat 1) is first.
    // Yeah checks, Among should be able to check too.
    r = applyAction(ctx, 1, { type: 'check' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const flopHand = r.hand;

    const legal = getLegalActions(flopHand, players[0], 10);
    expect(legal.canCheck).toBe(true);
    expect(legal.callAmount).toBe(0);
  });
});

describe('user-reported turn scenario: Among can call Yeah bet on turn', () => {
  it('after matching preflop, Among can call a turn bet (not stuck to raise/fold)', () => {
    const players = [player('Among', 0, 1000), player('Yeah', 1, 1000)];
    const hand = freshHandPreflop();
    let ctx: EngineContext = { hand, players, bigBlind: 10, seatOrder };

    // Preflop: Among call, Yeah check
    let r = applyAction(ctx, 0, { type: 'call' });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    r = applyAction(ctx, 1, { type: 'check' });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };

    // Flop: Yeah bet 20, Among call 20
    r = applyAction(ctx, 1, { type: 'bet', amount: 20 });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    r = applyAction(ctx, 0, { type: 'call' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Now on turn, streetBets reset
    expect(r.hand.street).toBe('turn');
    expect(r.hand.streetBets).toEqual({});
    expect(r.hand.currentBet).toBe(0);
    ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };

    // Turn: Yeah bets 10
    r = applyAction(ctx, 1, { type: 'bet', amount: 10 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.hand.currentBet).toBe(10);
    expect(r.hand.streetBets[1]).toBe(10);
    ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };

    // Among's turn. toCall = currentBet(10) - streetBets[0](0) = 10.
    // Among can call 10 (not stuck to raise/fold).
    const legal = getLegalActions(r.hand, players[0], 10);
    expect(legal.canCall).toBe(true);
    expect(legal.callAmount).toBe(10);
    expect(legal.canCheck).toBe(false);
    expect(legal.canRaise).toBe(true);
    expect(legal.minRaiseTo).toBe(20);

    // Among calls
    r = applyAction(ctx, 0, { type: 'call' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(players[0].chips).toBe(1000 - 5 - 20 - 10); // 965
    expect(r.hand.bets[0]).toBe(40); // 10 + 20 + 10
    // Now on river
    expect(r.hand.street).toBe('river');
  });
});

describe('street progression includes river', () => {
  it('advances preflop → flop → turn → river → showdown, displaying each street', () => {
    const players = [player('Among', 0, 1000), player('Yeah', 1, 1000)];
    const hand = freshHandPreflop();
    let ctx: EngineContext = { hand, players, bigBlind: 10, seatOrder };

    // preflop: call + check
    let r = applyAction(ctx, 0, { type: 'call' });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    r = applyAction(ctx, 1, { type: 'check' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.hand.street).toBe('flop');
    expect(r.hand.communityRevealed).toBe(3);

    // flop: check/check → turn
    ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    r = applyAction(ctx, 1, { type: 'check' });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    r = applyAction(ctx, 0, { type: 'check' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.hand.street).toBe('turn');
    expect(r.hand.communityRevealed).toBe(4);

    // turn: check/check → river
    ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    r = applyAction(ctx, 1, { type: 'check' });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    r = applyAction(ctx, 0, { type: 'check' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.hand.street).toBe('river');
    expect(r.hand.communityRevealed).toBe(5);

    // river: check/check → showdown
    ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    r = applyAction(ctx, 1, { type: 'check' });
    if (r.ok) ctx = { hand: r.hand, players: r.players, bigBlind: 10, seatOrder };
    r = applyAction(ctx, 0, { type: 'check' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.hand.street).toBe('showdown');
    expect(r.hand.turnSeat).toBeNull();
  });
});
