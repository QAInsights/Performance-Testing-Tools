import type { APIRoute } from 'astro';
import { orderedTools, profileFor } from '../../lib/catalogData';
import { batchSize } from '../../lib/catalog';

export function getStaticPaths() {
  return Array.from(
    { length: Math.ceil(orderedTools.length / batchSize) },
    (_, batch) => ({ params: { batch: String(batch) } }),
  );
}

export const GET: APIRoute = ({ params }) => {
  const start = Number(params.batch) * batchSize;
  return Response.json(
    Object.fromEntries(
      orderedTools
        .slice(start, start + batchSize)
        .map((tool) => [tool.slug, profileFor(tool)]),
    ),
  );
};
