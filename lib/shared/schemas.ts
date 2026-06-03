import { z } from 'zod';

export const PlayerActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('check') }),
  z.object({ type: z.literal('call') }),
  z.object({ type: z.literal('bet'), amount: z.number().int().positive() }),
  z.object({ type: z.literal('raise'), amount: z.number().int().positive() }),
  z.object({ type: z.literal('fold') }),
  z.object({ type: z.literal('allIn') }),
]);

export const CreateRoomSchema = z.object({
  name: z.string().min(1).max(24),
  smallBlind: z.number().int().positive().max(1_000_000),
  bigBlind: z.number().int().positive().max(1_000_000),
  startingChips: z.number().int().positive().max(100_000_000),
});

export const JoinRoomSchema = z.object({
  name: z.string().min(1).max(24),
});

export const ClientEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('act'), payload: z.object({ action: PlayerActionSchema }) }),
  z.object({ type: z.literal('leave') }),
  z.object({ type: z.literal('startHand') }),
  z.object({ type: z.literal('endHand') }),
  z.object({
    type: z.literal('setConfig'),
    payload: z.object({
      smallBlind: z.number().int().positive().optional(),
      bigBlind: z.number().int().positive().optional(),
      startingChips: z.number().int().positive().optional(),
    }),
  }),
  z.object({
    type: z.literal('setSeatOrder'),
    payload: z.object({ seatOrder: z.array(z.string()) }),
  }),
  z.object({
    type: z.literal('promoteAdmin'),
    payload: z.object({ playerId: z.string() }),
  }),
  z.object({
    type: z.literal('rebuy'),
    payload: z.object({
      playerId: z.string(),
      amount: z.number().int().nonnegative(),
      mode: z.enum(['set', 'add']),
    }),
  }),
  z.object({
    type: z.literal('awardPot'),
    payload: z.object({ potIdx: z.number().int().nonnegative(), seats: z.array(z.number().int()) }),
  }),
  z.object({
    type: z.literal('forceAction'),
    payload: z.object({
      seat: z.number().int(),
      action: z.enum(['fold', 'check', 'call']),
    }),
  }),
  z.object({
    type: z.literal('approveJoin'),
    payload: z.object({ playerId: z.string(), seat: z.number().int() }),
  }),
  z.object({
    type: z.literal('rejectJoin'),
    payload: z.object({ playerId: z.string() }),
  }),
  z.object({
    type: z.literal('kick'),
    payload: z.object({ playerId: z.string() }),
  }),
]);
