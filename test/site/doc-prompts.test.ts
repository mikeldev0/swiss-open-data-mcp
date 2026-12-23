import { expect, it } from 'vitest';
import { promptParts } from '@/lib/doc-prompts';

it('keeps ordinary quotations as prose and omits presentation markers from agent Markdown', () => {
  const ordinary = '> A source quotation.';
  const prompt = '> Explain **Swiss rail**.\n>\n> Cite the source.';
  const parts = promptParts(
    `${ordinary}\n\n<!-- agent-prompt -->\n${prompt}\n<!-- /agent-prompt -->\n`,
  );
  expect(parts.filter((part) => part.prompt).map((part) => part.text)).toEqual([prompt]);
  expect(parts.map((part) => part.text).join('')).toBe(`${ordinary}\n\n${prompt}\n`);
});
