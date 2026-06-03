import type { Player, Room } from '@/lib/shared/types';

export interface SeatInfo {
  seat: number;
  playerId: string;
  player: Player;
}

export function getSeatedPlayers(room: Room): SeatInfo[] {
  return room.players
    .filter((p) => p.seat >= 0 && p.chips > 0 || p.seat >= 0)
    .map((p) => ({ seat: p.seat, playerId: p.id, player: p }))
    .sort((a, b) => a.seat - b.seat);
}

export function isActive(player: Player): boolean {
  return player.chips > 0;
}

export function nextSeat(seatOrder: number[], current: number): number | null {
  if (seatOrder.length === 0) return null;
  const idx = seatOrder.indexOf(current);
  if (idx < 0) return null;
  for (let i = 1; i <= seatOrder.length; i++) {
    const next = seatOrder[(idx + i) % seatOrder.length];
    if (next !== current) return next;
  }
  return null;
}

export function rotateDealerButton(
  seatOrder: number[],
  currentDealer: number | null,
): number {
  if (seatOrder.length === 0) throw new Error('No seats');
  if (currentDealer === null) {
    return seatOrder[seatOrder.length - 1];
  }
  const idx = seatOrder.indexOf(currentDealer);
  if (idx < 0) return seatOrder[0];
  return seatOrder[(idx + 1) % seatOrder.length];
}

export function firstToAct(
  seatOrder: number[],
  fromSeat: number,
  skipSeats: Set<number>,
): number | null {
  if (seatOrder.length === 0) return null;
  const idx = seatOrder.indexOf(fromSeat);
  if (idx < 0) return seatOrder[0];
  for (let i = 1; i <= seatOrder.length; i++) {
    const s = seatOrder[(idx + i) % seatOrder.length];
    if (!skipSeats.has(s)) return s;
  }
  return null;
}
