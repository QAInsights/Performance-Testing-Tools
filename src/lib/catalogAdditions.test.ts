import { describe, expect, it } from 'vitest';
import { tools } from '../data/tools';
import {
  formatCatalogAdditionDate,
  recentCatalogAdditions,
} from './catalogAdditions';

describe('catalog additions', () => {
  it('returns the newest catalog additions in descending date order', () => {
    const additions = recentCatalogAdditions(tools, {
      now: new Date('2026-12-21T12:00:00Z'),
    });

    expect(additions.map((tool) => tool.slug)).toEqual([
      'perfstation',
      'thunder-client',
    ]);
  });

  it('hides additions outside the recent window', () => {
    expect(
      recentCatalogAdditions(tools, {
        now: new Date('2026-03-01T12:00:00Z'),
      }),
    ).toHaveLength(0);
  });

  it('formats addition dates in UTC for stable static output', () => {
    expect(formatCatalogAdditionDate('2026-12-21')).toBe('Dec 21, 2026');
  });
});
