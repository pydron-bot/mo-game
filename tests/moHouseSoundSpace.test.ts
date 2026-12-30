import { describe, expect, it } from 'vitest';
import { wallBetween } from '../src/house/geometry';

describe('Job 259 Step 2 · SoundSpace wall muffling wiring', () => {
  it('keeps sounds in the same open room unblocked and muffles sounds behind solid house walls', () => {
    // Open living-to-table sightline is unblocked; garage behind solid interior wall from kitchen is blocked!
    expect(wallBetween(3.0, 2.0, 6.8, 2.0, 'first')).toBe(false);
    expect(wallBetween(2.5, 9.5, 10.6, 2.2, 'first')).toBe(true);
    // Upstairs: Ella's room behind closed walls from parents' room!
    expect(wallBetween(10.4, 1.8, 2.6, 1.8, 'upper')).toBe(true);
  });
});
