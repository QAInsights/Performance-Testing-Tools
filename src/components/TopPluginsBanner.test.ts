import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const banner = readFileSync(
  new URL('./TopPluginsBanner.astro', import.meta.url),
  'utf8',
);
const layout = readFileSync(
  new URL('../layouts/ConsoleLayout.astro', import.meta.url),
  'utf8',
);

describe('Top 10 JMeter Plugins announcement banner', () => {
  it('links to the ranking page with perf.jmeter.ai attribution', () => {
    expect(banner).toContain(
      'https://plugins.jmeter.ai/top-jmeter-plugins-2026/?utm_source=perf.jmeter.ai&utm_medium=banner&utm_campaign=top-plugins-2026',
    );
    expect(layout).toContain('<TopPluginsBanner />');
  });

  it('provides an accessible dismiss control and persists dismissal until expiry', () => {
    expect(banner).toContain('aria-label="Dismiss announcement"');
    expect(banner).toContain('jmai-banner-top-plugins-2026');
    expect(banner).toContain('2027-02-01T00:00:00Z');
    expect(banner).toContain('role="region" aria-label="Announcement"');
  });
});
