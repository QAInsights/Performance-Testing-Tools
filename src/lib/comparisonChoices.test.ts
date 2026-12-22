import { describe, expect, it } from 'vitest';
import { tools } from '../data/tools';
import { chooseReasons } from './comparisonChoices';
import { allComparisonSpecs, resolveComparison } from './comparisonContent';

const bySlug = (slug: string) => tools.find((tool) => tool.slug === slug)!;

describe('chooseReasons', () => {
  it('derives reasons from recorded differences', () => {
    const k6 = bySlug('grafana-k6');
    const loadrunner = bySlug('loadrunner-professional');
    expect(chooseReasons(k6, loadrunner)).toEqual([
      'You need a free, self-supported stack.',
      'You test gRPC. Only Grafana k6 records support for it.',
      'Your team writes JavaScript or TypeScript.',
    ]);
    expect(chooseReasons(loadrunner, k6)).toContain(
      'You test SAP, Citrix or Oracle. Only LoadRunner Professional records support for them.',
    );
  });

  it('gives both sides of every published comparison a reason', () => {
    for (const spec of allComparisonSpecs(tools)) {
      const { left, right } = resolveComparison(spec, tools)!;
      expect(chooseReasons(left, right).length).toBeGreaterThan(0);
      expect(chooseReasons(right, left).length).toBeGreaterThan(0);
    }
  });
});
