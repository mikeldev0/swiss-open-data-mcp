import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import type { AstroIntegration } from 'astro';

// Comments are matched first, so a tag mentioned inside one cannot swallow a real element.
const elements = /<!--[\s\S]*?-->|<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
// JSON data blocks never execute, so the policy does not apply to them.
const dataBlock = /\btype\s*=\s*["']?application\/(?:ld\+)?json\b/i;
// Handlers and javascript: URLs cannot be allowed by a hash of an element.
const unhashable = /<[a-z][^<>]*?(?:\son[a-z]+\s*=|=\s*["']?javascript:)/i;
// Cloudflare ignores longer lines in _headers.
const maxLine = 2000;

// The kind and text of each element in a document that the policy has to allow by hash.
function* inlineElements(html: string) {
  for (const [, tag = '', attributes = '', body = ''] of html.matchAll(elements)) {
    const kind = tag.toLowerCase();
    if (kind === 'style') yield ['style', body] as const;
    else if (kind === 'script' && !/\ssrc\s*=/i.test(attributes) && !dataBlock.test(attributes))
      yield ['script', body] as const;
  }
}

/** The CSP sources for every inline script and style in the documents. */
export function inlineHashes(pages: Iterable<string>) {
  const found = { script: new Set<string>(), style: new Set<string>() };
  for (const html of pages) {
    if (unhashable.test(html.replace(elements, '')))
      throw new Error('CSP: a page has an inline event handler or a javascript: URL');
    for (const [kind, body] of inlineElements(html)) {
      // Browsers hash the parsed text, where every line ends in a line feed.
      const digest = createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64');
      found[kind].add(`'sha256-${digest}'`);
    }
  }
  return { script: [...found.script].toSorted(), style: [...found.style].toSorted() };
}

/** Fills the two placeholders of the policy in _headers. */
export function withHashes(headers: string, hashes: ReturnType<typeof inlineHashes>) {
  let result = headers;
  for (const kind of ['script', 'style'] as const) {
    const placeholder = `{${kind}-hashes}`;
    if (!result.includes(placeholder)) throw new Error(`CSP: _headers lacks ${placeholder}`);
    result = result.replace(placeholder, hashes[kind].join(' '));
  }
  if (result.split('\n').some((line) => line.length > maxLine))
    throw new Error(`CSP: a _headers line exceeds ${maxLine} characters`);
  return result;
}

/** Writes the hashes of the built pages into the built _headers, never into the source. */
export default function csp(): AstroIntegration {
  return {
    name: 'csp-hashes',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const files = await readdir(dir, { recursive: true });
        const pages = await Promise.all(
          files
            // SVGs opened directly get the same header, and two agent marks carry a <style>.
            .filter((file) => /\.(?:html|svg)$/.test(file))
            .map((file) => readFile(new URL(file, dir), 'utf8')),
        );
        const target = new URL('_headers', dir);
        await writeFile(target, withHashes(await readFile(target, 'utf8'), inlineHashes(pages)));
      },
    },
  };
}
