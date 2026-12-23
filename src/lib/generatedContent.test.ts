import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { datasetLastVerified, tools } from '../data/tools';
import {
  allAlternativesHubs,
  allComparisonSpecs,
  alternativesForHub,
  resolveComparison,
} from './comparisonContent';
import { hubPeers } from './derivedComparisons';
import {
  alternativesMarkdown,
  comparisonMarkdown,
  reviewMarkdown,
  toolMarkdown,
} from './markdownMirror';
import { buildLlmsFullTxt, buildLlmsTxt } from './llmsContent';
import { siteOrigin } from '../config/site';
import { curatorPerson } from './methodology';
import { getReview } from '../data/reviews';

describe('generated public content', () => {
  it('contains every tool in both LLM catalogs', () => {
    expect(existsSync('public/llms.txt')).toBe(true);
    expect(existsSync('public/llms-full.txt')).toBe(true);
    const concise = readFileSync('public/llms.txt', 'utf8');
    const full = readFileSync('public/llms-full.txt', 'utf8');
    expect(concise).toContain('How to choose a load testing tool');
    expect(concise).toContain('## Comparisons');
    expect(concise).toContain('## Methodology');
    expect(full).toContain('When not:');
    for (const tool of tools) {
      expect(concise).toContain(tool.name);
      expect(full).toContain(`## ${tool.name}`);
    }
  });

  it('publishes a well-known llms.txt copy', () => {
    expect(existsSync('public/.well-known/llms.txt')).toBe(true);
    expect(readFileSync('public/.well-known/llms.txt', 'utf8')).toContain(
      'How to choose a load testing tool',
    );
  });

  it('generates a root-scoped web manifest for the default base', () => {
    const manifest = JSON.parse(
      readFileSync('public/manifest.webmanifest', 'utf8'),
    );
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.icons[0].src).toBe('/icons/icon-192.png');
  });

  it('publishes an open tools.json catalog for agents', () => {
    expect(existsSync('public/tools.json')).toBe(true);
    const catalog = JSON.parse(readFileSync('public/tools.json', 'utf8'));
    expect(catalog.count).toBe(tools.length);
    expect(catalog.tools).toHaveLength(tools.length);
    expect(
      catalog.tools.every(
        (tool: { featured?: unknown }) => typeof tool.featured === 'boolean',
      ),
    ).toBe(true);
    expect(
      catalog.tools.every(
        (tool: { catalogAddedAt?: unknown }) =>
          tool.catalogAddedAt === null ||
          typeof tool.catalogAddedAt === 'string',
      ),
    ).toBe(true);
    expect(existsSync('public/tools/apache-jmeter.json')).toBe(true);
  });

  it('publishes the state of performance tools dataset CSV', () => {
    expect(existsSync('public/state-of-performance-tools.csv')).toBe(true);
    const csv = readFileSync('public/state-of-performance-tools.csv', 'utf8');
    expect(
      csv.startsWith('"datasetLastVerified","slug","name","vendor","category"'),
    ).toBe(true);
    expect(csv).toContain(`"${datasetLastVerified}"`);
    for (const tool of tools) {
      expect(csv).toContain(`"${tool.slug}"`);
    }
    expect(csv.trim().split(/\n(?=")/)).toHaveLength(tools.length + 1);
  });

  it('uses indexable robots directives for the default build', () => {
    expect(readFileSync('public/robots.txt', 'utf8')).toBe(
      '# Performance Testing Tools — https://perf.jmeter.ai\n# Developer portal: https://perf.jmeter.ai/developers/\n# Agent instructions: https://perf.jmeter.ai/agent-instructions.md\n# Machine-readable catalog: https://perf.jmeter.ai/llms.txt\n# Full catalog: https://perf.jmeter.ai/llms-full.txt\n# OpenAPI specification: https://perf.jmeter.ai/openapi.json\n# API catalog: https://perf.jmeter.ai/.well-known/api-catalog\n# Structured data: https://perf.jmeter.ai/tools.json\n\nUser-agent: *\nAllow: /\n\n# Answer engines and AI crawlers are explicitly welcome.\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: ChatGPT-User\nAllow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nUser-agent: Claude-User\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nUser-agent: Google-Extended\nAllow: /\n\nUser-agent: Applebot-Extended\nAllow: /\n\nUser-agent: CCBot\nAllow: /\n\nSitemap: https://perf.jmeter.ai/sitemap-index.xml\n',
    );
  });

  it('publishes OpenAPI v1, RFC 9727 api-catalog, agent instructions, health, and 404 files', () => {
    expect(existsSync('public/openapi.json')).toBe(true);
    expect(existsSync('public/.well-known/api-catalog')).toBe(true);
    expect(existsSync('public/index.md')).toBe(true);
    expect(existsSync('public/agent-instructions.md')).toBe(true);
    expect(existsSync('public/api-health.json')).toBe(true);
    expect(existsSync('public/404.md')).toBe(true);
    expect(existsSync('public/404.json')).toBe(true);

    const openApi = JSON.parse(readFileSync('public/openapi.json', 'utf8'));
    expect(openApi.openapi).toBe('3.1.0');
    expect(openApi.paths['/api/v1/tools']).toBeDefined();
    expect(openApi.paths['/api/v1/tools/{slug}']).toBeDefined();
    expect(openApi.paths['/api/v1/health']).toBeDefined();

    const apiCatalog = JSON.parse(
      readFileSync('public/.well-known/api-catalog', 'utf8'),
    );
    expect(apiCatalog.linkset[0]['service-desc'][0].href).toBe(
      'https://perf.jmeter.ai/openapi.json',
    );

    const instructions = readFileSync('public/agent-instructions.md', 'utf8');
    expect(instructions).toContain('## When to use this');

    const concise = readFileSync('public/llms.txt', 'utf8');
    expect(concise).toContain('## When to use this');

    const notFoundMd = readFileSync('public/404.md', 'utf8');
    expect(notFoundMd.length).toBeGreaterThan(20);
    expect(notFoundMd).toContain('https://perf.jmeter.ai/llms.txt');

    const notFoundJson = JSON.parse(readFileSync('public/404.json', 'utf8'));
    expect(notFoundJson.error.code).toBe('NOT_FOUND');
    expect(notFoundJson.status).toBe(404);
  });

  it('builds complete markdown mirrors without placeholder artifacts', () => {
    const invalid = (body: string) =>
      expect(body).not.toMatch(/undefined|NaN|\n-\s*$/m);
    for (const tool of tools) {
      const body = toolMarkdown(tool, tools, siteOrigin);
      expect(body).toMatch(/^# /);
      expect(body).toContain(
        `Canonical: https://perf.jmeter.ai/tools/${tool.slug}/`,
      );
      expect(body).toMatch(/^- Last verified: \d{4}-\d{2}-\d{2}$/m);
      expect(body).not.toMatch(/^- Last verified: .*T.*$/m);
      expect(body).toContain(
        `Curated by ${curatorPerson.name} (QAInsights) · methodology:`,
      );
      expect(body.trim()).not.toBe('');
      invalid(body);
    }
    for (const spec of allComparisonSpecs(tools)) {
      const resolved = resolveComparison(spec, tools);
      expect(resolved).toBeTruthy();
      const body = comparisonMarkdown(
        spec,
        resolved!.left,
        resolved!.right,
        resolved!.rows,
        siteOrigin,
      );
      expect(body).toMatch(/^# /);
      expect(body).toContain(
        `Canonical: https://perf.jmeter.ai/vs/${spec.pairPath}/`,
      );
      invalid(body);
    }
    for (const hub of allAlternativesHubs(tools)) {
      const tool = tools.find((item) => item.slug === hub.toolSlug)!;
      const peers =
        hub.tier === 'B'
          ? hubPeers(tool, tools)
          : alternativesForHub(hub, tools);
      const body = alternativesMarkdown(hub, tool, peers, siteOrigin);
      expect(body).toMatch(/^# /);
      expect(body).toContain(
        `Canonical: https://perf.jmeter.ai/alternatives/${hub.toolSlug}/`,
      );
      invalid(body);
    }
  });

  it('keeps markdown mirror counts aligned with the HTML routes', () => {
    expect(tools).toHaveLength(139);
    expect(allComparisonSpecs(tools)).toHaveLength(78);
    expect(allAlternativesHubs(tools)).toHaveLength(46);
  });

  it('links reviewed tools to dedicated markdown review mirrors', () => {
    const tool = tools.find((item) => item.slug === 'grafana-k6')!;
    const body = toolMarkdown(tool, tools, siteOrigin);
    expect(body).toContain(
      '- Review: https://perf.jmeter.ai/reviews/grafana-k6/',
    );
    const reviewBody = reviewMarkdown(tool, getReview(tool.slug)!, siteOrigin);
    expect(reviewBody).toContain('## Verdict');
    expect(reviewBody).toContain('## Ratings');
    expect(reviewBody).toContain('| Dimension | Level | Note |');
    expect(reviewBody).toContain('## Pros');
    expect(reviewBody).toContain('## Cons');
    expect(reviewBody).toContain('## Getting started');
  });

  it('publishes every static comparison and methodology in llms.txt', () => {
    const text = buildLlmsTxt(tools, siteOrigin);
    for (const spec of allComparisonSpecs(tools)) {
      expect(text).toContain(`- [${spec.leftLabel} vs ${spec.rightLabel}](`);
    }
    expect(text).toContain('## Methodology');
    expect(text).toContain('## Reviews');
    expect(text).toContain(`https://perf.jmeter.ai/reviews/grafana-k6/`);
    expect(text).toContain(`curated by ${curatorPerson.name}.`);
    const full = buildLlmsFullTxt(tools, siteOrigin);
    expect(full).toContain('## Comparisons');
    expect(full).toContain('### JMeter vs k6');
    expect(full).toContain('Verdict:');
  });

  it('renders methodology on the about page', () => {
    expect(readFileSync('src/pages/about.astro', 'utf8')).toContain(
      'How this directory is maintained',
    );
    expect(readFileSync('src/pages/about.astro', 'utf8')).toContain(
      'methodologyPoints.map',
    );
  });

  it('renders sponsor trust rules on the sponsors page', () => {
    const page = readFileSync('src/pages/sponsors.astro', 'utf8');
    expect(page).toContain('Always labeled sponsored.');
    expect(page).toContain(
      'Personal and general picks remain editorially independent.',
    );
    expect(page).toContain('Never hide discontinued status.');
    expect(page).toContain('featured flag is exported to tools.json');
  });

  it('hides homepage featured placements until a tool is featured', () => {
    const page = readFileSync('src/components/Directory.astro', 'utf8');
    expect(page).toContain(
      'const hasFeaturedSlots = featuredTools.length > 0;',
    );
    expect(page).toContain('showSponsorSlot && hasFeaturedSlots');
    expect(page).not.toContain('featured-slot--open');
    expect(page).not.toContain('Featured slot {index + 1}');
  });

  it('renders the state of performance tools report', () => {
    const page = readFileSync(
      'src/pages/reports/state-of-performance-tools.astro',
      'utf8',
    );
    expect(page).toContain('State of Performance Tools');
    expect(page).toContain('Download dataset CSV');
    expect(page).toContain('not a market-share study');
    expect(page).toContain('state-of-performance-tools.csv');
  });

  it('wires analytics instrumentation into key surfaces', () => {
    expect(readFileSync('src/layouts/ConsoleLayout.astro', 'utf8')).toContain(
      '../scripts/analytics.ts',
    );
    expect(readFileSync('src/components/Directory.astro', 'utf8')).toContain(
      'data-analytics-event="sponsor_click"',
    );
    expect(readFileSync('src/components/CompareTray.astro', 'utf8')).toContain(
      'data-analytics-event="compare_open"',
    );
    expect(readFileSync('src/pages/sponsors.astro', 'utf8')).toContain(
      'data-analytics-cta="inquiry"',
    );
    expect(
      readFileSync(
        'src/pages/reports/state-of-performance-tools.astro',
        'utf8',
      ),
    ).toContain('data-analytics-event="dataset_download"');
    expect(readFileSync('src/pages/vs/[pair].astro', 'utf8')).toContain(
      'data-analytics-event="vs_compare_click"',
    );
    expect(readFileSync('src/pages/guides/[slug].astro', 'utf8')).toContain(
      'data-analytics-event="guide_directory_click"',
    );
  });
});
