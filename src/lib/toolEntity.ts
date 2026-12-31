import type { Tool } from '../data/tools';
import type { EnrichmentEntry } from './enrichmentData';
import { realValues } from './metadataValues';

const answerAbbreviations = new Set([
  'approx.',
  'dr.',
  'e.g.',
  'etc.',
  'i.e.',
  'inc.',
  'ltd.',
  'mr.',
  'mrs.',
  'ms.',
  'prof.',
  'st.',
  'u.k.',
  'u.s.',
  'vs.',
]);

export function splitAnswer(
  text: string,
  maxWords = 55,
): { summary: string; rest: string } {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return { summary: '', rest: '' };

  const sentences: string[] = [];
  let sentenceStart = 0;
  for (const match of normalized.matchAll(/([.!?]+)(?:["'”’)\]]*)(?=\s+|$)/g)) {
    const boundary = match.index! + match[1].length;
    const lastToken =
      normalized
        .slice(sentenceStart, boundary)
        .trim()
        .split(/\s+/)
        .at(-1)
        ?.toLowerCase() ?? '';
    if (match[1] === '.' && answerAbbreviations.has(lastToken)) continue;

    const end = match.index! + match[0].length;
    sentences.push(normalized.slice(sentenceStart, end).trim());
    sentenceStart = end;
  }
  if (sentenceStart < normalized.length) {
    sentences.push(normalized.slice(sentenceStart).trim());
  }
  if (!sentences.length) sentences.push(normalized);

  const wordLimit = Math.max(1, Math.floor(maxWords));
  const wordCount = (sentence: string) =>
    sentence.split(/\s+/).filter(Boolean).length;
  const firstSentence = sentences[0] ?? normalized;
  if (wordCount(firstSentence) > wordLimit) {
    return { summary: firstSentence, rest: sentences.slice(1).join(' ') };
  }

  let included = 1;
  let includedWords = wordCount(firstSentence);
  while (included < sentences.length) {
    const nextWords = wordCount(sentences[included]);
    if (includedWords + nextWords > wordLimit) break;
    includedWords += nextWords;
    included += 1;
  }
  return {
    summary: sentences.slice(0, included).join(' '),
    rest: sentences.slice(included).join(' '),
  };
}

const normalizeSuccessor = (value: string) =>
  value
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function findSuccessorTool(
  successor: string | undefined,
  catalog: Tool[],
  selfSlug: string,
): Tool | undefined {
  if (!successor) return undefined;

  const normalizedSuccessor = normalizeSuccessor(successor);
  if (!normalizedSuccessor || normalizedSuccessor === 'no verified successor') {
    return undefined;
  }

  const candidates = catalog.filter((candidate) => candidate.slug !== selfSlug);
  const exactMatch = candidates.find(
    (candidate) =>
      normalizeSuccessor(candidate.name) === normalizedSuccessor ||
      normalizeSuccessor(candidate.slug) === normalizedSuccessor,
  );
  if (exactMatch) return exactMatch;

  let bestMatch: Tool | undefined;
  let bestNameLength = 2;
  for (const candidate of candidates) {
    const normalizedName = normalizeSuccessor(candidate.name);
    if (
      normalizedName.length > bestNameLength &&
      normalizedSuccessor.endsWith(` ${normalizedName}`)
    ) {
      bestMatch = candidate;
      bestNameLength = normalizedName.length;
    }
  }
  return bestMatch;
}

/** Visible AEO answer box (about 40-60 words). */
export function toolAnswerBox(
  tool: Tool,
  enrichment?: EnrichmentEntry,
): string {
  const about = enrichment?.about || tool.longDescription || tool.description;
  const core = about.replace(/\s+/g, ' ').trim();
  const words = core.split(/\s+/);
  const trimmed =
    words.length > 55
      ? `${words
          .slice(0, 55)
          .join(' ')
          .replace(/[,:;]?$/, '')}.`
      : core;
  const status =
    tool.status === 'Discontinued'
      ? tool.successor
        ? ` Status: discontinued; successor ${tool.successor}.`
        : ' Status: discontinued.'
      : '';
  return `${trimmed}${status}`.replace(/\s+/g, ' ').trim();
}

export function bestFor(tool: Tool): string[] {
  const items: string[] = [];
  if (tool.category === 'Micro-benchmark CLI') {
    items.push('Quick HTTP or protocol micro-benchmarks from a single machine');
  } else if (tool.category === 'Cloud Load Testing') {
    items.push(
      'Teams that want managed load generation without operating injectors',
    );
  } else if (tool.category === 'Enterprise Suite') {
    items.push(
      'Enterprise programs that need suite-level analysis and governance',
    );
  } else if (tool.category === 'Protocol/API Load') {
    items.push('API and protocol throughput or latency campaigns');
  } else if (tool.category === 'AI/LLM Inference') {
    items.push(
      'Token-level latency and throughput benchmarks against LLM inference endpoints',
    );
  } else if (tool.category === 'Database Benchmarking') {
    items.push(
      'Database throughput, transaction latency, and capacity benchmarks',
    );
  } else if (tool.category === 'Code Benchmarking') {
    items.push('Repeatable method, function, and command runtime benchmarks');
  } else if (tool.category === 'Results Analysis') {
    items.push(
      'Teams that already run performance tests and want to make sense of the results',
    );
  } else {
    items.push(
      `${tool.category} scenarios across typical web and service stacks`,
    );
  }

  if (tool.license === 'Open Source') {
    items.push(
      'Teams that prefer open-source licensing and self-hosting options',
    );
  } else if (tool.license === 'Freemium') {
    items.push(
      tool.category === 'Results Analysis'
        ? 'Teams that want to try a free version before paying for more'
        : 'Teams that want a free tier before committing to paid capacity',
    );
  } else {
    items.push(
      'Organizations budgeting for commercial licenses or subscriptions',
    );
  }

  const languages = realValues(tool.scriptingLanguages);
  if (languages.length && tool.category !== 'Results Analysis') {
    items.push(
      `Groups comfortable scripting in ${languages.slice(0, 3).join(', ')}`,
    );
  }
  return items.slice(0, 4);
}

export function notBestFor(tool: Tool): string[] {
  const items: string[] = [];
  if (tool.status === 'Discontinued') {
    items.push(
      'New greenfield programs (prefer an active successor or alternative)',
    );
  }
  if (tool.category === 'Micro-benchmark CLI') {
    items.push(
      'Full multi-protocol enterprise journeys and rich business-flow reporting',
    );
  }
  if (tool.category === 'Results Analysis') {
    items.push('Teams looking for a load generator');
  }
  if (tool.deployment === 'Cloud') {
    items.push('Strictly air-gapped environments with no approved cloud path');
  }
  if (tool.deployment === 'Self-hosted') {
    items.push(
      tool.category === 'Results Analysis'
        ? "Teams that don't want to host and maintain another application"
        : 'Teams unwilling to operate generators, results storage, and scaling',
    );
  }
  if (tool.license === 'Commercial') {
    items.push('Projects that require a fully free open-source stack only');
  }
  if (!items.length) {
    items.push(
      'Workloads outside the listed protocols or languages without a proof-of-concept',
    );
  }
  return items.slice(0, 4);
}

export function architectureLine(tool: Tool): string {
  const languages = realValues(tool.scriptingLanguages);
  const langs = languages.length
    ? languages.join(', ')
    : 'languages not fully recorded';
  if (tool.category === 'Micro-benchmark CLI') {
    return `${tool.name} is typically driven as a CLI micro-benchmark with ${langs}. It favors single-host or simple distributed runs rather than enterprise controller grids.`;
  }
  if (tool.category === 'Database Benchmarking') {
    return `${tool.name} is operated as a database benchmark with ${langs}. Workload definitions and database sessions determine concurrency, while results focus on throughput and latency rather than browser journeys.`;
  }
  if (tool.category === 'Code Benchmarking') {
    return `${tool.name} is operated as a code benchmark harness with ${langs}. It isolates functions, methods, or commands and applies repeated measurements, warmups, and statistical comparison rather than generating protocol traffic.`;
  }
  if (tool.category === 'Results Analysis') {
    const form =
      tool.deployment === 'Cloud'
        ? 'a cloud service'
        : `${tool.deployment.toLowerCase()} software`;
    return `${tool.name} is ${form} that works with data recorded by other tools. It generates no load itself, so you have no test scripts to write and no injectors to size.`;
  }
  if (tool.deployment === 'Cloud') {
    return `${tool.name} runs as a cloud service: scenarios use ${langs}, while generators and orchestration are vendor-managed.`;
  }
  return `${tool.name} is commonly operated as ${tool.deployment.toLowerCase()} software with scenario authoring in ${langs}. Concurrency and distribution depend on how you size workers or injectors.`;
}
