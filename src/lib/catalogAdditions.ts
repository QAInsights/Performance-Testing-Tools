import type { Tool } from '../data/tools';

export const RECENT_CATALOG_ADDITION_DAYS = 45;

const DAY_MS = 24 * 60 * 60 * 1000;

type CatalogDatedTool = Tool & { catalogAddedAt: string };

const additionDate = (value: string) => new Date(`${value}T00:00:00Z`);

const hasCatalogAdditionDate = (tool: Tool): tool is CatalogDatedTool =>
  typeof tool.catalogAddedAt === 'string' && tool.catalogAddedAt.length > 0;

export function isRecentAddition(
  value: string | undefined,
  now = new Date(),
  withinDays = RECENT_CATALOG_ADDITION_DAYS,
) {
  if (!value) return false;
  const age = now.getTime() - additionDate(value).getTime();
  return age >= 0 && age <= withinDays * DAY_MS;
}

export function recentCatalogAdditions(
  catalog: readonly Tool[],
  {
    limit = 3,
    now = new Date(),
    withinDays = RECENT_CATALOG_ADDITION_DAYS,
  }: { limit?: number; now?: Date; withinDays?: number } = {},
): CatalogDatedTool[] {
  return catalog
    .filter(hasCatalogAdditionDate)
    .filter((tool) => isRecentAddition(tool.catalogAddedAt, now, withinDays))
    .sort(
      (left, right) =>
        right.catalogAddedAt.localeCompare(left.catalogAddedAt) ||
        left.name.localeCompare(right.name),
    )
    .slice(0, limit);
}

export function formatCatalogAdditionDate(value: string): string {
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
    year: 'numeric',
  }).format(additionDate(value));
}
