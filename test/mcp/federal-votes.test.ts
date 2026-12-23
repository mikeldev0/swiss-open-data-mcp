import { describe, expect, it } from 'vitest';
import { federalResults, federalVotesDataset } from '@/mcp/sources/federal-votes';
import { call, connect, connectHttp } from '@test/helpers';
import { endpointPath, type Profile } from '@/mcp/names';
import type { JsonObject } from '@/lib/json';
// Trimmed from the FSO file for 9 June 2024: four proposals, ZH and BE, one district, the
// municipalities Aeugst am Albis (1) and Bern (351) and one Zürich counting circle.
import votingDay from '@test/fixtures/federal-votes-20240609.json';

const fileUrl = 'https://ogd-static.voteinfo-app.ch/v1/ogd/sd-t-17-02-20240609-eidgAbstimmung.json';

function votesProvider(urls: string[]) {
  return async (input: RequestInfo | URL) => {
    urls.push(String(input));
    if (String(input) !== fileUrl) return new Response('<Error/>', { status: 404 });
    return Response.json(votingDay);
  };
}

function votesClient(profile: Profile, urls: string[] = []) {
  return connectHttp(new URL(endpointPath[profile], 'https://swiss-mcp.test'), {
    profile,
    fetcher: votesProvider(urls),
  });
}

function vote(
  client: Awaited<ReturnType<typeof votesClient>>,
  profile: Profile,
  params: JsonObject,
) {
  return profile === 'full'
    ? call(client, 'swiss_federal_vote_results', params)
    : call(client, 'swiss_query_source', { source: 'votes', operation: 'federal_results', params });
}

describe('federal popular vote results', () => {
  it.each(['full', 'lite'] as const)(
    'answers the 9 June 2024 votes in canton Bern on %s from the FSO file',
    async (profile) => {
      const urls: string[] = [];
      const client = await votesClient(profile, urls);
      const result = await vote(client, profile, { date: '2024-06-09', canton: 'BE' });

      expect(urls).toEqual([fileUrl]);
      expect(result.structuredContent).toMatchObject({
        source: federalVotesDataset,
        freshness: 'published',
        attribution: expect.stringContaining('Federal Statistical Office (FSO)'),
      });
      const data = result.structuredContent?.data as Awaited<ReturnType<typeof federalResults.run>>;
      expect(data.vote_date).toBe('2024-06-09');
      expect(data.proposals.map((p) => [p['id'], p['accepted']])).toEqual([
        [6670, false],
        [6680, false],
        [6690, false],
        [6700, true],
      ]);
      expect(data.proposals[0]).toEqual({
        id: 6670,
        title:
          'Popular initiative ‘Keep health insurance premiums to no more than 10% of income (Premium Relief Initiative)’',
        kind: 'popular initiative',
        final: true,
        accepted: false,
        requires_canton_majority: true,
        national: {
          counted: true,
          yes_percent: 44.528129659,
          yes_votes: 1117095,
          no_votes: 1391645,
          turnout_percent: 45.453546982,
          eligible_voters: 5599464,
        },
        canton_votes: { yes: 7.5, no: 15.5 },
        cantons: [
          {
            canton: 'BE',
            name: 'Bern / Berne',
            counted: true,
            yes_percent: 46.707669173,
            yes_votes: 155303,
            no_votes: 177197,
            turnout_percent: 44.970227554,
            eligible_voters: 748175,
            majority: 'no',
          },
        ],
      });
      expect(data.proposals[3]).toMatchObject({
        kind: 'optional referendum',
        requires_canton_majority: false,
        canton_votes: null,
        cantons: [{ canton: 'BE', majority: 'yes', yes_percent: 70.828645855 }],
      });
    },
  );

  it.each(['full', 'lite'] as const)(
    'adds one municipality and keeps all cantons on %s',
    async (profile) => {
      const client = await votesClient(profile);
      const result = await vote(client, profile, {
        date: '2024-06-09',
        municipality_id: 351,
        language: 'de',
      });
      const data = result.structuredContent?.data as Awaited<ReturnType<typeof federalResults.run>>;
      expect(data.municipality_boundaries).toBe('2026-01-01');
      expect(data.proposals[3]?.title).toMatch(/^Bundesgesetz über eine sichere Stromversorgung/);
      expect(data.proposals[3]?.cantons).toHaveLength(2);
      expect(data.proposals[3]?.municipality).toEqual({
        municipality_id: '351',
        canton: 'BE',
        name: 'Bern',
        counted: true,
        yes_percent: 85.320139957,
        yes_votes: 38284,
        no_votes: 6587,
        turnout_percent: 50.987430667,
        eligible_voters: 89424,
        majority: 'yes',
      });

      const missing = await vote(client, profile, {
        date: '2024-06-09',
        municipality_id: 9999,
      });
      expect(missing.isError).toBe(true);
      expect(missing.content[0]?.text).toContain(
        'Municipality 9999 has no result on 2024-06-09. Use an FSO municipality number valid on 2026-01-01.',
      );
    },
  );

  it.each([
    { profile: 'full', canton: 'BE', municipalityId: 351, crossedCanton: 'ZH' },
    { profile: 'lite', canton: 'ZH', municipalityId: 1, crossedCanton: 'BE' },
  ] as const)(
    'matches a municipality to its published canton and rejects crossed filters on $profile',
    async ({ profile, canton, municipalityId, crossedCanton }) => {
      const urls: string[] = [];
      const client = await votesClient(profile, urls);
      const params = { date: '2024-06-09', municipality_id: municipalityId };
      const aligned = await vote(client, profile, { ...params, canton });
      expect(aligned.isError).toBeUndefined();
      const data = aligned.structuredContent?.data as Awaited<
        ReturnType<typeof federalResults.run>
      >;
      expect(data.municipality_boundaries).toBe('2026-01-01');
      expect(data.proposals).toHaveLength(4);
      for (const proposal of data.proposals) {
        expect(proposal.cantons).toMatchObject([{ canton }]);
        expect(proposal.municipality).toMatchObject({
          municipality_id: String(municipalityId),
          canton,
        });
        expect(proposal.national.counted).toBe(true);
      }

      const crossed = await vote(client, profile, { ...params, canton: crossedCanton });
      expect(crossed.isError).toBe(true);
      expect(crossed.structuredContent).toBeUndefined();
      expect(crossed.content[0]?.text).toContain(
        `Municipality ${municipalityId} has no result in canton ${crossedCanton} on 2024-06-09. Omit canton`,
      );
      expect(urls).toEqual([fileUrl, fileUrl]);
    },
  );

  it('explains a date without a federal vote and validates input before any request', async () => {
    const urls: string[] = [];
    const client = await connect(votesProvider(urls), 'full');
    const missing = await call(client, 'swiss_federal_vote_results', { date: '2024-06-10' });
    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text).toContain('No federal popular vote results for 2024-06-10');
    const early = await call(client, 'swiss_federal_vote_results', { date: '1981-04-05' });
    expect(early.content[0]?.text).toContain('starts on 1981-06-14');
    expect(missing.content[0]?.text).toContain(federalVotesDataset);

    for (const params of [
      { date: '1980-06-01' },
      { date: '2024-06-09', canton: 'XX' },
      { date: '2024-06-09', extra: true },
    ]) {
      const invalid = await call(client, 'swiss_federal_vote_results', params);
      expect(invalid.isError).toBe(true);
    }
    expect(urls).toHaveLength(1);
  });

  it('fails a provider error without inventing results', async () => {
    const client = await connect(async () => new Response('busy', { status: 503 }), 'full');
    const result = await call(client, 'swiss_federal_vote_results', { date: '2024-06-09' });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain('yes_percent');
  });
});
