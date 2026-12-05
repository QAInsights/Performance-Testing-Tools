import { datasetLastVerified, tools, type Tool } from '../data/tools';
import { siteOrigin } from '../config/site';
import { curator, curatorPerson } from './methodology';
import { homeDescription, seoYear, siteName } from './pageMeta';
import { absoluteUrl } from './urls';

const OPENAPI_VERSION = '3.1.0';

export function buildHomepageMarkdown(
  catalog: readonly Tool[] = tools,
  origin = siteOrigin,
  verified = datasetLastVerified,
): string {
  const categories = [...new Set(catalog.map((tool) => tool.category))];
  const topPicks = catalog
    .filter((tool) => tool.personalPick || tool.generalPick)
    .slice(0, 12);

  return [
    `# ${siteName}`,
    '',
    `> ${homeDescription(catalog)}`,
    '',
    `Curated directory of ${catalog.length} performance and load testing tools (${seoYear}) from ${curator}, maintained by ${curatorPerson.name}.`,
    '',
    `- Canonical: ${origin.replace(/\/$/, '')}/`,
    `- Dataset last verified: ${verified}`,
    `- OpenAPI specification: ${absoluteUrl('openapi.json', origin)}`,
    `- API catalog (RFC 9727): ${absoluteUrl('.well-known/api-catalog', origin)}`,
    `- JSON catalog: ${absoluteUrl('tools.json', origin)}`,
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
    '## Machine-readable endpoints',
    '',
    `- Full tool catalog JSON: \`GET ${absoluteUrl('tools.json', origin)}\``,
    `- Single tool record JSON: \`GET ${origin.replace(/\/$/, '')}/tools/{slug}.json\``,
    `- Per-tool Markdown mirror: \`GET ${origin.replace(/\/$/, '')}/tools/{slug}.md\``,
    `- OpenAPI 3.1 schema: \`GET ${absoluteUrl('openapi.json', origin)}\``,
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
    `- LLM decision pack (llms.txt): ${absoluteUrl('llms.txt', origin)}`,
    `- Full LLM catalog: ${absoluteUrl('llms-full.txt', origin)}`,
    `- OpenAPI specification: ${absoluteUrl('openapi.json', origin)}`,
    `- API catalog: ${absoluteUrl('.well-known/api-catalog', origin)}`,
    `- JSON tool catalog: ${absoluteUrl('tools.json', origin)}`,
    `- Sitemap: ${absoluteUrl('sitemap-index.xml', origin)}`,
    `- About & methodology: ${absoluteUrl('about', origin)}`,
    '',
  ].join('\n');
}

export function buildNotFoundJson(origin = siteOrigin) {
  const root = origin.replace(/\/$/, '');
  const openapi = absoluteUrl('openapi.json', origin);
  const catalog = absoluteUrl('tools.json', origin);
  const llms = absoluteUrl('llms.txt', origin);
  const sitemap = absoluteUrl('sitemap-index.xml', origin);

  return {
    error: {
      code: 'NOT_FOUND',
      status: 404,
      message: `The requested resource was not found on ${root}.`,
      hint: `Inspect ${openapi} for supported endpoints, ${catalog} for valid tool slugs, or ${llms} for the full Markdown index.`,
    },
    type: `${openapi}#not-found`,
    title: 'Resource Not Found',
    status: 404,
    detail:
      'The requested resource does not exist. Use /tools.json to list valid tool slugs or /openapi.json to inspect supported endpoints.',
    links: {
      home: `${root}/`,
      openapi,
      apiCatalog: absoluteUrl('.well-known/api-catalog', origin),
      catalog,
      llms,
      sitemap,
    },
  };
}

export function buildApiCatalog(origin = siteOrigin) {
  const root = origin.replace(/\/$/, '');
  return {
    linkset: [
      {
        anchor: `${root}/tools.json`,
        'service-desc': [
          {
            href: absoluteUrl('openapi.json', origin),
            type: 'application/openapi+json;version=3.1',
          },
        ],
        'service-doc': [
          {
            href: absoluteUrl('llms.txt', origin),
            type: 'text/markdown',
          },
          {
            href: `${root}/`,
            type: 'text/html',
          },
        ],
      },
    ],
  };
}

export function buildOpenApiSpec(
  catalog: readonly Tool[] = tools,
  origin = siteOrigin,
  verified = datasetLastVerified,
) {
  const root = origin.replace(/\/$/, '');
  const sampleSlugs = catalog.slice(0, 5).map((tool) => tool.slug);

  return {
    openapi: OPENAPI_VERSION,
    info: {
      title: `${siteName} Catalog API`,
      version: verified,
      summary: `Read-only catalog API for ${catalog.length} performance and load testing tools.`,
      description:
        'Public, unauthenticated read-only JSON, CSV, RSS, and Markdown endpoints for the Performance Testing Tools directory curated by QAInsights.',
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
      contact: {
        name: `${curatorPerson.name} (${curator})`,
        url: 'https://github.com/QAInsights/Performance-Testing-Tools',
      },
    },
    servers: [
      {
        url: root,
        description: 'Production catalog host',
      },
    ],
    externalDocs: {
      description: 'LLM-ready directory guide and methodology',
      url: absoluteUrl('llms.txt', origin),
    },
    paths: {
      '/tools.json': {
        get: {
          operationId: 'listTools',
          summary: 'List all performance testing tools',
          description:
            'Returns the complete curated catalog of performance testing tools with metadata, licensing, protocols, deployment models, and lifecycle status.',
          responses: {
            '200': {
              description: 'Full tool catalog',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ToolCatalogResponse' },
                },
              },
            },
          },
        },
      },
      '/tools/{slug}.json': {
        get: {
          operationId: 'getToolBySlug',
          summary: 'Get a single performance testing tool by slug',
          description:
            'Returns the structured JSON record for a single tool in the directory. Unknown slugs return HTTP 404 with a structured JSON error payload.',
          parameters: [
            {
              name: 'slug',
              in: 'path',
              required: true,
              description: `URL slug of the tool (for example: ${sampleSlugs.join(', ')}).`,
              schema: {
                type: 'string',
                pattern: '^[a-z0-9-]+$',
                examples: sampleSlugs,
              },
            },
          ],
          responses: {
            '200': {
              description: 'Tool record',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ToolRecord' },
                },
              },
            },
            '404': {
              description: 'Tool slug not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/state-of-performance-tools.csv': {
        get: {
          operationId: 'downloadDatasetCsv',
          summary: 'Download the directory dataset as CSV',
          responses: {
            '200': {
              description: 'UTF-8 CSV export of all catalog records',
              content: {
                'text/csv': {
                  schema: { type: 'string' },
                },
              },
            },
          },
        },
      },
      '/llms.txt': {
        get: {
          operationId: 'getLlmsSummary',
          summary: 'Get the concise LLM decision pack in Markdown',
          responses: {
            '200': {
              description: 'Concise Markdown catalog and pick matrices',
              content: {
                'text/plain': {
                  schema: { type: 'string' },
                },
              },
            },
          },
        },
      },
      '/llms-full.txt': {
        get: {
          operationId: 'getLlmsFullCatalog',
          summary: 'Get the full per-tool answer-card catalog in Markdown',
          responses: {
            '200': {
              description: 'Expanded Markdown catalog for every tool',
              content: {
                'text/plain': {
                  schema: { type: 'string' },
                },
              },
            },
          },
        },
      },
      '/feed.xml': {
        get: {
          operationId: 'getRssFeed',
          summary: 'Get the RSS 2.0 feed of reviews, guides, and comparisons',
          responses: {
            '200': {
              description: 'RSS 2.0 XML document',
              content: {
                'application/rss+xml': {
                  schema: { type: 'string' },
                },
              },
            },
          },
        },
      },
      '/.well-known/api-catalog': {
        get: {
          operationId: 'getApiCatalog',
          summary: 'Get the RFC 9727 API catalog linkset',
          responses: {
            '200': {
              description: 'RFC 9727 linkset+json document',
              content: {
                'application/linkset+json': {
                  schema: { $ref: '#/components/schemas/ApiCatalogResponse' },
                },
              },
            },
          },
        },
      },
    },
    components: {
      schemas: {
        ToolCatalogResponse: {
          type: 'object',
          required: ['generatedAt', 'datasetLastVerified', 'count', 'tools'],
          properties: {
            generatedAt: { type: 'string', format: 'date-time' },
            datasetLastVerified: { type: 'string', format: 'date' },
            count: { type: 'integer', minimum: 1 },
            tools: {
              type: 'array',
              items: { $ref: '#/components/schemas/ToolRecord' },
            },
          },
        },
        ToolRecord: {
          type: 'object',
          required: [
            'slug',
            'name',
            'vendor',
            'url',
            'description',
            'category',
            'license',
            'pricingModel',
            'deployment',
            'scriptingLanguages',
            'protocols',
            'osSupport',
            'status',
            'personalPick',
            'generalPick',
            'featured',
            'tags',
            'directoryUrl',
          ],
          properties: {
            slug: { type: 'string' },
            name: { type: 'string' },
            vendor: { type: 'string' },
            url: { type: 'string', format: 'uri' },
            repoUrl: { type: ['string', 'null'], format: 'uri' },
            description: { type: 'string' },
            category: { type: 'string' },
            license: { type: 'string' },
            pricingModel: { type: 'string' },
            deployment: { type: 'string' },
            scriptingLanguages: { type: 'array', items: { type: 'string' } },
            protocols: { type: 'array', items: { type: 'string' } },
            osSupport: { type: 'array', items: { type: 'string' } },
            firstReleased: { type: ['integer', 'null'] },
            status: { type: 'string' },
            successor: { type: ['string', 'null'] },
            personalPick: { type: 'boolean' },
            generalPick: { type: 'boolean' },
            featured: { type: 'boolean' },
            tags: { type: 'array', items: { type: 'string' } },
            directoryUrl: { type: 'string', format: 'uri' },
          },
        },
        ErrorResponse: {
          type: 'object',
          required: ['error', 'type', 'title', 'status', 'detail', 'links'],
          properties: {
            error: {
              type: 'object',
              required: ['code', 'status', 'message', 'hint'],
              properties: {
                code: { type: 'string', examples: ['NOT_FOUND'] },
                status: { type: 'integer', examples: [404] },
                message: { type: 'string' },
                hint: { type: 'string' },
              },
            },
            type: { type: 'string', format: 'uri' },
            title: { type: 'string' },
            status: { type: 'integer' },
            detail: { type: 'string' },
            links: {
              type: 'object',
              properties: {
                home: { type: 'string', format: 'uri' },
                openapi: { type: 'string', format: 'uri' },
                apiCatalog: { type: 'string', format: 'uri' },
                catalog: { type: 'string', format: 'uri' },
                llms: { type: 'string', format: 'uri' },
                sitemap: { type: 'string', format: 'uri' },
              },
            },
          },
        },
        ApiCatalogResponse: {
          type: 'object',
          required: ['linkset'],
          properties: {
            linkset: {
              type: 'array',
              items: {
                type: 'object',
                required: ['anchor', 'service-desc'],
                properties: {
                  anchor: { type: 'string', format: 'uri' },
                  'service-desc': {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['href'],
                      properties: {
                        href: { type: 'string', format: 'uri' },
                        type: { type: 'string' },
                      },
                    },
                  },
                  'service-doc': {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['href'],
                      properties: {
                        href: { type: 'string', format: 'uri' },
                        type: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}
