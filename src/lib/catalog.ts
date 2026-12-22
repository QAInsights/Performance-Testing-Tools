import { isRecentAddition } from './catalogAdditions';
import type { Tool } from '../data/tools';
import type { ToolReview } from '../data/reviews';
import type { FaqItem } from './toolFaq';
import { realValues } from './metadataValues';

export const batchSize = 12;
export const sortLabels = {
  default: 'Default',
  name: 'Name A–Z',
  descending: 'Name Z–A',
  newest: 'Newest first',
  category: 'Category',
  vendor: 'Vendor',
  released: 'First released',
};
export const labels = {
  category: 'Category',
  license: 'License',
  deployment: 'Deployment',
  protocols: 'Protocol',
  scriptingLanguages: 'Scripting language',
  status: 'Lifecycle',
  pick: 'Curator picks',
};
export type Facet = keyof typeof labels;
export type Filter = { k: Facet; v: string };
export const groups = Object.keys(labels) as Facet[];
export const queryKey = (key: Facet) =>
  key === 'scriptingLanguages'
    ? 'language'
    : key === 'protocols'
      ? 'protocol'
      : key;

export type Profile = Pick<
  Tool,
  'description' | 'longDescription' | 'url' | 'osSupport' | 'pricingModel'
> & {
  review?: Pick<
    ToolReview,
    'handsOn' | 'reviewedAt' | 'verdict' | 'pickWhen' | 'skipWhen' | 'ratings'
  >;
  faq: FaqItem[];
};
export type Entry = Pick<
  Tool,
  | 'slug'
  | 'name'
  | 'category'
  | 'license'
  | 'deployment'
  | 'protocols'
  | 'scriptingLanguages'
  | 'status'
  | 'catalogAddedAt'
  | 'vendor'
  | 'firstReleased'
  | 'tags'
> & {
  batch: number;
  summary: string;
  pick: string[];
  reviewKind?: string;

  profile?: Profile;
};
export function createState() {
  return {
    query: '',
    tab: 'All tools',
    sort: 'default',
    filter: [] as Filter[],
    picked: [] as string[],
    saved: [] as string[],
  };
}
export type DirectoryState = ReturnType<typeof createState>;
export function matches(t: Entry, key: Facet, value: string) {
  const field = t[key];
  return Array.isArray(field) ? field.includes(value) : field === value;
}
function searchableText(tool: Entry) {
  return [
    tool.name,
    tool.summary,
    tool.vendor,
    tool.category,
    tool.license,
    tool.deployment,
    ...realValues(tool.protocols),
    ...realValues(tool.scriptingLanguages),
    ...tool.tags,
  ]
    .join(' ')
    .toLowerCase();
}

export function results(
  tools: Entry[],
  state: DirectoryState,
  ignore?: Facet,
  tab = state.tab,
) {
  const terms = state.query.toLowerCase().trim().split(/\s+/);
  const facets = groups
    .filter((k) => k !== ignore)
    .map((k) => state.filter.filter((f) => f.k === k))
    .filter((options) => options.length);
  const rows = tools.filter((t) => {
    if (state.query) {
      const keywords = searchableText(t);
      if (!terms.every((term) => keywords.includes(term))) return false;
    }
    if (tab === 'Saved' && !state.saved.includes(t.slug)) return false;
    if (tab === 'Reviewed' && !t.reviewKind) return false;
    if (tab === 'Recently added' && !isRecentAddition(t.catalogAddedAt))
      return false;
    return facets.every((options) => options.some((f) => matches(t, f.k, f.v)));
  });
  const { sort } = state;
  if (sort === 'default') return rows;
  return rows.sort((a, b) => {
    if (sort === 'released')
      return (a.firstReleased ?? Infinity) - (b.firstReleased ?? Infinity);
    if (sort === 'newest')
      return (b.catalogAddedAt || '').localeCompare(a.catalogAddedAt || '');
    if (sort === 'descending')
      return b.name.localeCompare(a.name, undefined, { numeric: true });
    const key = sort === 'category' || sort === 'vendor' ? sort : 'name';
    return a[key].localeCompare(b[key], undefined, { numeric: true });
  });
}
