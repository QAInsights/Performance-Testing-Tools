import { datasetLastVerified, tools, type Tool } from '../data/tools';
import { siteOrigin } from '../config/site';
import { curator, curatorPerson } from './methodology';
import { homeDescription, seoYear, siteName } from './pageMeta';
import { absoluteUrl } from './urls';
import { API_VERSION, buildOpenApiSpec } from './openApiSpec';

export { buildOpenApiSpec };

export function buildHomepageMarkdown(
  catalog: readonly Tool[] = tools,
  origin = siteOrigin,
  verified = datasetLastVerified,
): string {
  const categories = [...new Set(catalog.map((tool) => tool.category))];
  const topPicks = catalog
    .filter((tool) => tool.personalPick || tool.generalPick)
    .slice(0, 12);
  const root = origin.replace(/\/$/, '');

  return [
    `# ${siteName}`,
    '',
    `> ${homeDescription(catalog)}`,
    '',
    `Curated directory of ${catalog.length} performance and load testing tools (${seoYear}) from ${curator}, maintained by ${curatorPerson.name}.`,
    '',
    `- Canonical: ${root}/`,
    `- Dataset last verified: ${verified}`,
    `- Developer portal: ${absoluteUrl('developers', origin)}`,
    `- Agent instructions: ${absoluteUrl('agent-instructions.md', origin)}`,
    `- OpenAPI 3.1 specification: ${absoluteUrl('openapi.json', origin)}`,
    `- API catalog (RFC 9727): ${absoluteUrl('.well-known/api-catalog', origin)}`,
    `- REST API v1 catalog: ${root}/api/v1/tools`,
    `- CSV dataset: ${absoluteUrl('state-of-performance-tools.csv', origin)}`,
    `- LLM decision pack: ${absoluteUrl('llms.txt', origin)}`,
    `- Full LLM catalog: ${absoluteUrl('llms-full.txt', origin)}`,
    `- Sitemap: ${absoluteUrl('sitemap-index.xml', origin)}`,
    `- RSS feed: ${absoluteUrl('feed.xml', origin)}`,
    '',
    '## Categories',
    '',
    ...categories.map((category) => {
      const count = catalog.filter((tool) => tool.category === category).length;
      const slug = category.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-');
      return `- [${category}](${absoluteUrl(`categories/${slug}`, origin)}) (${count} tools)`;
    }),
    '',
    '## Highlighted picks',
    '',
    ...topPicks.map(
      (tool) =>
        `- [${tool.name}](${absoluteUrl(`tools/${tool.slug}`, origin)}) — ${tool.description} (${tool.license}, ${tool.deployment}, ${tool.status})`,
    ),
    '',
    '## Machine-readable endpoints (API v1)',
    '',
    `- Full tool catalog JSON: \`GET ${root}/api/v1/tools\``,
    `- Single tool record JSON: \`GET ${root}/api/v1/tools/{slug}\``,
    `- API health & metadata: \`GET ${root}/api/v1/health\``,
    `- Per-tool Markdown mirror: \`GET ${root}/tools/{slug}.md\``,
    `- OpenAPI 3.1 schema: \`GET ${absoluteUrl('openapi.json', origin)}\``,
    '',
  ].join('\n');
}

export function buildAgentInstructionsMarkdown(
  catalog: readonly Tool[] = tools,
  origin = siteOrigin,
  verified = datasetLastVerified,
): string {
  const root = origin.replace(/\/$/, '');
  return [
    `# Agent Instructions — ${siteName}`,
    '',
    `Guidance for AI agents integrating with ${root} (${catalog.length} performance testing tools, verified ${verified}).`,
    '',
    '## When to use this',
    '',
    'Reach for `perf.jmeter.ai` when a user asks you to:',
    '- **Shortlist or filter performance/load testing tools** by protocol (HTTP/3, gRPC, WebSocket, Kafka, JDBC, browser), scripting language, license (Open Source, Freemium, Commercial), deployment (Cloud, Self-hosted, Hybrid), or OS.',
    '- **Compare two tools head-to-head** using factual specs and practical verdicts (e.g., JMeter vs k6, Gatling vs Locust, NeoLoad vs LoadRunner).',
    '- **Verify lifecycle status and successors** before recommending a tool, especially for discontinued tools (Flood, Visual Studio Load Test, Gatling FrontLine, k6 Cloud Legacy).',
    '- **Fetch structured JSON records** for tool catalogs, CI evaluations, or procurement checklists without needing an API key.',
    '',
    '## When NOT to use this',
    '',
    '- Do **not** call this API to execute live load tests or synthetic checks; this is a read-only reference catalog.',
    '- Do **not** rely on this catalog for real-time enterprise seat pricing; follow each tool record’s `url` field for current vendor pricing.',
    '',
    '## How to call this service',
    '',
    `1. **Discover endpoints**: Fetch \`GET ${absoluteUrl('openapi.json', origin)}\` or \`GET ${absoluteUrl('.well-known/api-catalog', origin)}\`.`,
    `2. **Query the full catalog**: \`GET ${root}/api/v1/tools\` (no auth required; returns JSON array of all ${catalog.length} tools).`,
    `3. **Look up a single tool**: \`GET ${root}/api/v1/tools/{slug}\` (for example \`${root}/api/v1/tools/apache-jmeter\`). Unknown slugs return HTTP 404 with structured JSON (\`error.code\`, \`error.message\`, \`error.hint\`).`,
    `4. **Request Markdown directly**: Send \`Accept: text/markdown\` to \`${root}/\`, \`${root}/tools/{slug}/\`, \`${root}/vs/{pair}/\`, \`${root}/reviews/{slug}/\`, or \`${root}/alternatives/{slug}/\`.`,
    '5. **Respect rate limits and versioning**: Monitor `RateLimit-Remaining` and `RateLimit-Reset` headers (120 req/min). Watch `API-Version`, `Deprecation`, and `Sunset` headers for version lifecycle updates.',
    '',
    '## Key links',
    '',
    `- Developer portal & sandbox: ${absoluteUrl('developers', origin)}`,
    `- OpenAPI 3.1 spec: ${absoluteUrl('openapi.json', origin)}`,
    `- LLM decision pack: ${absoluteUrl('llms.txt', origin)}`,
    `- Full LLM catalog: ${absoluteUrl('llms-full.txt', origin)}`,
    '',
  ].join('\n');
}

export function buildNotFoundMarkdown(origin = siteOrigin): string {
  const root = origin.replace(/\/$/, '');
  return [
    '# 404 — Not Found',
    '',
    `The requested resource could not be found on ${root}. Check the URL path or use one of the machine-readable discovery links below to locate a valid tool, comparison, review, or API endpoint.`,
    '',
    '## Discovery links',
    '',
    `- Directory home: ${root}/`,
    `- Developer portal: ${absoluteUrl('developers', origin)}`,
    `- Agent instructions: ${absoluteUrl('agent-instructions.md', origin)}`,
    `- LLM decision pack (llms.txt): ${absoluteUrl('llms.txt', origin)}`,
    `- Full LLM catalog: ${absoluteUrl('llms-full.txt', origin)}`,
    `- OpenAPI specification: ${absoluteUrl('openapi.json', origin)}`,
    `- API catalog: ${absoluteUrl('.well-known/api-catalog', origin)}`,
    `- REST API v1 tool catalog: ${root}/api/v1/tools`,
    `- Sitemap: ${absoluteUrl('sitemap-index.xml', origin)}`,
    `- About & methodology: ${absoluteUrl('about', origin)}`,
    '',
  ].join('\n');
}

export function buildNotFoundJson(origin = siteOrigin) {
  const root = origin.replace(/\/$/, '');
  const openapi = absoluteUrl('openapi.json', origin);
  const catalog = `${root}/api/v1/tools`;
  const llms = absoluteUrl('llms.txt', origin);
  const sitemap = absoluteUrl('sitemap-index.xml', origin);
  const developers = absoluteUrl('developers', origin);

  return {
    error: {
      code: 'NOT_FOUND',
      status: 404,
      message: `The requested resource was not found on ${root}.`,
      hint: `Inspect ${openapi} for supported v1 endpoints, ${catalog} for valid tool slugs, or ${developers} for quickstart examples.`,
    },
    type: `${openapi}#not-found`,
    title: 'Resource Not Found',
    status: 404,
    detail:
      'The requested resource does not exist. Use /api/v1/tools to list valid tool slugs or /openapi.json to inspect supported endpoints.',
    links: {
      home: `${root}/`,
      developers,
      openapi,
      apiCatalog: absoluteUrl('.well-known/api-catalog', origin),
      catalog,
      llms,
      sitemap,
    },
  };
}

export function buildApiHealthJson(
  catalog: readonly Tool[] = tools,
  origin = siteOrigin,
  verified = datasetLastVerified,
) {
  return {
    status: 'ok' as const,
    apiVersion: API_VERSION,
    datasetLastVerified: verified,
    toolCount: catalog.length,
    openapi: absoluteUrl('openapi.json', origin),
    developers: absoluteUrl('developers', origin),
  };
}

export function buildApiCatalog(origin = siteOrigin) {
  const root = origin.replace(/\/$/, '');
  return {
    linkset: [
      {
        anchor: `${root}/api/v1`,
        'service-desc': [
          {
            href: absoluteUrl('openapi.json', origin),
            type: 'application/openapi+json;version=3.1',
          },
        ],
        'service-doc': [
          {
            href: absoluteUrl('developers', origin),
            type: 'text/html',
          },
          {
            href: absoluteUrl('llms.txt', origin),
            type: 'text/markdown',
          },
        ],
        status: [
          {
            href: `${root}/api/v1/health`,
            type: 'application/json',
          },
        ],
      },
    ],
  };
}
