import type { HandState, Player, Room, RoomConfig } from '@/lib/shared/types';
import { firstToAct, getSeatedPlayers } from './dealer';
import { computePots } from './sidePots';

export interface BlindsResult {
  hand: HandState;
  errors: string[];
}

export function postBlinds(
  players: Player[],
  config: RoomConfig,
  hand: HandState,
): BlindsResult {
  const errors: string[] = [];
  const seats = getSeatedPlayers({ players, config } as unknown as Room)
    .map((s) => s.seat)
    .sort((a, b) => a - b);

  if (seats.length < 2) {
    return { hand, errors: ['Need at least 2 seated players to start a hand'] };
  }

  const dealerIdx = seats.indexOf(hand.dealerSeat);
  if (dealerIdx < 0) {
    return { hand, errors: ['Dealer seat not in seated players'] };
  }

  const headsUp = seats.length === 2;
  const sbSeat = headsUp
    ? hand.dealerSeat
    : seats[(dealerIdx + 1) % seats.length];
  const bbSeat = seats[(dealerIdx + (headsUp ? 1 : 2)) % seats.length];

  const sbPlayer = players.find((p) => p.seat === sbSeat);
  const bbPlayer = players.find((p) => p.seat === bbSeat);

  if (!sbPlayer || !bbPlayer) {
    return { hand, errors: ['SB or BB player not found'] };
  }

  const sbAmount = Math.min(config.smallBlind, sbPlayer.chips);
  const bbAmount = Math.min(config.bigBlind, bbPlayer.chips);

  sbPlayer.chips -= sbAmount;
  bbPlayer.chips -= bbAmount;

  hand.smallBlindSeat = sbSeat;
  hand.bigBlindSeat = bbSeat;
  hand.bets[sbSeat] = sbAmount;
  hand.bets[bbSeat] = bbAmount;
  hand.streetBets[sbSeat] = sbAmount;
  hand.streetBets[bbSeat] = bbAmount;
  hand.currentBet = bbAmount;
  hand.minRaise = config.bigBlind;
  hand.pots = computePots({ bets: hand.bets, folded: hand.folded });

  if (sbPlayer.chips === 0) hand.allIn.push(sbSeat);
  if (bbPlayer.chips === 0) hand.allIn.push(bbSeat);

  const firstActor = firstToAct(seats, bbSeat, new Set([...hand.folded, ...hand.allIn]));
  hand.turnSeat = firstActor ?? null;
  hand.communityRevealed = 0;
  hand.street = 'preflop';

  return { hand, errors };
}
