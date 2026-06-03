import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { withLock, _resetForTests, RoomError } from '../rooms';

describe('withLock', () => {
  beforeEach(() => {
    _resetForTests();
  });

  afterEach(() => {
    _resetForTests();
  });

  it('serializes operations on the same code', async () => {
    const log: number[] = [];
    const a = withLock('X', async () => {
      await new Promise((r) => setTimeout(r, 20));
      log.push(1);
      return 'a';
    });
    const b = withLock('X', async () => {
      log.push(2);
      return 'b';
    });
    await Promise.all([a, b]);
    expect(log).toEqual([1, 2]);
  });

  it('propagates errors to the caller', async () => {
    await expect(
      withLock('X', () => {
        throw new RoomError('test', 'nope');
      }),
    ).rejects.toThrow('nope');
  });

  it('does not leak unhandled rejections when fn throws', async () => {
    const unhandled: unknown[] = [];
    const handler = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', handler);

    try {
      const p = withLock('X', () => {
        throw new Error('boom');
      });
      await expect(p).rejects.toThrow('boom');
      // give the microtask queue a chance to process
      await new Promise((r) => setTimeout(r, 10));
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', handler);
    }
  });

  it('runs subsequent ops even if a prior one failed', async () => {
    const order: string[] = [];
    const a = withLock('X', () => {
      order.push('a-start');
      throw new Error('a fails');
    }).catch(() => order.push('a-caught'));
    const b = withLock('X', () => {
      order.push('b');
    });
    await Promise.all([a, b]);
    expect(order).toContain('a-start');
    expect(order).toContain('a-caught');
    expect(order).toContain('b');
    expect(order[0]).toBe('a-start');
  });
});
