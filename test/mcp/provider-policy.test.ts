import { expect, it } from 'vitest';
import {
  federalVotesBase,
  fedlexSparqlUrl,
  maxProviderBytes,
  maxVoteFileBytes,
} from '@/constants/providers';
import { ProviderHttpError } from '@/mcp/http';
import {
  bodyLimit,
  edgeCache,
  postTimeouts,
  providerAccept,
  providerLanguage,
} from '@/mcp/provider-policy';
import { publicCitation } from '@/mcp/result';
import { failure, upstreamUnavailableMessage } from '@/mcp/tool-failure';

it('uses the media type and language of the configured provider only', () => {
  expect(providerAccept(fedlexSparqlUrl + '?query=', 'json')).toBe(
    'application/sparql-results+json',
  );
  expect(providerLanguage('https://dam-api.bfs.admin.ch/?language=fr')).toBe('fr');
  expect(providerLanguage('https://api3.geo.admin.ch/?language=fr')).toBe('en');
  expect(bodyLimit(federalVotesBase + 'day.json')).toBe(maxVoteFileBytes);
  expect(bodyLimit(fedlexSparqlUrl)).toBe(maxProviderBytes);
});

it.each([
  ['https://aws.slf.ch/api/bulletin/caaml/en/json', 60],
  ['https://api.energy-charts.info/price?bzn=CH', 300],
  [federalVotesBase + 'day.json', 300],
] as const)('caches successful shared reads only for %s', (url, ttl) => {
  expect(edgeCache(url).cf).toEqual({
    cacheEverything: true,
    cacheTtlByStatus: { '200': ttl, '400-599': -1 },
  });
});

it('does not cache a user location', () => {
  expect(edgeCache('https://api3.geo.admin.ch/rest/services/height?easting=2600000')).toEqual({});
});

const permitted = (url: string) => postTimeouts.some(([allowed]) => allowed.test(url));

it('limits POSTs to the fare endpoint and canonical STAT-TAB paths', () => {
  const table = 'https://www.pxweb.bfs.admin.ch/api/v1/en/px-x-0102010000_101/';
  expect(permitted('https://transport.opendata.ch/v1/fare')).toBe(true);
  expect(permitted(table + 'px-x-0102010000_101.px')).toBe(true);
  expect(permitted(table + 'px-x-0102010000_102.px')).toBe(false);
  expect(permitted(table + 'px-x-0102010000_101.px?x=1')).toBe(false);
});

it.each([
  undefined,
  'http://data.geo.admin.ch/',
  'https://data.geo.admin.ch/?key=private',
  'https://user@data.geo.admin.ch/',
])('rejects a missing, insecure or private citation %s', (link) => {
  expect(() => publicCitation(link)).toThrow('Invalid public citation');
});

it('keeps provider status codes and hides private error details', () => {
  const throttled = new ProviderHttpError(429, '60');
  expect(throttled.retryAfterSeconds).toBe(60);
  expect(failure(throttled).content).toMatchObject([{ text: 'Provider HTTP 429' }]);
  const privateMessage = 'Provider HTTP 429 at https://example.org/?token=private';
  expect(new ProviderHttpError(429, privateMessage).retryAfterSeconds).toBeUndefined();
  expect(failure(new Error(privateMessage)).content).toMatchObject([
    { text: upstreamUnavailableMessage },
  ]);
});
