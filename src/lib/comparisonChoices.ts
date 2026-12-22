import type { Tool } from '../data/tools';
import { realValues } from './metadataValues';

const joinOr = (values: readonly string[]) =>
  values.length > 1
    ? `${values.slice(0, -1).join(', ')} or ${values.at(-1)}`
    : values[0];

const hasFreeOffer = (tool: Tool) =>
  /\bfree\b(?! trial)/i.test(tool.pricingModel);

/** Catalog-backed reasons to pick `tool` over `other`, omitting shared traits. */
export function chooseReasons(tool: Tool, other: Tool): string[] {
  const reasons: string[] = [];

  if (tool.license !== other.license) {
    if (tool.license === 'Open Source') {
      reasons.push('You need a free, self-supported stack.');
    } else if (other.license === 'Open Source') {
      reasons.push(
        hasFreeOffer(tool)
          ? 'You want vendor support and a free option to start with.'
          : 'You can fund a commercial plan for vendor support.',
      );
    } else if (hasFreeOffer(tool) && !hasFreeOffer(other)) {
      reasons.push('You want a free tier before paying for capacity.');
    }
  }

  if (tool.deployment === 'Hybrid' && other.deployment !== 'Hybrid') {
    reasons.push('You want the option of self-hosted or vendor-hosted runs.');
  } else if (
    tool.deployment === 'Cloud' &&
    other.deployment === 'Self-hosted'
  ) {
    reasons.push('You want the vendor to run the load generators.');
  } else if (
    tool.deployment === 'Self-hosted' &&
    other.deployment === 'Cloud'
  ) {
    reasons.push('You need to run load generators on your own infrastructure.');
  }

  const otherProtocols = new Set(realValues(other.protocols));
  const unique = realValues(tool.protocols).filter(
    (protocol) => !otherProtocols.has(protocol),
  );
  if (unique.length) {
    reasons.push(
      `You test ${joinOr(unique.slice(0, 4))}. Only ${tool.name} records support for ${unique.length > 1 ? 'them' : 'it'}.`,
    );
  }

  const otherLanguages = new Set(realValues(other.scriptingLanguages));
  const languages = realValues(tool.scriptingLanguages).filter(
    (language) => !otherLanguages.has(language),
  );
  if (languages.length) {
    reasons.push(`Your team writes ${joinOr(languages.slice(0, 4))}.`);
  }

  if (other.status === 'Discontinued' && tool.status !== 'Discontinued') {
    reasons.push(`You are starting new work. ${other.name} is discontinued.`);
  }

  if (!reasons.length) {
    reasons.push(
      tool.status === 'Discontinued'
        ? 'You already maintain tests built on it. It is discontinued.'
        : `You already use it, or its ${tool.category.toLowerCase()} focus fits your workload.`,
    );
  }
  return reasons;
}
