import type { Tool } from '../data/tools';
import { realValues } from './metadataValues';

const joinOr = (values: readonly string[]) =>
  values.length > 1
    ? `${values.slice(0, -1).join(', ')} or ${values.at(-1)}`
    : values[0];

/** Catalog-backed reasons to pick `tool` over `other`. */
export function chooseReasons(tool: Tool, other: Tool): string[] {
  const reasons: string[] = [];

  if (tool.license !== other.license) {
    reasons.push(
      tool.license === 'Open Source'
        ? 'You need a free, self-supported stack.'
        : tool.license === 'Freemium'
          ? 'You want a free tier before paying for capacity.'
          : 'You can fund a commercial license for vendor support.',
    );
  }

  if (tool.deployment !== other.deployment) {
    reasons.push(
      tool.deployment === 'Cloud'
        ? 'You want the vendor to run the load generators.'
        : tool.deployment === 'Hybrid'
          ? 'You want the option of self-hosted or vendor-hosted runs.'
          : 'You need to run load generators on your own infrastructure.',
    );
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

  const languages = realValues(tool.scriptingLanguages);
  if (
    languages.length &&
    languages.join() !== realValues(other.scriptingLanguages).join()
  ) {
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
