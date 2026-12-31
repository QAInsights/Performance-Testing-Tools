import { datasetLastVerified, tools, type Tool } from '../data/tools';
import type { ToolReview } from '../data/reviews';
import type { EnrichmentEntry } from './enrichmentData';
import { organizationProfile } from './organization';
import { curatorPerson } from './methodology';
import { siteName } from './pageMeta';
import { buildToolFaq, type FaqItem } from './toolFaq';
import { absoluteUrl } from './urls';
import { canonicalBase } from '../config/site';
import { sitemapLastmod } from './sitemap';
import { realValues } from './metadataValues';

export function toolItemList(items: Tool[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: items.map((tool, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: tool.name,
      url: absoluteUrl(`tools/${tool.slug}`),
    })),
  };
}

function softwareOffer(tool: Tool) {
  if (tool.license === 'Open Source') {
    return {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
    };
  }
  if (tool.license === 'Freemium') {
    return {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      description:
        tool.category === 'Results Analysis'
          ? tool.pricingModel
          : 'Free tier available; paid plans for higher capacity',
      availability: 'https://schema.org/InStock',
    };
  }
  return {
    '@type': 'Offer',
    availability: 'https://schema.org/InStock',
    priceSpecification: {
      '@type': 'PriceSpecification',
      priceCurrency: 'USD',
      description: 'Contact vendor for pricing',
    },
    description: tool.pricingModel || 'Contact for pricing',
  };
}

export function toolSoftwareApplication(
  tool: Tool,
  enrichment?: EnrichmentEntry,
) {
  const sameAs = [tool.url, tool.repoUrl].filter((url): url is string =>
    Boolean(url),
  );
  const version = enrichment?.latestRelease?.version;
  const dateModified =
    enrichment?.fetchedAt?.slice(0, 10) || datasetLastVerified;
  const protocols = realValues(tool.protocols);
  const keywords = [
    ...new Set([tool.name, tool.category, ...tool.tags, ...protocols]),
  ].join(', ');

  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: tool.name,
    applicationCategory: tool.category,
    operatingSystem: tool.osSupport.join(', ') || undefined,
    description: tool.description,
    url: absoluteUrl(`tools/${tool.slug}`),
    image: absoluteUrl(`og/${tool.slug}.png`),
    dateModified,
    applicationSubCategory: tool.category,
    featureList: enrichment?.features?.length ? enrichment.features : undefined,
    softwareRequirements: protocols.length ? protocols.join(', ') : undefined,
    keywords,
    isPartOf: {
      '@type': 'WebSite',
      name: siteName,
      url: absoluteUrl(''),
    },
    downloadUrl: tool.url,
    softwareVersion: version || undefined,
    offers: softwareOffer(tool),
    author: {
      '@type': 'Organization',
      name: enrichment?.authorOrCompany || tool.vendor,
    },
    publisher: {
      '@type': 'Organization',
      name: enrichment?.authorOrCompany || tool.vendor,
    },
    sameAs: sameAs.length ? sameAs : undefined,
  };
}

export function toolReview(
  tool: Tool,
  review: ToolReview,
  reviewUrl = absoluteUrl(`reviews/${tool.slug}`),
) {
  const notes = (items: readonly string[]) => ({
    '@type': 'ItemList',
    itemListElement: items.map((name, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
    })),
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'Review',
    itemReviewed: {
      '@type': 'SoftwareApplication',
      name: tool.name,
      url: absoluteUrl(`tools/${tool.slug}`),
    },
    url: reviewUrl,
    author: {
      '@type': 'Person',
      ...curatorPerson,
    },
    datePublished: review.reviewedAt,
    reviewBody: review.verdict,
    positiveNotes: notes(review.pros),
    negativeNotes: notes(review.cons),
  };
}

export function reviewsItemList(reviews: readonly ToolReview[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: reviews.map((review, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name:
        tools.find((tool) => tool.slug === review.slug)?.name || review.slug,
      url: absoluteUrl(`reviews/${review.slug}`),
    })),
  };
}

export function toolFaq(
  tool: Tool,
  catalog: readonly Tool[] = [],
  items?: FaqItem[],
  enrichment?: EnrichmentEntry,
) {
  const faqItems =
    items ?? buildToolFaq(tool, catalog.length ? catalog : [tool]);
  const dateModified =
    enrichment?.fetchedAt?.slice(0, 10) || datasetLastVerified;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    dateModified,
    author: {
      '@type': 'Person',
      ...curatorPerson,
    },
    publisher: {
      '@type': 'Organization',
      name: organizationProfile.name,
      url: organizationProfile.url,
    },
    mainEntity: faqItems.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

export function articleSchema({
  headline,
  description,
  path,
  about = [],
}: {
  headline: string;
  description: string;
  path: string;
  about?: Tool[];
}) {
  const url = absoluteUrl(path);
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline,
    description,
    url,
    mainEntityOfPage: url,
    dateModified: sitemapLastmod(url, canonicalBase),
    author: { '@type': 'Person', ...curatorPerson },
    publisher: {
      '@type': 'Organization',
      name: organizationProfile.name,
      url: organizationProfile.url,
    },
    ...(about.length
      ? {
          about: about.map((tool) => ({
            '@type': 'SoftwareApplication',
            name: tool.name,
            url: absoluteUrl(`tools/${tool.slug}`),
          })),
        }
      : {}),
  };
}

export function breadcrumbs(items: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export {
  organizationSchema,
  websiteSchema,
  datasetSchema,
} from './organization';
