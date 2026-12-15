import { expect, it, vi } from 'vitest';
import { GET } from '@/pages/.well-known/openai-apps-challenge';

const { env } = vi.hoisted(() => ({ env: {} as { OPENAI_APPS_CHALLENGE_TOKEN?: string } }));
vi.mock('cloudflare:workers', () => ({ env }));

it('only serves the exact configured OpenAI challenge text and never caches it', async () => {
  const url = new URL('https://swissdatamcp.ch/.well-known/openai-apps-challenge');
  expect(GET({ url }).status).toBe(404);

  const example = 'example-not-a-portal-token';
  env.OPENAI_APPS_CHALLENGE_TOKEN = example;
  try {
    const response = GET({ url });
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.text()).toBe(example);
    expect(GET({ url: new URL('/', url) }).status).toBe(404);
  } finally {
    delete env.OPENAI_APPS_CHALLENGE_TOKEN;
  }
});
