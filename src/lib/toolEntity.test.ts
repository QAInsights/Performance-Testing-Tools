import { describe, expect, it } from 'vitest';
import { tools } from '../data/tools';
import {
  architectureLine,
  bestFor,
  findSuccessorTool,
  notBestFor,
  splitAnswer,
} from './toolEntity';

describe('findSuccessorTool', () => {
  const expectedResolutions = [
    ['flood', 'Tricentis NeoLoad', 'neoload'],
    ['agileload', 'Quotium QTest', 'quotium-qtest'],
    ['the-grinder', 'nGrinder', 'ngrinder'],
    ['k6-cloud-legacy', 'Grafana Cloud k6', 'grafana-cloud-k6'],
    ['llmperf', 'GuideLLM', 'guidellm'],
  ];

  it('resolves a vendor-prefixed successor to the catalog name', () => {
    const flood = tools.find((tool) => tool.slug === 'flood')!;

    expect(findSuccessorTool(flood.successor, tools, flood.slug)?.slug).toBe(
      'neoload',
    );
  });

  it('resolves every catalog successor with a distinct matching tool', () => {
    const resolved = tools.flatMap((source) => {
      if (!source.successor || source.successor === 'No verified successor') {
        return [];
      }
      const match = findSuccessorTool(source.successor, tools, source.slug);
      return match ? [[source.slug, source.successor, match.slug]] : [];
    });

    expect(resolved).toEqual(expectedResolutions);
  });

  it('returns undefined for the no-verified-successor sentinel', () => {
    const source = tools.find(
      (tool) => tool.successor === 'No verified successor',
    )!;

    expect(
      findSuccessorTool(source.successor, tools, source.slug),
    ).toBeUndefined();
  });

  it('never resolves a tool to itself', () => {
    for (const source of tools.filter((tool) => tool.successor)) {
      expect(
        findSuccessorTool(source.successor, tools, source.slug)?.slug,
      ).not.toBe(source.slug);
    }
  });
});

describe('results analysis tools', () => {
  it('are not described as load generators', () => {
    const analyzers = tools.filter(
      (tool) => tool.category === 'Results Analysis',
    );
    expect(analyzers.length).toBeGreaterThan(0);

    for (const tool of analyzers) {
      expect(notBestFor(tool), tool.slug).toContain(
        'Teams looking for a load generator',
      );
      expect(architectureLine(tool), tool.slug).toContain(
        'generates no load itself',
      );
      expect(
        [...bestFor(tool), ...notBestFor(tool)].join(' '),
        tool.slug,
      ).not.toMatch(/operate generators|paid capacity|scripting in/i);
    }
  });
});

describe('splitAnswer', () => {
  it('keeps abbreviations, decimals, and versions inside sentences', () => {
    const firstSentence =
      'Use i.e. examples, vs. alternatives, etc. with Acme Inc. and Ltd. for approx. 1.5 seconds on v1.2.3.';
    const result = splitAnswer(
      `${firstSentence} Next sentence is separate.`,
      firstSentence.split(/\s+/).length,
    );

    expect(result).toEqual({
      summary: firstSentence,
      rest: 'Next sentence is separate.',
    });
  });

  it('keeps an over-limit first sentence intact and excludes it from rest', () => {
    const words = Array.from({ length: 60 }, (_, index) => `word${index}`);
    const firstSentence = `${words.join(' ')}.`;
    const rest = 'Another sentence follows.';
    const input = `${firstSentence} ${rest}`;
    const result = splitAnswer(input);

    expect(result).toEqual({ summary: firstSentence, rest });
    expect(splitAnswer(firstSentence)).toEqual({
      summary: firstSentence,
      rest: '',
    });
  });

  it('keeps all sentence words across summary and rest', () => {
    const input =
      'First sentence has five words. Second sentence has four words. Third sentence adds five words.';
    const result = splitAnswer(input, 6);
    const combinedWords = `${result.summary} ${result.rest}`
      .trim()
      .split(/\s+/);

    expect(combinedWords).toEqual(input.split(/\s+/));
  });
});
