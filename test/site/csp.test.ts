import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { inlineHashes, withHashes } from '@root/scripts/csp';

const source = (body: string) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`;
const headers = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8');

describe('content security policy', () => {
  it('hashes every inline script and style, once', () => {
    const page = `<!-- a <script> mention --><script>one()</script><script type="module">two()
</script><script type="application/ld+json">{}</script><script type="module" src="/a.js"></script>
<style>a{}</style><template><script data-x>one()</script></template>`;
    expect(inlineHashes([page, page])).toEqual({
      script: [source('one()'), source('two()\n')].toSorted(),
      style: [source('a{}')],
    });
  });

  it('rejects markup no hash can allow', () => {
    expect(() => inlineHashes(['<button onclick="go()">'])).toThrow('event handler');
    expect(() => inlineHashes(['<a href="javascript:go()">'])).toThrow('javascript:');
  });

  it('never allows inline scripts wholesale', () => {
    const policy = withHashes(headers, inlineHashes(['<script>one()</script>']));
    expect(policy).toContain(`script-src 'self' ${source('one()')};`);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy.match(/^ +Content-Security-Policy:.*$/m)?.[0].match(/\S+ 'unsafe-\S+/g)).toEqual([
      "style-src-attr 'unsafe-inline';",
    ]);
  });

  it('fails when a line would be too long for Cloudflare or a placeholder is gone', () => {
    const many = Array.from({ length: 40 }, (_, i) => `<script>f(${i})</script>`).join('');
    expect(() => withHashes(headers, inlineHashes([many]))).toThrow('2000');
    expect(() => withHashes('/*', inlineHashes([]))).toThrow('{script-hashes}');
  });
});
