import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { siteUrl } from '../../site.config';

describe('deployment config', () => {
  it('binds the Worker to the host that siteUrl advertises', () => {
    const wrangler = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8');
    const patterns = [...wrangler.matchAll(/^\s*[^/\n]*"pattern":\s*"([^"]+)"/gm)].map((m) => m[1]);
    expect(patterns).toEqual([new URL(siteUrl).hostname]);
  });
});
