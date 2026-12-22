import { describe, expect, it } from 'vitest';
import { splitAnswer } from './toolEntity';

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
