import { countdown, mins, priceRange } from '../src/food/format';

describe('formatarea', () => {
  it('intervalul de preț', () => {
    expect(priceRange(2200, 5600)).toBe('22–56 lei');
    expect(priceRange(4800, 4800)).toBe('48 lei');
  });
  it('minutele nu coboară sub 1', () => {
    expect(mins(10_000)).toBe(1);
    expect(mins(7.4 * 60_000)).toBe(7);
  });
  it('numărătoarea inversă', () => {
    expect(countdown(65_000)).toBe('1:05');
  });
});
