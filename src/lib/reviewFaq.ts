import type { Tool } from '../data/tools';
import type { ToolReview } from '../data/reviews';
import type { FaqItem } from './toolFaq';
import { clampAnswer } from './toolFaq';
import { seoYear } from './pageMeta';

export function asSentence(value: string): string {
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';

  const sentence = `${trimmed.slice(0, 1).toUpperCase()}${trimmed.slice(1)}`;
  return /[.!?](?:[)"'”’\]]*)$/.test(sentence) ? sentence : `${sentence}.`;
}

const firstSentences = (value: string, count: number) => {
  const sentences = value.match(/[^.!?]+[.!?](?=\s|$)/g) || [];
  return sentences.slice(0, count).join(' ').trim() || value.trim();
};

const reviewAnswer = (text: string, suffix: string) => {
  const clean = asSentence(text);
  let expanded =
    clean.split(/\s+/).filter(Boolean).length >= 40
      ? clean
      : `${clean} ${asSentence(suffix)}`;
  if (expanded.split(/\s+/).filter(Boolean).length < 40) {
    expanded += ` ${asSentence('Compare the current documentation, operating model, and total cost with the project requirements before making a final decision')}`;
  }
  return clampAnswer(expanded, 40, 80);
};

export function buildReviewFaq(tool: Tool, review: ToolReview): FaqItem[] {
  const items: FaqItem[] = [
    {
      question: `Is ${tool.name} worth it in ${seoYear}?`,
      answer: reviewAnswer(
        [
          asSentence(firstSentences(review.verdict, 2)),
          asSentence(review.pickWhen[0]),
        ]
          .filter(Boolean)
          .join(' '),
        `That makes it worth considering when the team's workload and authoring model match these strengths.`,
      ),
    },
    {
      question: `When should you pick ${tool.name}?`,
      answer: reviewAnswer(
        review.pickWhen.map(asSentence).join(' '),
        `Together, these are the clearest signals that ${tool.name} fits the project.`,
      ),
    },
    {
      question: `When should you skip ${tool.name}?`,
      answer: reviewAnswer(
        review.skipWhen.map(asSentence).join(' '),
        `Treat these constraints as reasons to compare alternatives before committing to ${tool.name}.`,
      ),
    },
  ];
  const aiRating = review.ratings.find(
    (rating) => rating.dimension === 'AI features',
  );
  if (aiRating) {
    items.push({
      question: `Does ${tool.name} have AI features?`,
      answer: reviewAnswer(
        asSentence(aiRating.note),
        `Check the current product documentation before relying on these capabilities in production.`,
      ),
    });
  }
  return items;
}
