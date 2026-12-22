import { describe, expect, it } from 'vitest';
import { renderInlineCode } from './inlineCode';

describe('renderInlineCode', () => {
  it('escapes HTML characters and renders paired backticks as code', () => {
    const input = `Use \`aiperf profile\` with <input> & "quotes" and 'apostrophes'.`;

    expect(renderInlineCode(input)).toBe(
      'Use <code>aiperf profile</code> with &lt;input&gt; &amp; &quot;quotes&quot; and &#39;apostrophes&#39;.',
    );
  });

  it('escapes characters inside code spans', () => {
    expect(renderInlineCode('Run `<flag> & "quoted"` safely.')).toBe(
      'Run <code>&lt;flag&gt; &amp; &quot;quoted&quot;</code> safely.',
    );
  });

  it('leaves an unmatched backtick literal', () => {
    expect(renderInlineCode('Keep this ` marker literal.')).toBe(
      'Keep this ` marker literal.',
    );
  });
});
