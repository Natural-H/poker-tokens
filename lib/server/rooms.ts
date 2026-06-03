import { generatePlayerId, generateRoomCode } from './ids';
import {
  DEFAULT_BIG_BLIND,
  DEFAULT_SMALL_BLIND,
  DEFAULT_STARTING_CHIPS,
  MAX_PLAYERS,
} from '@/lib/shared/poker';
import type { Player, Room, RoomConfig, RoomSnapshot } from '@/lib/shared/types';

declare global {
  var __pokerRooms: Map<string, Room> | undefined;
  var __pokerLocks: Map<string, Promise<unknown>> | undefined;
}

const rooms: Map<string, Room> = globalThis.__pokerRooms ?? new Map();
if (!globalThis.__pokerRooms) globalThis.__pokerRooms = rooms;

const locks: Map<string, Promise<unknown>> = globalThis.__pokerLocks ?? new Map();
if (!globalThis.__pokerLocks) globalThis.__pokerLocks = locks;

export function getRoom(code: string): Room | null {
  return rooms.get(code) ?? null;
}

export function getRoomOrThrow(code: string): Room {
  const r = rooms.get(code);
  if (!r) throw new RoomError('not_found', 'Room not found');
  return r;
}

export class RoomError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = 'RoomError';
  }
}

export interface CreateRoomInput {
  adminName: string;
  smallBlind: number;
  bigBlind: number;
  startingChips: number;
}

export function createRoom(input: CreateRoomInput): { room: Room; adminId: string } {
  if (input.bigBlind < input.smallBlind) {
    throw new RoomError('invalid_config', 'Big blind must be >= small blind');
  }
  const code = generateRoomCode();
  const adminId = generatePlayerId();
  const now = Date.now();
  const config: RoomConfig = {
    smallBlind: input.smallBlind,
    bigBlind: input.bigBlind,
    startingChips: input.startingChips,
    minPlayers: 2,
    maxPlayers: MAX_PLAYERS,
  };
  const admin: Player = {
    id: adminId,
    name: input.adminName.slice(0, 24),
    seat: 0,
    chips: input.startingChips,
    isAdmin: true,
    isConnected: true,
    lastSeenAt: now,
    pendingJoin: false,
  };
  const room: Room = {
    code,
    createdAt: now,
    status: 'lobby',
    players: [admin],
    config,
    hand: null,
    adminId,
    version: 1,
  };
  rooms.set(code, room);
  return { room, adminId };
}

export interface JoinRoomInput {
  code: string;
  name: string;
  playerId: string;
  startingChips: number;
}

export interface JoinRoomResult {
  player: Player;
  pendingJoin: boolean;
}

export function addPlayer(input: JoinRoomInput): JoinRoomResult {
  const room = getRoomOrThrow(input.code);
  const existing = room.players.find((p) => p.id === input.playerId);
  if (existing) {
    existing.isConnected = true;
    existing.lastSeenAt = Date.now();
    return { player: existing, pendingJoin: existing.pendingJoin };
  }
  const isLobby = room.status === 'lobby';
  if (!isLobby) {
    const seatedCount = room.players.filter((p) => p.seat >= 0).length;
    if (seatedCount >= room.config.maxPlayers) {
      throw new RoomError('room_full', 'Room is full');
    }
  }
  const newPlayer: Player = {
    id: input.playerId,
    name: input.name.slice(0, 24),
    seat: -1,
    chips: input.startingChips,
    isAdmin: false,
    isConnected: true,
    lastSeenAt: Date.now(),
    pendingJoin: !isLobby,
  };
  if (isLobby) {
    const usedSeats = new Set(room.players.map((p) => p.seat).filter((s) => s >= 0));
    let seat = 0;
    while (usedSeats.has(seat)) seat++;
    newPlayer.seat = seat;
  }
  room.players.push(newPlayer);
  room.version++;
  return { player: newPlayer, pendingJoin: newPlayer.pendingJoin };
}

export function removePlayer(code: string, playerId: string): void {
  const room = getRoomOrThrow(code);
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx < 0) return;
  if (playerId === room.adminId) {
    const candidate = room.players.find((p) => p.id !== playerId && p.seat >= 0);
    if (candidate) {
      candidate.isAdmin = true;
      room.adminId = candidate.id;
    }
  }
  room.players.splice(idx, 1);
  if (room.players.length === 0) {
    rooms.delete(code);
    return;
  }
  room.version++;
}

export function bumpVersion(code: string): void {
  const room = getRoomOrThrow(code);
  room.version++;
}

export function snapshot(code: string, playerId: string | null): RoomSnapshot | null {
  const room = rooms.get(code);
  if (!room) return null;
  const me = playerId ? room.players.find((p) => p.id === playerId) ?? null : null;
  return {
    room,
    you: me
      ? { id: me.id, name: me.name, isAdmin: me.isAdmin, seat: me.seat }
      : null,
  };
}

export function withLock<T>(code: string, fn: () => Promise<T> | T): Promise<T> {
  const prev = locks.get(code) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(code, next);
  next
    .finally(() => {
      if (locks.get(code) === next) locks.delete(code);
    })
    .catch(() => {});
  return next;
}

export function _resetForTests(): void {
  rooms.clear();
  locks.clear();
}

export { DEFAULT_BIG_BLIND, DEFAULT_SMALL_BLIND, DEFAULT_STARTING_CHIPS };
