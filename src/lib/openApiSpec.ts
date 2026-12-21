import { datasetLastVerified, tools, type Tool } from '../data/tools';
import { siteOrigin } from '../config/site';
import { curator, curatorPerson } from './methodology';
import { siteName } from './pageMeta';
import { absoluteUrl } from './urls';

const OPENAPI_VERSION = '3.1.0';
export const API_VERSION = '1';

const rateLimitHeaders = {
  'RateLimit-Policy': {
    $ref: '#/components/headers/RateLimitPolicy',
  },
  RateLimit: {
    $ref: '#/components/headers/RateLimit',
  },
  'RateLimit-Limit': {
    $ref: '#/components/headers/RateLimitLimit',
  },
  'RateLimit-Remaining': {
    $ref: '#/components/headers/RateLimitRemaining',
  },
  'RateLimit-Reset': {
    $ref: '#/components/headers/RateLimitReset',
  },
  'API-Version': {
    $ref: '#/components/headers/ApiVersion',
  },
};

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
      version: `1.0.0 (${verified})`,
      summary: `Versioned read-only REST API (v1) for ${catalog.length} performance and load testing tools.`,
      description: [
        'Public, unauthenticated read-only REST API for the Performance Testing Tools directory curated by QAInsights.',
        '',
        '## Versioning & Deprecation Policy',
        '- URL path versioning is used for breaking changes (`/api/v1/...`).',
        '- Clients may also send the optional `API-Version: 1` header; responses include `API-Version: 1`.',
        '- Deprecated versions receive at least 90 days of advance notice via standard RFC 8594 `Deprecation` and `Sunset` HTTP response headers and release notes on `/developers/`.',
        '',
        '## Rate Limits',
        '- Public endpoints advertise standard RFC `RateLimit-Policy`, `RateLimit`, `RateLimit-Limit`, `RateLimit-Remaining`, and `RateLimit-Reset` headers (120 requests per 60-second window).',
        '- Exceeded budgets return HTTP `429 Too Many Requests` with a `Retry-After` header and structured JSON error body.',
      ].join('\n'),
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
      contact: {
        name: `${curatorPerson.name} (${curator})`,
        url: 'https://github.com/QAInsights/Performance-Testing-Tools',
      },
    },
    'x-versioning-policy': {
      strategy: 'url-path-and-header',
      currentVersion: 'v1',
      versionHeader: 'API-Version',
      minimumDeprecationNoticeDays: 90,
      deprecationHeaders: ['Deprecation', 'Sunset'],
      documentationUrl: absoluteUrl('developers', origin),
    },
    servers: [
      {
        url: root,
        description: 'Production catalog API host',
      },
    ],
    externalDocs: {
      description:
        'Developer portal, quickstart guides, and interactive sandbox',
      url: absoluteUrl('developers', origin),
    },
    paths: {
      '/api/v1/tools': {
        get: {
          operationId: 'listToolsV1',
          summary: 'List all performance testing tools (v1)',
          description:
            'Returns the complete curated catalog of performance testing tools with metadata, licensing, protocols, deployment models, and lifecycle status.',
          parameters: [{ $ref: '#/components/parameters/ApiVersion' }],
          responses: {
            '200': {
              description: 'Full tool catalog',
              headers: rateLimitHeaders,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ToolCatalogResponse' },
                },
              },
            },
            '429': { $ref: '#/components/responses/RateLimitExceeded' },
          },
        },
      },
      '/api/v1/tools/{slug}': {
        get: {
          operationId: 'getToolBySlugV1',
          summary: 'Get a single performance testing tool by slug (v1)',
          description:
            'Returns the structured JSON record for a single tool. Unknown slugs return HTTP 404 with a structured JSON error payload.',
          parameters: [
            { $ref: '#/components/parameters/ApiVersion' },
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
              headers: rateLimitHeaders,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ToolRecord' },
                },
              },
            },
            '404': { $ref: '#/components/responses/NotFound' },
            '429': { $ref: '#/components/responses/RateLimitExceeded' },
          },
        },
      },
      '/api/v1/health': {
        get: {
          operationId: 'getApiHealthV1',
          summary: 'Get API health and dataset version metadata (v1)',
          parameters: [{ $ref: '#/components/parameters/ApiVersion' }],
          responses: {
            '200': {
              description: 'Service health and catalog metadata',
              headers: rateLimitHeaders,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ApiHealthResponse' },
                },
              },
            },
          },
        },
      },
      '/tools.json': {
        get: {
          operationId: 'listToolsStatic',
          summary: 'Static alias for the full tool catalog JSON',
          responses: {
            '200': {
              description: 'Full tool catalog',
              headers: rateLimitHeaders,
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
          operationId: 'getToolBySlugStatic',
          summary: 'Static alias for a single tool record JSON',
          parameters: [
            {
              name: 'slug',
              in: 'path',
              required: true,
              schema: { type: 'string', pattern: '^[a-z0-9-]+$' },
            },
          ],
          responses: {
            '200': {
              description: 'Tool record',
              headers: rateLimitHeaders,
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ToolRecord' },
                },
              },
            },
            '404': { $ref: '#/components/responses/NotFound' },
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
              content: { 'text/csv': { schema: { type: 'string' } } },
            },
          },
        },
      },
      '/llms.txt': {
        get: {
          operationId: 'getLlmsSummary',
          summary: 'Get the concise LLM decision pack and agent instructions',
          responses: {
            '200': {
              description: 'Concise Markdown catalog and pick matrices',
              content: { 'text/plain': { schema: { type: 'string' } } },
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
      parameters: {
        ApiVersion: {
          name: 'API-Version',
          in: 'header',
          required: false,
          description: 'Optional API major version selector (defaults to 1).',
          schema: { type: 'string', enum: [API_VERSION], default: API_VERSION },
        },
      },
      headers: {
        ApiVersion: {
          description: 'Active API major version serving this response.',
          schema: { type: 'string', example: API_VERSION },
        },
        RateLimitPolicy: {
          description:
            'IETF RateLimit-Policy structured header (quota;window).',
          schema: { type: 'string', example: '"default";q=120;w=60' },
        },
        RateLimit: {
          description: 'IETF RateLimit structured header (remaining;reset).',
          schema: { type: 'string', example: '"default";r=119;t=60' },
        },
        RateLimitLimit: {
          description: 'Maximum requests permitted in the current window.',
          schema: { type: 'integer', example: 120 },
        },
        RateLimitRemaining: {
          description: 'Remaining requests in the current window.',
          schema: { type: 'integer', example: 119 },
        },
        RateLimitReset: {
          description: 'Seconds until the rate-limit window resets.',
          schema: { type: 'integer', example: 60 },
        },
        RetryAfter: {
          description: 'Seconds to wait before retrying after HTTP 429.',
          schema: { type: 'integer', example: 60 },
        },
        Deprecation: {
          description:
            'RFC 8594 / draft-ietf-httpapi-deprecation-header signal when an API version is deprecated.',
          schema: { type: 'string' },
        },
        Sunset: {
          description:
            'RFC 8594 HTTP-date after which a deprecated API version will be retired.',
          schema: { type: 'string', format: 'date-time' },
        },
      },
      responses: {
        NotFound: {
          description: 'Resource not found',
          headers: rateLimitHeaders,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
          },
        },
        RateLimitExceeded: {
          description: 'Rate limit exceeded',
          headers: {
            ...rateLimitHeaders,
            'Retry-After': { $ref: '#/components/headers/RetryAfter' },
          },
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ErrorResponse' },
            },
          },
        },
      },
      schemas: {
        ApiHealthResponse: {
          type: 'object',
          required: [
            'status',
            'apiVersion',
            'datasetLastVerified',
            'toolCount',
            'openapi',
          ],
          properties: {
            status: { type: 'string', enum: ['ok'] },
            apiVersion: { type: 'string' },
            datasetLastVerified: { type: 'string', format: 'date' },
            toolCount: { type: 'integer', minimum: 1 },
            openapi: { type: 'string', format: 'uri' },
            developers: { type: 'string', format: 'uri' },
          },
        },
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
            catalogAddedAt: { type: ['string', 'null'], format: 'date' },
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
                code: {
                  type: 'string',
                  examples: ['NOT_FOUND', 'RATE_LIMITED'],
                },
                status: { type: 'integer', examples: [404, 429] },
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
                developers: { type: 'string', format: 'uri' },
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
                  status: {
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
