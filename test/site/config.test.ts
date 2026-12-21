import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { siteUrl } from '@root/site.config';
import pkg from '@root/package.json';
import registryEntry from '@root/server.json';

describe('deployment config', () => {
  it('binds the Worker to the host that siteUrl advertises', () => {
    const wrangler = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8');
    const patterns = [...wrangler.matchAll(/^\s*[^/\n]*"pattern":\s*"([^"]+)"/gm)].map((m) => m[1]);
    expect(patterns).toEqual([new URL(siteUrl).hostname]);
  });

  it('points Markdown copies to their HTML canonical on the configured site', () => {
    const headers = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8');
    expect(headers).toContain(`/*.md\n  Link: <${siteUrl}/:splat/>; rel="canonical"`);
  });

  it('publishes the Lite and Full endpoints to the MCP Registry at the package version', () => {
    // The Registry rejects a republished version, so every release bumps both files.
    expect(registryEntry.version).toBe(pkg.version);
    expect(registryEntry.name).toBe('io.github.mikeldev0/swiss-open-data-mcp');
    expect(registryEntry.repository.url).toBe(pkg.homepage);
    expect(registryEntry.websiteUrl).toBe(siteUrl);
    expect(registryEntry.description.length).toBeLessThanOrEqual(100);
    expect(registryEntry.remotes).toEqual([
      { type: 'streamable-http', url: `${siteUrl}/mcp` },
      { type: 'streamable-http', url: `${siteUrl}/mcp/full` },
    ]);
    for (const icon of registryEntry.icons) expect(icon.src.startsWith(`${siteUrl}/`)).toBe(true);
  });
});
