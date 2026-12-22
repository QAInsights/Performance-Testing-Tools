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
      'Your team writes TypeScript.',
    ]);
    expect(chooseReasons(loadrunner, k6)).toContain(
      'You test SAP, Citrix or Oracle. Only LoadRunner Professional records support for them.',
    );
  });

  it('omits languages, hosting and free tiers the other tool also offers', () => {
    const reasons = (tool: string, other: string) =>
      chooseReasons(bySlug(tool), bySlug(other)).join(' ');
    expect(reasons('apache-jmeter', 'azure-load-testing')).not.toMatch(
      /Java|Groovy/,
    );
    expect(reasons('apache-jmeter', 'neoload')).not.toContain(
      'your own infrastructure',
    );
    expect(reasons('grafana-cloud-k6', 'blazemeter')).not.toContain(
      'free tier',
    );
    expect(reasons('apache-jmeter', 'blazemeter')).toContain(
      'your own infrastructure',
    );
  });

  it('mentions a free vendor offer against open source tools', () => {
    const k6 = bySlug('grafana-k6');
    expect(chooseReasons(bySlug('grafana-cloud-k6'), k6)).toContain(
      'You want vendor support and a free option to start with.',
    );
    expect(chooseReasons(bySlug('loadrunner-professional'), k6)).toContain(
      'You can fund a commercial plan for vendor support.',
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
