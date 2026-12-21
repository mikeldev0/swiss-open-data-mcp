import { defaultLocale, locales } from '@/i18n/locales';

/** Unknown addresses under /<locale>/ answer in that language; everything else passes through. */
export async function translatedNotFound(
  request: Request,
  response: Response,
  asset: (url: URL) => Promise<Response>,
): Promise<Response> {
  if (response.status !== 404 || request.method !== 'GET') return response;
  const { pathname } = new URL(request.url);
  const locale = locales.find((code) => code !== defaultLocale && pathname.startsWith(`/${code}/`));
  if (!locale) return response;
  const page = await asset(new URL(`/${locale}/not-found/`, request.url));
  if (!page.ok) return response;
  void response.body?.cancel();
  return new Response(page.body, { status: 404, headers: page.headers });
}
