import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tools } from '../data/tools';
import {
  buildAgentInstructionsMarkdown,
  buildApiCatalog,
  buildApiHealthJson,
  buildHomepageMarkdown,
  buildNotFoundJson,
  buildNotFoundMarkdown,
  buildOpenApiSpec,
} from './agentReadiness';

interface VercelRoute {
  handle?: string;
  src?: string;
  dest?: string;
  status?: number;
  continue?: boolean;
  headers?: Record<string, string>;
  has?: Array<{ type: string; key: string; value: string }>;
}

function simulateVercelRoute(
  routes: VercelRoute[],
  pathname: string,
  accept: string,
  existingFiles: Set<string>,
) {
  let currentPath = pathname;
  let status = 200;
  const headers: Record<string, string> = {};
  let passedFilesystem = false;

  const matches = (
    route: VercelRoute,
    path: string,
  ): RegExpMatchArray | null => {
    if (!route.src) return null;
    const match = path.match(new RegExp(route.src));
    if (!match) return null;
    if (route.has) {
      for (const condition of route.has) {
        if (condition.type === 'header' && condition.key === 'accept') {
          if (!new RegExp(condition.value).test(accept)) return null;
        }
      }
    }
    return match;
  };

  for (const route of routes) {
    if (route.handle === 'filesystem') {
      passedFilesystem = true;
      const fsCandidate = currentPath === '/' ? '/index.html' : currentPath;
      if (existingFiles.has(fsCandidate)) {
        return { status, dest: fsCandidate, headers };
      }
      continue;
    }

    const match = matches(route, currentPath);
    if (!match) continue;

    if (route.headers) {
      Object.assign(headers, route.headers);
    }
    if (route.dest) {
      currentPath = route.dest.replace(
        /\$(\d+)/g,
        (_, group: string) => match[Number(group)] ?? '',
      );
    }
    if (route.status) {
      status = route.status;
    }
    if (!route.continue && passedFilesystem) {
      return { status, dest: currentPath, headers };
    }
    if (
      !route.continue &&
      !passedFilesystem &&
      existingFiles.has(currentPath)
    ) {
      return { status, dest: currentPath, headers };
    }
  }

  return { status, dest: currentPath, headers };
}

describe('agent-readiness builders', () => {
  it('builds a non-empty homepage Markdown document with discovery links', () => {
    const md = buildHomepageMarkdown(tools, 'https://perf.jmeter.ai');
    expect(md).toMatch(/^# Performance Testing Tools/m);
    expect(md).toContain('https://perf.jmeter.ai/developers/');
    expect(md).toContain('https://perf.jmeter.ai/agent-instructions.md');
    expect(md).toContain('https://perf.jmeter.ai/openapi.json');
    expect(md).toContain('https://perf.jmeter.ai/.well-known/api-catalog');
    expect(md).toContain('https://perf.jmeter.ai/api/v1/tools');
    expect(md).toContain('https://perf.jmeter.ai/llms.txt');
    expect(md).toContain('https://perf.jmeter.ai/sitemap-index.xml');
  });

  it('builds dedicated agent instructions with concrete when-to-use guidance', () => {
    const md = buildAgentInstructionsMarkdown(tools, 'https://perf.jmeter.ai');
    expect(md).toContain('## When to use this');
    expect(md).toContain('## When NOT to use this');
    expect(md).toContain('## How to call this service');
    expect(md).toContain('https://perf.jmeter.ai/api/v1/tools');
    expect(md).toContain('RateLimit-Remaining');
  });

  it('builds an agent-friendly 404 Markdown body with explanation and links', () => {
    const md = buildNotFoundMarkdown('https://perf.jmeter.ai');
    expect(md.length).toBeGreaterThan(20);
    expect(md).toContain('# 404');
    expect(md).toContain('https://perf.jmeter.ai/developers/');
    expect(md).toContain('https://perf.jmeter.ai/llms.txt');
    expect(md).toContain('https://perf.jmeter.ai/sitemap-index.xml');
    expect(md).toContain('https://perf.jmeter.ai/openapi.json');
  });

  it('builds a structured 404 JSON error response with code, message, and hint', () => {
    const payload = buildNotFoundJson('https://perf.jmeter.ai');
    expect(payload.status).toBe(404);
    expect(payload.error.code).toBe('NOT_FOUND');
    expect(payload.error.status).toBe(404);
    expect(payload.error.message.length).toBeGreaterThan(20);
    expect(payload.error.hint).toContain('https://perf.jmeter.ai/openapi.json');
    expect(payload.links.developers).toBe('https://perf.jmeter.ai/developers/');
    expect(payload.links.llms).toBe('https://perf.jmeter.ai/llms.txt');
  });

  it('builds an API health payload with version and tool count', () => {
    const health = buildApiHealthJson(tools, 'https://perf.jmeter.ai');
    expect(health.status).toBe('ok');
    expect(health.apiVersion).toBe('1');
    expect(health.toolCount).toBe(tools.length);
    expect(health.openapi).toBe('https://perf.jmeter.ai/openapi.json');
  });

  it('builds a versioned OpenAPI 3.1.0 spec with rate-limit and deprecation headers', () => {
    const spec = buildOpenApiSpec(tools, 'https://perf.jmeter.ai');
    expect(spec.openapi).toBe('3.1.0');
    expect(spec.servers[0].url).toBe('https://perf.jmeter.ai');
    expect(spec.paths['/api/v1/tools']).toBeDefined();
    expect(spec.paths['/api/v1/tools/{slug}']).toBeDefined();
    expect(spec.paths['/api/v1/health']).toBeDefined();
    expect(
      spec.paths['/api/v1/tools/{slug}'].get.responses['404'],
    ).toBeDefined();
    expect(
      spec.paths['/api/v1/tools/{slug}'].get.responses['429'],
    ).toBeDefined();
    expect(spec.components.parameters.ApiVersion.name).toBe('API-Version');
    expect(spec.components.headers.RateLimit).toBeDefined();
    expect(spec.components.headers.RetryAfter).toBeDefined();
    expect(spec.components.headers.Deprecation).toBeDefined();
    expect(spec.components.headers.Sunset).toBeDefined();
    expect(spec['x-versioning-policy'].currentVersion).toBe('v1');
    expect(spec.externalDocs.url).toBe('https://perf.jmeter.ai/developers/');
  });

  it('builds an RFC 9727 api-catalog linkset anchored at /api/v1 with status link', () => {
    const catalog = buildApiCatalog('https://perf.jmeter.ai');
    expect(catalog.linkset).toHaveLength(1);
    expect(catalog.linkset[0].anchor).toBe('https://perf.jmeter.ai/api/v1');
    expect(catalog.linkset[0]['service-desc'][0]).toEqual({
      href: 'https://perf.jmeter.ai/openapi.json',
      type: 'application/openapi+json;version=3.1',
    });
    expect(catalog.linkset[0]['service-doc'][0].href).toBe(
      'https://perf.jmeter.ai/developers/',
    );
    expect(catalog.linkset[0].status[0].href).toBe(
      'https://perf.jmeter.ai/api/v1/health',
    );
  });
});

describe('vercel.json content negotiation, v1 API, rate limits, and 404 routing', () => {
  const vercelConfig = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
    routes: VercelRoute[];
  };
  const existingFiles = new Set([
    '/index.html',
    '/index.md',
    '/404.html',
    '/404.md',
    '/404.json',
    '/api-health.json',
    '/openapi.json',
    '/.well-known/api-catalog',
    '/tools.json',
    '/tools/apache-jmeter.json',
    '/tools/apache-jmeter.md',
  ]);

  it('serves /api/v1/tools and /api/v1/tools/{slug} with API-Version and RateLimit headers', () => {
    const listRes = simulateVercelRoute(
      vercelConfig.routes,
      '/api/v1/tools',
      'application/json',
      existingFiles,
    );
    expect(listRes.status).toBe(200);
    expect(listRes.dest).toBe('/tools.json');
    expect(listRes.headers['API-Version']).toBe('1');
    expect(listRes.headers['RateLimit-Policy']).toContain('q=120');
    expect(listRes.headers['RateLimit-Limit']).toBe('120');

    const itemRes = simulateVercelRoute(
      vercelConfig.routes,
      '/api/v1/tools/apache-jmeter',
      'application/json',
      existingFiles,
    );
    expect(itemRes.status).toBe(200);
    expect(itemRes.dest).toBe('/tools/apache-jmeter.json');
    expect(itemRes.headers['RateLimit-Remaining']).toBe('119');

    const healthRes = simulateVercelRoute(
      vercelConfig.routes,
      '/api/v1/health',
      'application/json',
      existingFiles,
    );
    expect(healthRes.status).toBe(200);
    expect(healthRes.dest).toBe('/api-health.json');
    expect(healthRes.headers['API-Version']).toBe('1');
  });

  it('returns HTTP 404 JSON with RateLimit headers for unknown /api/v1/tools/{slug}', () => {
    const missing = simulateVercelRoute(
      vercelConfig.routes,
      '/api/v1/tools/__ora-nonexistent__',
      '*/*',
      existingFiles,
    );
    expect(missing.status).toBe(404);
    expect(missing.dest).toBe('/404.json');
    expect(missing.headers['Content-Type']).toBe(
      'application/json; charset=utf-8',
    );
    expect(missing.headers['RateLimit-Limit']).toBe('120');
  });

  it('serves Markdown with Vary: Accept on / for Accept: text/markdown', () => {
    const result = simulateVercelRoute(
      vercelConfig.routes,
      '/',
      'text/markdown',
      existingFiles,
    );
    expect(result.status).toBe(200);
    expect(result.dest).toBe('/index.md');
    expect(result.headers['Content-Type']).toBe('text/markdown; charset=utf-8');
    expect(result.headers.Vary).toBe('Accept');
  });

  it('serves HTML with Vary: Accept on / for Accept: text/html', () => {
    const result = simulateVercelRoute(
      vercelConfig.routes,
      '/',
      'text/html',
      existingFiles,
    );
    expect(result.status).toBe(200);
    expect(result.dest).toBe('/index.html');
    expect(result.headers.Vary).toBe('Accept');
  });

  it('returns HTTP 404 with Markdown body for missing paths requesting text/markdown', () => {
    const result = simulateVercelRoute(
      vercelConfig.routes,
      '/__ora-404-probe-g7hrz1tt',
      'text/markdown',
      existingFiles,
    );
    expect(result.status).toBe(404);
    expect(result.dest).toBe('/404.md');
    expect(result.headers['Content-Type']).toBe('text/markdown; charset=utf-8');
    expect(result.headers.Vary).toBe('Accept');
  });

  it('returns HTTP 404 with JSON body for missing JSON/API paths and Accept: application/json', () => {
    for (const [pathname, accept] of [
      ['/tools/does-not-exist.json', '*/*'],
      ['/api/v1/does-not-exist', '*/*'],
      ['/api/does-not-exist', '*/*'],
      ['/__ora-404-probe-g7hrz1tt', 'application/json'],
    ] as const) {
      const result = simulateVercelRoute(
        vercelConfig.routes,
        pathname,
        accept,
        existingFiles,
      );
      expect(result.status).toBe(404);
      expect(result.dest).toBe('/404.json');
      expect(result.headers['Content-Type']).toBe(
        'application/json; charset=utf-8',
      );
    }
  });

  it('returns HTTP 404 with HTML body for missing browser paths', () => {
    const result = simulateVercelRoute(
      vercelConfig.routes,
      '/__ora-404-probe-g7hrz1tt',
      'text/html',
      existingFiles,
    );
    expect(result.status).toBe(404);
    expect(result.dest).toBe('/404.html');
    expect(result.headers['Content-Type']).toBe('text/html; charset=utf-8');
  });

  it('sets RFC 9727 Content-Type on /.well-known/api-catalog', () => {
    const result = simulateVercelRoute(
      vercelConfig.routes,
      '/.well-known/api-catalog',
      'application/linkset+json',
      existingFiles,
    );
    expect(result.status).toBe(200);
    expect(result.dest).toBe('/.well-known/api-catalog');
    expect(result.headers['Content-Type']).toBe(
      'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
    );
  });
});

describe('vercel.json trailing slash redirect', () => {
  const { routes } = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
    routes: VercelRoute[];
  };
  const redirect = routes.find((route) => route.headers?.Location === '/$1/');
  const pattern = new RegExp(redirect?.src ?? '(?!)');

  const pageSections = readdirSync('src/pages', { withFileTypes: true })
    .filter(
      (entry) =>
        !['404.astro', 'index.astro', 'catalog'].includes(entry.name) &&
        (entry.isDirectory() || entry.name.endsWith('.astro')),
    )
    .map((entry) =>
      entry.isDirectory()
        ? `${entry.name}/example`
        : entry.name.replace(/\.astro$/, ''),
    );

  it.each(pageSections)(
    'permanently redirects /%s to its canonical URL',
    (path) => {
      expect(redirect?.status).toBe(308);
      expect(`/${path}`.replace(pattern, '/$1/')).toBe(`/${path}/`);
    },
  );

  it.each([
    '/',
    '/tools/apache-jmeter/',
    '/tools/apache-jmeter.md',
    '/tools/apache-jmeter.json',
    '/api/v1/tools',
    '/.well-known/api-catalog',
    '/sitemap-index.xml',
  ])('does not redirect %s', (path) => {
    expect(path).not.toMatch(pattern);
  });

  it('runs after Markdown negotiation and before static files', () => {
    const index = routes.findIndex((route) => route === redirect);
    const markdown = routes.findIndex((route) => route.dest === '/$1/$2.md');
    const filesystem = routes.findIndex(
      (route) => route.handle === 'filesystem',
    );
    expect(index).toBeGreaterThan(markdown);
    expect(index).toBeLessThan(filesystem);
  });
});
