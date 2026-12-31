import { describe, expect, it, vi } from 'vitest';
import {
  articleSchema,
  breadcrumbs,
  datasetSchema,
  organizationSchema,
  toolFaq,
  toolItemList,
  toolReview,
  toolSoftwareApplication,
  reviewsItemList,
  websiteSchema,
} from './seo';
import { absoluteUrl, baseUrl, siteUrl } from './urls';
import { canonicalBase, joinBase, siteBase, siteOrigin } from '../config/site';
import { datasetLastVerified, tools } from '../data/tools';
import { buildToolFaq } from './toolFaq';
import { isSitemapPage, sitemapLastmod } from './sitemap';
import { curatorPerson } from './methodology';
import { getReview } from '../data/reviews';
import { reviews } from '../data/reviews';

describe('SEO structured data', () => {
  it('defaults to the production origin instead of a Vercel deployment URL', () => {
    expect(siteOrigin).toBe('https://perf.jmeter.ai');
    expect(siteOrigin).not.toContain('.vercel.app');
  });

  it('builds absolute URLs with exactly one project base segment', () => {
    for (const path of [
      '',
      '/',
      'tools/grafana-k6',
      '/categories/load-testing/',
    ]) {
      const url = absoluteUrl(path);
      expect(url).toBe(
        `${siteOrigin}${joinBase(path, canonicalBase)}/`.replace(
          `${siteOrigin}//`,
          `${siteOrigin}/`,
        ),
      );
      if (siteBase !== '/') {
        expect(url).not.toContain(`${siteBase}${siteBase}`);
      }
    }
  });

  it('joins base-relative asset URLs with one separator', () => {
    expect(baseUrl('favicon.svg')).toBe(joinBase('favicon.svg'));
    expect(baseUrl('/og/default.png')).toBe(joinBase('og/default.png'));
  });

  it('supports a root deployment without a sub-path segment', () => {
    expect(joinBase('favicon.svg', '/')).toBe('/favicon.svg');
    expect(joinBase('manifest.webmanifest', '/')).toBe('/manifest.webmanifest');
    expect(joinBase('sitemap-index.xml', '/')).toBe('/sitemap-index.xml');
    expect(joinBase('', '/')).toBe('/');
    expect(
      absoluteUrl('about', 'https://performance-testing-tools.vercel.app', '/'),
    ).toBe('https://performance-testing-tools.vercel.app/about/');
    expect(
      absoluteUrl(
        'og/default.png',
        'https://performance-testing-tools.vercel.app',
        '/',
      ),
    ).toBe('https://performance-testing-tools.vercel.app/og/default.png');
  });

  it('keeps page URLs slash-terminated while leaving file URLs unchanged', () => {
    expect(absoluteUrl('')).toBe('https://perf.jmeter.ai/');
    expect(absoluteUrl('about')).toBe('https://perf.jmeter.ai/about/');
    expect(absoluteUrl('og/default.png')).toBe(
      'https://perf.jmeter.ai/og/default.png',
    );
    expect(absoluteUrl('llms.txt')).toBe('https://perf.jmeter.ai/llms.txt');
    expect(absoluteUrl('compare?tools=apache-jmeter,grafana-k6')).toBe(
      'https://perf.jmeter.ai/compare/?tools=apache-jmeter,grafana-k6',
    );
    expect(siteUrl('')).toBe('/');
    expect(siteUrl('about')).toBe('/about/');
    expect(siteUrl('about#methodology')).toBe('/about/#methodology');
    expect(siteUrl('compare?tools=apache-jmeter,grafana-k6')).toBe(
      '/compare/?tools=apache-jmeter,grafana-k6',
    );
    expect(siteUrl('?language=Java')).toBe('/?language=Java');
    expect(siteUrl('tools/apache-jmeter.md')).toBe('/tools/apache-jmeter.md');
    expect(siteUrl('tools.json')).toBe('/tools.json');
  });

  it('keeps serving paths out of canonical URLs', () => {
    expect(
      absoluteUrl(
        '/foo/tools/grafana-k6',
        'https://example.com',
        canonicalBase,
        '/foo',
      ),
    ).toBe('https://example.com/tools/grafana-k6/');
  });

  it('excludes the empty compare rig from root and sub-path sitemaps', () => {
    expect(isSitemapPage('https://perf.jmeter.ai/compare/')).toBe(false);
    expect(isSitemapPage('https://example.com/foo/compare/', '/foo')).toBe(
      false,
    );
    expect(isSitemapPage('https://example.com/foo/about/', '/foo')).toBe(true);
    expect(isSitemapPage('https://perf.jmeter.ai/sponsors/')).toBe(true);
    expect(
      isSitemapPage(
        'https://perf.jmeter.ai/reports/state-of-performance-tools/',
      ),
    ).toBe(true);
    expect(
      isSitemapPage('https://perf.jmeter.ai/state-of-performance-tools.csv'),
    ).toBe(false);
    expect(isSitemapPage('https://perf.jmeter.ai/tools/apache-jmeter.md')).toBe(
      false,
    );
    expect(isSitemapPage('https://perf.jmeter.ai/404/')).toBe(false);
  });

  it('resolves sitemap lastmod dates from enrichment with dataset fallback', () => {
    expect(sitemapLastmod('https://perf.jmeter.ai/tools/apache-jmeter/')).toBe(
      '2026-08-11',
    );
    expect(sitemapLastmod('https://perf.jmeter.ai/about/')).toBe(
      datasetLastVerified,
    );
    expect(sitemapLastmod('https://perf.jmeter.ai/sponsors/')).toBe(
      datasetLastVerified,
    );
    expect(
      sitemapLastmod(
        'https://perf.jmeter.ai/reports/state-of-performance-tools/',
      ),
    ).toBe('2026-11-27');
    expect(
      sitemapLastmod('https://example.com/foo/tools/apache-jmeter/', '/foo'),
    ).toBe('2026-08-11');
    expect(sitemapLastmod('https://perf.jmeter.ai/reviews/grafana-k6/')).toBe(
      getReview('grafana-k6')!.reviewedAt,
    );
    expect(sitemapLastmod('https://perf.jmeter.ai/reviews/')).toBe(
      reviews
        .map((review) => review.reviewedAt)
        .sort()
        .at(-1),
    );
    expect(
      sitemapLastmod('https://perf.jmeter.ai/alternatives/artillery/'),
    ).toBe('2026-11-27');
    expect(
      sitemapLastmod('https://perf.jmeter.ai/alternatives/apache-jmeter/'),
    ).toBe(datasetLastVerified);
    expect(
      sitemapLastmod('https://perf.jmeter.ai/vs/apache-jmeter-vs-locust/'),
    ).toBe('2026-11-27');
  });

  it('serializes valid JSON-LD for directory and tool records', () => {
    const tool = tools[0];
    for (const value of [
      toolItemList(tools),
      toolSoftwareApplication(tool, {
        fetchedAt: '2026-01-01',
        latestRelease: { version: '1.0.0' },
      }),
      toolFaq(tool, tools, buildToolFaq(tool, tools)),
      breadcrumbs([{ name: 'Directory', path: '' }]),
      websiteSchema(),
      organizationSchema(),
      datasetSchema(),
    ]) {
      expect(() => JSON.parse(JSON.stringify(value))).not.toThrow();
    }
  });

  it('adds entity signals without fabricated ratings', () => {
    const tool = tools.find((item) => item.slug === 'apache-jmeter')!;
    const enrichment = {
      fetchedAt: '2026-01-01T00:00:00.000Z',
      features: ['Distributed testing'],
    };
    const application = toolSoftwareApplication(tool, enrichment);
    expect(application.image).toBe(
      'https://perf.jmeter.ai/og/apache-jmeter.png',
    );
    expect(application.dateModified).toBe('2026-01-01');
    expect(application.applicationSubCategory).toBe(tool.category);
    expect(application.featureList).toEqual(['Distributed testing']);
    expect(application.softwareRequirements).toBe(tool.protocols.join(', '));
    expect(application.keywords).toContain(tool.name);
    expect(application.isPartOf).toEqual({
      '@type': 'WebSite',
      name: 'Performance Testing Tools',
      url: 'https://perf.jmeter.ai/',
    });
    expect(application.author).toEqual({
      '@type': 'Organization',
      name: 'Apache Software Foundation',
    });
    expect(application.author.name).toBe(tool.vendor);
    expect(application.publisher).toEqual({
      '@type': 'Organization',
      name: 'Apache Software Foundation',
    });
    expect(application).not.toHaveProperty('creator');
    expect(application).not.toHaveProperty('aggregateRating');
    expect(datasetSchema()).toMatchObject({
      creator: [
        {
          '@type': 'Organization',
          name: 'QAInsights',
          url: 'https://qainsights.com/',
        },
        { '@type': 'Person', ...curatorPerson },
      ],
      maintainer: {
        '@type': 'Organization',
        name: 'QAInsights',
        url: 'https://qainsights.com/',
      },
      author: { '@type': 'Person', ...curatorPerson },
    });
    expect(toolFaq(tool, tools).author).toEqual({
      '@type': 'Person',
      ...curatorPerson,
    });
    expect(toolFaq(tool, tools).publisher).toEqual({
      '@type': 'Organization',
      name: 'QAInsights',
      url: 'https://qainsights.com/',
    });
    expect(toolFaq(tool, tools, undefined, enrichment).dateModified).toBe(
      '2026-01-01',
    );
    expect(toolFaq(tool, tools).dateModified).toBe(datasetLastVerified);
  });

  it('serializes curator reviews without numeric ratings', () => {
    const tool = tools.find((item) => item.slug === 'grafana-k6')!;
    const review = getReview(tool.slug)!;
    const schema = toolReview(tool, review);

    expect(schema).toMatchObject({
      '@type': 'Review',
      url: 'https://perf.jmeter.ai/reviews/grafana-k6/',
      itemReviewed: {
        '@type': 'SoftwareApplication',
        name: tool.name,
        url: 'https://perf.jmeter.ai/tools/grafana-k6/',
      },
      author: { '@type': 'Person', ...curatorPerson },
      datePublished: review.reviewedAt,
      reviewBody: review.verdict,
    });
    expect(schema.positiveNotes.itemListElement).toHaveLength(
      review.pros.length,
    );
    expect(schema.negativeNotes.itemListElement).toHaveLength(
      review.cons.length,
    );
    expect(schema).not.toHaveProperty('reviewRating');
    expect(() => JSON.parse(JSON.stringify(schema))).not.toThrow();
  });

  it('lists dedicated review URLs', () => {
    const list = reviewsItemList(reviews);
    expect(list.itemListElement).toHaveLength(reviews.length);
    expect(list.itemListElement[0].url).toContain('/reviews/');
    expect(list.itemListElement[0].name).not.toBe(reviews[0].slug);
  });

  it('includes SearchAction, brand entity links, and Organization sameAs', () => {
    const site = websiteSchema();
    expect(site.potentialAction['@type']).toBe('SearchAction');
    expect(site.potentialAction.target.urlTemplate).toContain('?q=');
    expect(site.alternateName).toContain('perf.jmeter.ai');
    expect(site.sameAs).toContain(
      'https://github.com/QAInsights/Performance-Testing-Tools',
    );
    const org = organizationSchema();
    expect(org.sameAs).toContain('https://github.com/QAInsights');
    expect(org.knowsAbout).toContain('Performance Testing Tools Directory');
  });

  it('uses free offer for open source and contact pricing for commercial', () => {
    const oss = tools.find((tool) => tool.license === 'Open Source')!;
    const commercial = tools.find((tool) => tool.license === 'Commercial')!;
    expect(toolSoftwareApplication(oss).offers.price).toBe('0');
    expect(toolSoftwareApplication(commercial).offers.price).toBeUndefined();
    expect(
      toolSoftwareApplication(commercial).offers.description ||
        toolSoftwareApplication(commercial).offers.priceSpecification,
    ).toBeTruthy();
  });

  it('describes freemium results analysis offers with the recorded pricing', () => {
    const jmeterhub = tools.find((tool) => tool.slug === 'jmeterhub')!;
    expect(toolSoftwareApplication(jmeterhub).offers.description).toBe(
      jmeterhub.pricingModel,
    );
  });
});

describe('canonical origin environment precedence', () => {
  type ControlledEnvironment = {
    SITE_ORIGIN?: string;
    VERCEL_URL?: string;
  };

  async function loadSiteOrigin(environment: ControlledEnvironment) {
    const previous = {
      SITE_ORIGIN: process.env.SITE_ORIGIN,
      VERCEL_URL: process.env.VERCEL_URL,
    };

    if (environment.SITE_ORIGIN === undefined) {
      delete process.env.SITE_ORIGIN;
    } else {
      process.env.SITE_ORIGIN = environment.SITE_ORIGIN;
    }

    if (environment.VERCEL_URL === undefined) {
      delete process.env.VERCEL_URL;
    } else {
      process.env.VERCEL_URL = environment.VERCEL_URL;
    }

    try {
      vi.resetModules();
      const site = await import('../config/site');
      return site.siteOrigin;
    } finally {
      if (previous.SITE_ORIGIN === undefined) {
        delete process.env.SITE_ORIGIN;
      } else {
        process.env.SITE_ORIGIN = previous.SITE_ORIGIN;
      }

      if (previous.VERCEL_URL === undefined) {
        delete process.env.VERCEL_URL;
      } else {
        process.env.VERCEL_URL = previous.VERCEL_URL;
      }

      vi.resetModules();
    }
  }

  it('keeps the production origin when only VERCEL_URL is set', async () => {
    const origin = await loadSiteOrigin({
      VERCEL_URL: 'preview-project.vercel.app',
    });

    expect(origin).toBe('https://perf.jmeter.ai');
    expect(origin).not.toContain('.vercel.app');
  });

  it('uses SITE_ORIGIN and strips trailing slashes', async () => {
    const origin = await loadSiteOrigin({
      SITE_ORIGIN: 'https://alternate.example///',
      VERCEL_URL: 'preview-project.vercel.app',
    });

    expect(origin).toBe('https://alternate.example');
  });

  it('does not let VERCEL_URL override an explicit SITE_ORIGIN', async () => {
    const origin = await loadSiteOrigin({
      SITE_ORIGIN: 'https://alternate.example',
      VERCEL_URL: 'production-project.vercel.app',
    });

    expect(origin).toBe('https://alternate.example');
    expect(origin).not.toContain('production-project.vercel.app');
  });
});

describe('articleSchema', () => {
  it('dates and attributes a comparison page', () => {
    const schema = articleSchema({
      headline: 'JMeter vs Grafana k6',
      description: 'Comparison',
      path: 'vs/apache-jmeter-vs-grafana-k6',
      about: [tools[0]],
    });
    expect(schema.url).toBe(
      'https://perf.jmeter.ai/vs/apache-jmeter-vs-grafana-k6/',
    );
    expect(schema.dateModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(schema.author.name).toBe('NaveenKumar Namachivayam');
    expect(schema.about?.[0].name).toBe(tools[0].name);
  });
});
