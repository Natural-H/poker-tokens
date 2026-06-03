import { describe, expect, it } from 'vitest';
import { formatChips, breakdownChips } from '../chips';

describe('chip format', () => {
  it('formats small numbers plainly', () => {
    expect(formatChips(0)).toBe('0');
    expect(formatChips(1)).toBe('1');
    expect(formatChips(999)).toBe('999');
  });

  it('formats thousands with k suffix', () => {
    expect(formatChips(1000)).toBe('1k');
    expect(formatChips(1500)).toBe('1.5k');
    expect(formatChips(12345)).toBe('12.3k');
    expect(formatChips(10_000)).toBe('10k');
  });

  it('formats millions with M suffix', () => {
    expect(formatChips(1_000_000)).toBe('1M');
    expect(formatChips(2_500_000)).toBe('2.5M');
  });
});

describe('chip breakdown', () => {
  it('returns empty for zero', () => {
    expect(breakdownChips(0)).toEqual([]);
  });

  it('breaks down into largest-first denominations', () => {
    const b = breakdownChips(5126);
    expect(b).toEqual([
      { value: 5000, count: 1, color: 'blue' },
      { value: 100, count: 1, color: 'black' },
      { value: 25, count: 1, color: 'green' },
      { value: 1, count: 1, color: 'white' },
    ]);
  });

  it('uses multiple of one denom when it covers the total', () => {
    const b = breakdownChips(3000);
    expect(b).toEqual([
      { value: 1000, count: 3, color: 'orange' },
    ]);
  });

  it('handles exact denominations', () => {
    const b = breakdownChips(5000);
    expect(b).toEqual([{ value: 5000, count: 1, color: 'blue' }]);
  });
});
