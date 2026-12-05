/* global URL */
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { tools, datasetLastVerified } = await import('../src/data/tools.ts');
const { siteOrigin } = await import('../src/config/site.ts');
const { buildLlmsFullTxt, buildLlmsTxt } = await import(
  '../src/lib/llmsGenerated.ts'
);
const {
  buildAgentInstructionsMarkdown,
  buildApiCatalog,
  buildApiHealthJson,
  buildHomepageMarkdown,
  buildNotFoundJson,
  buildNotFoundMarkdown,
  buildOpenApiSpec,
} = await import('../src/lib/agentReadiness.ts');

const root = fileURLToPath(new URL('..', import.meta.url));
const publicDir = resolve(root, 'public');
const wellKnownDir = resolve(publicDir, '.well-known');
await mkdir(wellKnownDir, { recursive: true });

const options = { datasetLastVerified, seoYear: 2026 };
const llmsTxt = buildLlmsTxt(tools, siteOrigin, options);
const llmsFull = buildLlmsFullTxt(tools, siteOrigin, options);
const homepageMd = buildHomepageMarkdown(
  tools,
  siteOrigin,
  datasetLastVerified,
);
const agentInstructionsMd = buildAgentInstructionsMarkdown(
  tools,
  siteOrigin,
  datasetLastVerified,
);
const notFoundMd = buildNotFoundMarkdown(siteOrigin);
const notFoundJson = `${JSON.stringify(buildNotFoundJson(siteOrigin), null, 2)}\n`;
const apiHealthJson = `${JSON.stringify(
  buildApiHealthJson(tools, siteOrigin, datasetLastVerified),
  null,
  2,
)}\n`;
const openApiJson = `${JSON.stringify(
  buildOpenApiSpec(tools, siteOrigin, datasetLastVerified),
  null,
  2,
)}\n`;
const apiCatalogJson = `${JSON.stringify(buildApiCatalog(siteOrigin), null, 2)}\n`;

await writeFile(resolve(publicDir, 'llms.txt'), llmsTxt);
await writeFile(resolve(publicDir, 'llms-full.txt'), llmsFull);
await writeFile(resolve(wellKnownDir, 'llms.txt'), llmsTxt);
await writeFile(resolve(publicDir, 'index.md'), homepageMd);
await writeFile(
  resolve(publicDir, 'agent-instructions.md'),
  agentInstructionsMd,
);
await writeFile(resolve(publicDir, '404.md'), notFoundMd);
await writeFile(resolve(publicDir, '404.json'), notFoundJson);
await writeFile(resolve(publicDir, 'api-health.json'), apiHealthJson);
await writeFile(resolve(publicDir, 'openapi.json'), openApiJson);
await writeFile(resolve(wellKnownDir, 'api-catalog'), apiCatalogJson);
