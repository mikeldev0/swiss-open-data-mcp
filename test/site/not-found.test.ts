import { describe, expect, it, vi } from 'vitest';
import { translatedNotFound } from '@/lib/not-found';

const request = (path: string, method = 'GET') =>
  new Request(`https://swissdatamcp.ch${path}`, { method });
const missing = () => new Response('English page', { status: 404 });
const unavailable = async () => new Response(null, { status: 500 });
const asset = () => vi.fn(async (_url: URL) => new Response('Seite nicht gefunden'));

describe('unknown addresses', () => {
  it('answer in the language of the address and stay a 404', async () => {
    const read = asset();
    const response = await translatedNotFound(request('/de/no-such-page/'), missing(), read);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe('Seite nicht gefunden');
    expect(read.mock.calls[0]?.[0].pathname).toBe('/de/not-found/');
  });

  it.each([
    ['an English address', request('/nope/'), missing()],
    ['a word that only starts like a locale', request('/details/'), missing()],
    ['another method', request('/de/nope/', 'POST'), missing()],
    ['a page that exists', request('/de/'), new Response('ok')],
  ])('leave %s alone', async (_name, input, response) => {
    const read = asset();
    expect(await translatedNotFound(input, response, read)).toBe(response);
    expect(read).not.toHaveBeenCalled();
  });

  it('keep the original answer if the translated page is unavailable', async () => {
    const response = missing();
    expect(await translatedNotFound(request('/fr/nope/'), response, unavailable)).toBe(response);
  });
});
