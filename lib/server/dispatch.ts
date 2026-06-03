import type {
  ClientEvent,
  HandState,
  Player,
  PlayerAction,
  Room,
} from '@/lib/shared/types';
import {
  applyAction,
  getLegalActions,
  getPlayer,
  type EngineContext,
} from './engine/betting';
import { postBlinds } from './engine/blinds';
import { firstToAct, getSeatedPlayers } from './engine/dealer';
import { totalPots } from './engine/sidePots';

export class DispatchError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function requirePlayer(room: Room, playerId: string): Player {
  const p = room.players.find((x) => x.id === playerId);
  if (!p) throw new DispatchError('not_in_room', 'Player not in room');
  return p;
}

function requireAdmin(room: Room, playerId: string): void {
  if (room.adminId !== playerId) {
    throw new DispatchError('not_admin', 'Only the admin can do that');
  }
}

function requireSeated(p: Player): void {
  if (p.seat < 0) throw new DispatchError('not_seated', 'Player has no seat');
}

function startHandInternal(room: Room): void {
  const seated = getSeatedPlayers(room).map((s) => s.seat).sort((a, b) => a - b);
  if (seated.length < room.config.minPlayers) {
    throw new DispatchError(
      'not_enough_players',
      `Need at least ${room.config.minPlayers} players to start`,
    );
  }
  for (const seat of seated) {
    if ((room.players.find((p) => p.seat === seat)?.chips ?? 0) <= 0) {
      throw new DispatchError('player_busted', 'A seated player has no chips');
    }
  }
  const dealer = seated[(seated.indexOf(room.hand?.dealerSeat ?? -1) + 1) % seated.length] ?? seated[0];
  const hand: HandState = {
    id: `h_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    street: 'preflop',
    dealerSeat: dealer,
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
  const { errors } = postBlinds(room.players, room.config, hand);
  if (errors.length > 0) {
    throw new DispatchError('start_failed', errors.join('; '));
  }
  room.hand = hand;
  room.status = 'inHand';
  room.version++;
}

function rebuyInternal(
  room: Room,
  targetId: string,
  amount: number,
  mode: 'set' | 'add',
): void {
  if (room.status === 'inHand') {
    throw new DispatchError('hand_active', 'Rebuy allowed only between hands');
  }
  const target = room.players.find((p) => p.id === targetId);
  if (!target) throw new DispatchError('no_player', 'Player not found');
  if (mode === 'set') {
    target.chips = amount;
  } else {
    target.chips += amount;
  }
  room.version++;
}

function promoteAdminInternal(room: Room, targetId: string): void {
  const target = room.players.find((p) => p.id === targetId);
  if (!target) throw new DispatchError('no_player', 'Player not found');
  for (const p of room.players) p.isAdmin = false;
  target.isAdmin = true;
  room.adminId = target.id;
  room.version++;
}

function setConfigInternal(room: Room, partial: Partial<Room['config']>): void {
  if (room.status === 'inHand') {
    throw new DispatchError('hand_active', 'Config can only change between hands');
  }
  if (partial.smallBlind !== undefined) room.config.smallBlind = partial.smallBlind;
  if (partial.bigBlind !== undefined) room.config.bigBlind = partial.bigBlind;
  if (partial.startingChips !== undefined)
    room.config.startingChips = partial.startingChips;
  if (
    room.config.bigBlind < room.config.smallBlind ||
    room.config.smallBlind <= 0
  ) {
    throw new DispatchError('invalid_config', 'BB must be >= SB and both positive');
  }
  room.version++;
}

function approveJoinInternal(room: Room, targetId: string, seat: number): void {
  if (room.status === 'inHand') {
    throw new DispatchError('hand_active', 'Can only approve joins between hands');
  }
  const target = room.players.find((p) => p.id === targetId);
  if (!target) throw new DispatchError('no_player', 'Player not found');
  if (room.players.some((p) => p.seat === seat && p.id !== targetId)) {
    throw new DispatchError('seat_taken', 'Seat is taken');
  }
  target.seat = seat;
  target.pendingJoin = false;
  target.chips = room.config.startingChips;
  room.version++;
}

function rejectJoinInternal(room: Room, targetId: string): void {
  const idx = room.players.findIndex((p) => p.id === targetId);
  if (idx < 0) return;
  room.players.splice(idx, 1);
  room.version++;
}

function kickInternal(room: Room, targetId: string): void {
  if (targetId === room.adminId) {
    throw new DispatchError('cannot_kick_admin', 'Cannot kick the admin');
  }
  const idx = room.players.findIndex((p) => p.id === targetId);
  if (idx < 0) return;
  room.players.splice(idx, 1);
  room.version++;
}

function forceActionInternal(
  room: Room,
  seat: number,
  action: 'fold' | 'check' | 'call',
): void {
  if (!room.hand) throw new DispatchError('no_hand', 'No hand in progress');
  const player = getPlayer(room.players, seat);
  if (!player) throw new DispatchError('no_player', 'Player not found');
  const playerAction: PlayerAction =
    action === 'fold' ? { type: 'fold' } : action === 'check' ? { type: 'check' } : { type: 'call' };
  const seatOrder = room.players
    .filter((p) => p.seat >= 0)
    .map((p) => p.seat)
    .sort((a, b) => a - b);
  const ctx: EngineContext = {
    hand: room.hand,
    players: room.players,
    bigBlind: room.config.bigBlind,
    seatOrder,
  };
  const prevTurn = room.hand.turnSeat;
  if (prevTurn !== seat) {
    room.hand.turnSeat = seat;
  }
  const res = applyAction(ctx, seat, playerAction);
  if (!res.ok) {
    if (prevTurn !== seat) room.hand.turnSeat = prevTurn;
    throw new DispatchError('illegal_action', res.error);
  }
  if (res.hand.street === 'settled' || res.hand.street === 'showdown') {
    if (res.hand.street === 'settled') {
      const allFoldedButOne =
        res.hand.folded.length >= room.players.filter((p) => p.seat >= 0).length - 1;
      if (allFoldedButOne && res.hand.pots.length > 0) {
        const survivor = room.players
          .filter((p) => p.seat >= 0)
          .find((p) => !res.hand.folded.includes(p.seat));
        if (survivor) {
          survivor.chips += totalPots(res.hand.pots);
          res.hand.pots = [];
        }
      }
    }
  }
  if (res.hand.street === 'settled') {
    room.status = 'betweenHands';
  }
  room.version++;
}

export function dispatch(
  room: Room,
  playerId: string,
  event: ClientEvent,
): void {
  const player = requirePlayer(room, playerId);
  switch (event.type) {
    case 'act': {
      if (!room.hand) throw new DispatchError('no_hand', 'No hand in progress');
      requireSeated(player);
      const seatOrder = room.players
        .filter((p) => p.seat >= 0)
        .map((p) => p.seat)
        .sort((a, b) => a - b);
      const ctx: EngineContext = {
        hand: room.hand,
        players: room.players,
        bigBlind: room.config.bigBlind,
        seatOrder,
      };
      const res = applyAction(ctx, player.seat, event.payload.action);
      if (!res.ok) throw new DispatchError('illegal_action', res.error);
      if (res.hand.street === 'settled') {
        const seatedPlayers = room.players.filter((p) => p.seat >= 0);
        const allFoldedButOne =
          res.hand.folded.length >= seatedPlayers.length - 1;
        if (allFoldedButOne) {
          const survivor = seatedPlayers.find(
            (p) => !res.hand.folded.includes(p.seat),
          );
          if (survivor) {
            survivor.chips += totalPots(res.hand.pots);
            res.hand.pots = [];
          }
        }
        room.status = 'betweenHands';
      }
      room.version++;
      return;
    }
    case 'leave': {
      if (room.status === 'inHand' && room.hand) {
        if (player.seat >= 0 && !room.hand.folded.includes(player.seat)) {
          room.hand.folded.push(player.seat);
          if (room.hand.turnSeat === player.seat) {
            const seatOrder = room.players
              .filter((p) => p.seat >= 0)
              .map((p) => p.seat)
              .sort((a, b) => a - b);
            room.hand.turnSeat = firstToAct(
              seatOrder,
              player.seat,
              new Set([...room.hand.folded, ...room.hand.allIn]),
            );
          }
        }
      }
      const idx = room.players.findIndex((p) => p.id === playerId);
      if (idx >= 0) room.players.splice(idx, 1);
      if (playerId === room.adminId) {
        const candidate = room.players.find((p) => p.id !== playerId && p.seat >= 0);
        if (candidate) {
          candidate.isAdmin = true;
          room.adminId = candidate.id;
        }
      }
      room.version++;
      return;
    }
    case 'startHand': {
      requireAdmin(room, playerId);
      startHandInternal(room);
      return;
    }
    case 'endHand': {
      requireAdmin(room, playerId);
      if (!room.hand) throw new DispatchError('no_hand', 'No hand in progress');
      if (room.hand.pots.length === 0) {
        room.status = 'betweenHands';
        room.hand = { ...room.hand, street: 'settled' };
        room.version++;
        return;
      }
      throw new DispatchError(
        'award_pots',
        'Use awardPot to award each pot before ending the hand',
      );
    }
    case 'setConfig': {
      requireAdmin(room, playerId);
      setConfigInternal(room, event.payload);
      return;
    }
    case 'setSeatOrder': {
      requireAdmin(room, playerId);
      if (room.status !== 'lobby') {
        throw new DispatchError('hand_active', 'Seat order changes in lobby only');
      }
      const map = new Map(event.payload.seatOrder.map((id, i) => [id, i]));
      for (const p of room.players) {
        if (p.seat < 0) continue;
        const newSeat = map.get(p.id);
        if (newSeat === undefined) {
          throw new DispatchError('missing_player', 'Seat order missing player');
        }
        p.seat = newSeat;
      }
      room.version++;
      return;
    }
    case 'promoteAdmin': {
      requireAdmin(room, playerId);
      promoteAdminInternal(room, event.payload.playerId);
      return;
    }
    case 'rebuy': {
      requireAdmin(room, playerId);
      rebuyInternal(room, event.payload.playerId, event.payload.amount, event.payload.mode);
      return;
    }
    case 'awardPot': {
      requireAdmin(room, playerId);
      if (!room.hand) throw new DispatchError('no_hand', 'No hand in progress');
      if (room.hand.street !== 'showdown' && room.hand.street !== 'settled') {
        throw new DispatchError('not_showdown', 'Awarding only valid at showdown');
      }
      const { potIdx, seats } = event.payload;
      const pot = room.hand.pots[potIdx];
      if (!pot) throw new DispatchError('bad_pot', 'Pot not found');
      if (seats.length === 0) {
        throw new DispatchError('empty_award', 'Must choose at least one seat');
      }
      for (const s of seats) {
        if (!pot.eligibleSeats.includes(s)) {
          throw new DispatchError('not_eligible', 'Seat is not eligible for this pot');
        }
      }
      const share = Math.floor(pot.amount / seats.length);
      const remainder = pot.amount - share * seats.length;
      for (let s = 0; s < seats.length; s++) {
        const winner = room.players.find((p) => p.seat === seats[s]);
        if (!winner) throw new DispatchError('bad_seat', 'Seat not found');
        winner.chips += share + (s === 0 ? remainder : 0);
      }
      room.hand.pots.splice(potIdx, 1);
      if (room.hand.pots.length === 0) {
        room.hand.street = 'settled';
        room.status = 'betweenHands';
      }
      room.version++;
      return;
    }
    case 'forceAction': {
      requireAdmin(room, playerId);
      forceActionInternal(room, event.payload.seat, event.payload.action);
      return;
    }
    case 'approveJoin': {
      requireAdmin(room, playerId);
      approveJoinInternal(room, event.payload.playerId, event.payload.seat);
      return;
    }
    case 'rejectJoin': {
      requireAdmin(room, playerId);
      rejectJoinInternal(room, event.payload.playerId);
      return;
    }
    case 'kick': {
      requireAdmin(room, playerId);
      kickInternal(room, event.payload.playerId);
      return;
    }
  }
}

export { getLegalActions };
