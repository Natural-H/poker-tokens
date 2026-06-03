import type { HandState, Player, PlayerAction } from '@/lib/shared/types';
import { firstToAct } from './dealer';
import { computePots } from './sidePots';

export interface EngineContext {
  hand: HandState;
  players: Player[];
  bigBlind: number;
  seatOrder: number[];
}

export type EngineResult =
  | { ok: true; hand: HandState; players: Player[]; streetAdvanced: boolean }
  | { ok: false; error: string };

export function getPlayer(players: Player[], seat: number): Player | null {
  return players.find((p) => p.seat === seat) ?? null;
}

function putInChips(
  hand: HandState,
  player: Player,
  amount: number,
): number {
  const actual = Math.min(amount, player.chips);
  player.chips -= actual;
  hand.bets[player.seat] = (hand.bets[player.seat] ?? 0) + actual;
  hand.streetBets[player.seat] = (hand.streetBets[player.seat] ?? 0) + actual;
  return actual;
}

function recomputePots(hand: HandState): void {
  hand.pots = computePots({ bets: hand.bets, folded: hand.folded });
}

function isBettingRoundComplete(hand: HandState, seatOrder: number[]): boolean {
  const folded = new Set(hand.folded);
  const allIn = new Set(hand.allIn);
  const active = seatOrder.filter((s) => !folded.has(s) && !allIn.has(s));
  if (active.length === 0) return true;
  if (active.length === 1) {
    return hand.acted.includes(active[0]);
  }
  const acted = new Set(hand.acted);
  for (const s of active) {
    if (!acted.has(s)) return false;
    if ((hand.streetBets[s] ?? 0) < hand.currentBet) return false;
  }
  return true;
}

function advanceStreet(hand: HandState, seatOrder: number[]): boolean {
  const foldedCount = hand.folded.length;
  const stillIn = seatOrder.length - foldedCount;
  if (stillIn <= 1) {
    hand.street = 'settled';
    hand.turnSeat = null;
    return true;
  }
  if (hand.street === 'river') {
    hand.street = 'showdown';
    hand.turnSeat = null;
    return true;
  }
  const nextCommunity =
    hand.communityRevealed === 0
      ? 3
      : hand.communityRevealed === 3
        ? 4
        : 5;
  hand.communityRevealed = nextCommunity as 0 | 3 | 4 | 5;
  hand.street =
    nextCommunity === 3 ? 'flop' : nextCommunity === 4 ? 'turn' : 'river';
  hand.currentBet = 0;
  hand.minRaise = 0;
  hand.acted = [];
  hand.streetBets = {};
  const dealer = hand.dealerSeat;
  const skip = new Set([...hand.folded, ...hand.allIn]);
  hand.turnSeat = firstToAct(seatOrder, dealer, skip);
  return true;
}

function nextActiveSeat(
  hand: HandState,
  seatOrder: number[],
): number | null {
  if (hand.turnSeat === null) return null;
  const skip = new Set([...hand.folded, ...hand.allIn]);
  return firstToAct(seatOrder, hand.turnSeat, skip);
}

export function applyAction(
  ctx: EngineContext,
  seat: number,
  action: PlayerAction,
): EngineResult {
  const { hand, players, seatOrder, bigBlind } = ctx;
  const player = getPlayer(players, seat);
  if (!player) return { ok: false, error: 'Player not found' };
  if (hand.turnSeat !== seat) return { ok: false, error: 'Not your turn' };
  if (hand.folded.includes(seat)) return { ok: false, error: 'Already folded' };
  if (hand.allIn.includes(seat)) return { ok: false, error: 'Already all-in' };
  if (player.chips <= 0) return { ok: false, error: 'No chips' };

  const prev = hand.streetBets[seat] ?? 0;
  let actualPutIn = 0;
  let streetAdvanced = false;

  switch (action.type) {
    case 'check': {
      if (prev !== hand.currentBet)
        return { ok: false, error: 'Cannot check: there is a bet to match' };
      actualPutIn = 0;
      if (!hand.acted.includes(seat)) hand.acted.push(seat);
      break;
    }
    case 'call': {
      const need = hand.currentBet - prev;
      if (need <= 0) return { ok: false, error: 'Nothing to call' };
      actualPutIn = putInChips(hand, player, need);
      if (!hand.acted.includes(seat)) hand.acted.push(seat);
      break;
    }
    case 'bet': {
      if (hand.currentBet !== 0)
        return { ok: false, error: 'Cannot bet: there is already a bet' };
      if (hand.street === 'preflop')
        return { ok: false, error: 'Cannot bet preflop: use raise' };
      if (action.amount < bigBlind)
        return { ok: false, error: `Bet must be at least big blind (${bigBlind})` };
      if (action.amount > player.chips)
        return { ok: false, error: 'Not enough chips; use allIn' };
      actualPutIn = putInChips(hand, player, action.amount);
      hand.currentBet = action.amount;
      hand.minRaise = action.amount;
      hand.acted = [seat];
      break;
    }
    case 'raise': {
      if (hand.currentBet === 0)
        return { ok: false, error: 'Cannot raise: no bet to raise' };
      if (action.amount <= hand.currentBet)
        return { ok: false, error: 'Raise must exceed current bet' };
      const isAllIn = action.amount >= prev + player.chips;
      const minLegal = hand.currentBet + hand.minRaise;
      if (!isAllIn && action.amount < minLegal)
        return {
          ok: false,
          error: `Min raise to ${minLegal}`,
        };
      if (action.amount > prev + player.chips)
        return { ok: false, error: 'Not enough chips; use allIn' };
      const raiseIncrement = action.amount - hand.currentBet;
      actualPutIn = putInChips(hand, player, action.amount - prev);
      hand.currentBet = action.amount;
      if (raiseIncrement >= hand.minRaise) {
        hand.minRaise = raiseIncrement;
      }
      hand.acted = [seat];
      break;
    }
    case 'fold': {
      hand.folded.push(seat);
      actualPutIn = 0;
      if (!hand.acted.includes(seat)) hand.acted.push(seat);
      break;
    }
    case 'allIn': {
      const toCall = hand.currentBet - prev;
      const chipsBefore = player.chips;
      const isShortAllIn = chipsBefore <= toCall;
      actualPutIn = putInChips(hand, player, chipsBefore);
      if (isShortAllIn) {
        if (!hand.acted.includes(seat)) hand.acted.push(seat);
      } else {
        const newTotal = prev + actualPutIn;
        if (hand.currentBet === 0) {
          hand.currentBet = newTotal;
          hand.minRaise = newTotal;
        } else if (newTotal > hand.currentBet) {
          const increment = newTotal - hand.currentBet;
          const couldHaveMadeFullRaise =
            chipsBefore >= hand.currentBet + hand.minRaise;
          if (increment >= hand.minRaise && couldHaveMadeFullRaise) {
            hand.minRaise = increment;
          }
          hand.currentBet = newTotal;
        }
        hand.acted = [seat];
      }
      break;
    }
  }

  if (player.chips === 0 && !hand.allIn.includes(seat)) {
    hand.allIn.push(seat);
  }

  hand.history.push({
    seat,
    playerId: player.id,
    action,
    at: Date.now(),
  });

  recomputePots(hand);

  const foldedCount = hand.folded.length;
  const stillIn = seatOrder.length - foldedCount;
  if (stillIn <= 1) {
    hand.street = 'settled';
    hand.turnSeat = null;
    streetAdvanced = true;
  } else if (action.type !== 'fold' && isBettingRoundComplete(hand, seatOrder)) {
    advanceStreet(hand, seatOrder);
    streetAdvanced = true;
  } else if (action.type === 'fold' && isBettingRoundComplete(hand, seatOrder)) {
    advanceStreet(hand, seatOrder);
    streetAdvanced = true;
  } else {
    hand.turnSeat = nextActiveSeat(hand, seatOrder);
  }

  return { ok: true, hand, players, streetAdvanced };
}

export interface LegalActions {
  canCheck: boolean;
  canCall: boolean;
  callAmount: number;
  canBet: boolean;
  minBet: number;
  canRaise: boolean;
  minRaiseTo: number;
  canFold: boolean;
  canAllIn: boolean;
  allInAmount: number;
}

export function getLegalActions(
  hand: HandState,
  player: Player,
  bigBlind: number,
): LegalActions {
  const seat = player.seat;
  const prev = hand.streetBets[seat] ?? 0;
  const toCall = hand.currentBet - prev;
  const inStreet = hand.street;

  const canCheck = toCall === 0 && player.chips > 0;
  const canCall = toCall > 0 && player.chips > 0;
  const callAmount = Math.min(toCall, player.chips);
  const canBet =
    hand.currentBet === 0 && inStreet !== 'preflop' && player.chips > 0;
  const minBet = bigBlind;
  const canRaise = hand.currentBet > 0 && player.chips > 0;
  const minRaiseTo = hand.currentBet + hand.minRaise;
  const canAllIn = player.chips > 0;
  const allInAmount = player.chips;

  return {
    canCheck,
    canCall,
    callAmount,
    canBet,
    minBet,
    canRaise,
    minRaiseTo,
    canFold: true,
    canAllIn,
    allInAmount,
  };
}
