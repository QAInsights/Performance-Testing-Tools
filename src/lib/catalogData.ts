import { tools, type Tool } from '../data/tools';
import { getReview } from '../data/reviews';
import { buildToolFaq } from './toolFaq';
import { batchSize, type Entry, type Profile } from './catalog';

const lead = [
  'apache-jmeter',
  'grafana-k6',
  'gatling',
  'locust',
  'artillery',
  'blazemeter',
  'azure-load-testing',
  'thunder-client',
  'browserstack-load-testing',
  'aws-distributed-load-testing',
];
const rank = (tool: Tool) =>
  lead.includes(tool.slug) ? lead.indexOf(tool.slug) : lead.length;
export const orderedTools = [...tools].sort((a, b) => rank(a) - rank(b));

export function profileFor(tool: Tool): Profile {
  const { description, longDescription, url, osSupport, pricingModel } = tool;
  const review = getReview(tool.slug);
  return {
    description,
    longDescription,
    url,
    osSupport,
    pricingModel,
    faq: buildToolFaq(tool, tools),
    review: review && {
      handsOn: review.handsOn,
      reviewedAt: review.reviewedAt,
      verdict: review.verdict,
      pickWhen: review.pickWhen,
      skipWhen: review.skipWhen,
      ratings: review.ratings,
    },
  };
}

// The client needs facets and names for every match, even before a card is loaded.
export function directoryIndex(category?: string): Entry[] {
  const index: Entry[] = [];
  let visibleCount = 0;
  orderedTools.forEach((tool, i) => {
    const visible = !category || category === tool.category;
    const {
      slug,
      name,
      category: group,
      license,
      deployment,
      protocols,
      scriptingLanguages,
      status,
      catalogAddedAt,
      vendor,
      firstReleased,
    } = tool;
    const review = getReview(slug);
    const pick = [
      tool.personalPick ? 'personal' : '',
      tool.generalPick ? 'general' : '',
    ].filter(Boolean);
    index.push({
      slug,
      name,
      category: group,
      license,
      deployment,
      protocols,
      scriptingLanguages,
      status,
      catalogAddedAt,
      vendor,
      firstReleased,
      pick,
      batch: Math.floor(i / batchSize),
      reviewKind: review
        ? review.handsOn
          ? 'Hands-on review'
          : 'Desk review'
        : undefined,
      tags: tool.tags,
      profile:
        visible && visibleCount < batchSize ? profileFor(tool) : undefined,
    });
    if (visible) visibleCount++;
  });
  return index;
}
