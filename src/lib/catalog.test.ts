import { describe, expect, it } from 'vitest';
import { tools } from '../data/tools';
import { createState, results, type Entry } from './catalog';

describe('catalog search', () => {
  it('matches recorded None protocol values', () => {
    const jmeterhub = tools.find((tool) => tool.slug === 'jmeterhub');
    expect(jmeterhub).toBeDefined();
    if (!jmeterhub) return;

    const entry: Entry = {
      ...jmeterhub,
      batch: 0,
      summary: jmeterhub.description,
      pick: [],
    };
    const state = { ...createState(), query: 'None' };

    expect(results([entry], state)).toContain(entry);
  });
});
