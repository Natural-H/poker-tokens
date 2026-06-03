export type Street =
  | 'preflop'
  | 'flop'
  | 'turn'
  | 'river'
  | 'showdown'
  | 'settled';

export const STREETS: readonly Street[] = [
  'preflop',
  'flop',
  'turn',
  'river',
  'showdown',
  'settled',
] as const;

export const BETTING_STREETS: readonly Street[] = [
  'preflop',
  'flop',
  'turn',
  'river',
] as const;

export type PlayerAction =
  | { type: 'check' }
  | { type: 'call' }
  | { type: 'bet'; amount: number }
  | { type: 'raise'; amount: number }
  | { type: 'fold' }
  | { type: 'allIn' };

export type AdminEvent =
  | { type: 'startHand' }
  | { type: 'endHand' }
  | { type: 'setConfig'; payload: Partial<RoomConfig> }
  | {
      type: 'setSeatOrder';
      payload: { seatOrder: string[] };
    }
  | { type: 'promoteAdmin'; payload: { playerId: string } }
  | { type: 'rebuy'; payload: { playerId: string; amount: number; mode: 'set' | 'add' } }
  | {
      type: 'awardPot';
      payload: { potIdx: number; seats: number[] };
    }
  | {
      type: 'forceAction';
      payload: { seat: number; action: 'fold' | 'check' | 'call' };
    }
  | { type: 'approveJoin'; payload: { playerId: string; seat: number } }
  | { type: 'rejectJoin'; payload: { playerId: string } }
  | { type: 'kick'; payload: { playerId: string } };

export type ClientEvent =
  | { type: 'act'; payload: { action: PlayerAction } }
  | { type: 'leave' }
  | AdminEvent;

export interface Pot {
  amount: number;
  eligibleSeats: number[];
}

export interface HandState {
  id: string;
  street: Street;
  dealerSeat: number;
  smallBlindSeat: number;
  bigBlindSeat: number;
  turnSeat: number | null;
  currentBet: number;
  minRaise: number;
  pots: Pot[];
  bets: Record<number, number>;
  streetBets: Record<number, number>;
  folded: number[];
  allIn: number[];
  acted: number[];
  history: HandHistoryEntry[];
  communityRevealed: 0 | 3 | 4 | 5;
}

export interface HandHistoryEntry {
  seat: number;
  playerId: string;
  action: PlayerAction;
  at: number;
}

export interface Player {
  id: string;
  name: string;
  seat: number;
  chips: number;
  isAdmin: boolean;
  isConnected: boolean;
  lastSeenAt: number;
  pendingJoin: boolean;
}

export interface RoomConfig {
  smallBlind: number;
  bigBlind: number;
  startingChips: number;
  minPlayers: 2;
  maxPlayers: 10;
}

export type RoomStatus = 'lobby' | 'inHand' | 'betweenHands';

export interface Room {
  code: string;
  createdAt: number;
  status: RoomStatus;
  players: Player[];
  config: RoomConfig;
  hand: HandState | null;
  adminId: string;
  version: number;
}

export interface RoomSnapshot {
  room: Room;
  you: PlayerSnapshot | null;
}

export interface PlayerSnapshot {
  id: string;
  name: string;
  isAdmin: boolean;
  seat: number;
}

export type ChipColor =
  | 'white'
  | 'red'
  | 'green'
  | 'black'
  | 'purple'
  | 'orange'
  | 'blue';

export interface ChipDenomination {
  value: number;
  color: ChipColor;
}
