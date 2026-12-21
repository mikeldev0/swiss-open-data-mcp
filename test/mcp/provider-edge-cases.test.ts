import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { meteoRow } from '@/mcp/sources/nature';
import { summarizePrices } from '@/mcp/sources/electricity-prices';
import recorded from '@test/fixtures/providers.json';
import { call, connect, connectHttp } from '@test/helpers';

describe('MeteoSwiss CSV', () => {
  it.each([
    { name: 'exactly 30 minutes old', time: '202612161800', elapsed: 0 },
    {
      name: '30 minutes plus 1 ms old',
      time: '202612161800',
      elapsed: 1,
      warning: /30 minutes old.*not.*current conditions/i,
      age: 1_800_001,
    },
    { name: 'exactly 10 minutes ahead', time: '202612161840', elapsed: 0 },
    {
      name: '10 minutes plus 1 ms ahead',
      time: '202612161840',
      elapsed: -1,
      warning: /in the future.*not.*current conditions/i,
      age: -600_001,
    },
    {
      name: 'more than two hours old',
      time: '202612161640',
      elapsed: 1_107_000,
      warning: /128 minutes old.*not.*current conditions/i,
      age: 7_707_000,
    },
    { name: 'impossible calendar date', time: '202613161640', elapsed: 0, invalid: true },
  ])(
    'reports honest observation freshness when the timestamp is $name',
    async ({ time, elapsed, warning, age, invalid }) => {
      const now = Date.UTC(2026, 11, 16, 18, 30) + elapsed;
      const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
      onTestFinished(() => {
        clock.mockRestore();
      });
      const csv = `Station/Location;Date;tre200s0;ure200s0\nSMA;${time};5.20;81.60\n`;
      const fetcher = vi.fn(async () => new Response(csv));
      const client = await connectHttp(new URL('https://test.example/mcp/full'), {
        profile: 'full',
        fetcher,
      });
      const reply = await client.callTool({
        name: 'swiss_weather_now',
        arguments: { station: 'SMA' },
      });
      expect(fetcher).toHaveBeenCalledTimes(1);
      if (invalid) {
        expect(reply.isError).toBe(true);
        expect(reply.structuredContent).toBeUndefined();
        return;
      }
      expect(reply.isError).toBeFalsy();
      expect(reply.structuredContent).toMatchObject({
        source:
          'https://opendatadocs.meteoswiss.ch/a-data-groundbased/a1-automatic-weather-stations',
        data: { station: 'SMA', time_utc: time, temperature_c: 5.2, humidity_percent: 81.6 },
      });
      if (warning) {
        expect(reply.structuredContent).toMatchObject({
          freshness: 'published',
          observation_age_ms: age,
          stale_reason: expect.stringMatching(warning),
        });
      } else {
        expect(reply.structuredContent).toHaveProperty('freshness', 'live');
        expect(reply.structuredContent).not.toHaveProperty('stale_reason');
        expect(reply.structuredContent).not.toHaveProperty('observation_age_ms');
      }
      expect(reply.content).toEqual([
        { type: 'text', text: JSON.stringify(reply.structuredContent) },
      ]);
    },
  );

  it('omits empty and invalid measurements while retaining zero and the last CRLF column', () => {
    const csv = [
      'Station/Location;Date;tre200s0;rre150z0;sre000z0;ure200s0;fu3010z0;fu3010z1',
      'SMA;202612102310;;  ;-;Infinity;not-a-number;0.00',
      'BER;202612102310;0',
    ].join('\r\n');
    expect(meteoRow(csv, 'SMA')).toEqual({
      station: 'SMA',
      time_utc: '202612102310',
      gust_kmh: 0,
    });
    expect(meteoRow(csv, 'BER')).toEqual({
      station: 'BER',
      time_utc: '202612102310',
      temperature_c: 0,
    });
  });
});

describe('incomplete provider responses', () => {
  it.each([
    ['swiss_species_count', { taxon_key: 212 }, { count: null }],
    ['swiss_sun_times', { latitude: 47, longitude: 8 }, { status: 'OK' }],
    ['swiss_sun_times', { latitude: 47, longitude: 8 }, { status: 'OK', results: {} }],
    ['swiss_elevation', { easting: 2_600_000, northing: 1_200_000 }, { height: '' }],
    [
      'swiss_elevation_profile',
      {
        points: [
          { easting: 2_600_000, northing: 1_200_000 },
          { latitude: 46.6, longitude: 8 },
        ],
      },
      { alts: {} },
    ],
  ] as const)('rejects missing measurements from %s for %o: %o', async (tool, args, body) => {
    const client = await connectHttp(new URL('https://test.example/mcp/full'), {
      profile: 'full',
      fetcher: async () => Response.json(body),
    });
    const result = await client.callTool({ name: tool, arguments: args });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toBeUndefined();
    expect(result.content).toMatchObject([{ text: expect.stringMatching(/upstream/i) }]);
  });

  it('distinguishes a genuine zero count from an absent count', async () => {
    const client = await connect(async () => Response.json({ count: 0 }));
    const result = await call(client, 'swiss_query_source', {
      source: 'gbif',
      operation: 'species_count',
      params: { taxon_key: 212 },
    });
    expect(result.structuredContent?.data).toEqual({ taxon_key: 212, country: 'CH', count: 0 });
  });
});

describe('Energy Charts price summary', () => {
  const unit = 'EUR / MWh';

  it('uses only aligned finite price and valid timestamp pairs', () => {
    expect(
      summarizePrices({
        unix_seconds: [200, 150, NaN, 1e20, 100, 300, 400, 500],
        price: [0, -2, 99, 99, 6, null, Infinity, NaN, -999],
        unit,
      }),
    ).toEqual({
      unit,
      latest: { time: '1970-01-01T00:03:20.000Z', price: 0 },
      min: -2,
      max: 6,
      mean: 1.33,
    });
  });

  it('reports no values explicitly rather than inventing a price at the epoch', async () => {
    const client = await connect(
      async () => Response.json({ unix_seconds: [null, 100], price: [100, null, 1], unit }),
      'full',
    );
    const result = await call(client, 'swiss_electricity_spot_price', {});
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent?.data).toEqual({
      unit,
      latest: null,
      min: null,
      max: null,
      mean: null,
    });
  });

  it('summarizes large arrays without spreading arguments to min and max', () => {
    const length = 200_000;
    const unix_seconds = Array.from({ length }, (_, i) => i + 1);
    const price = Array<number>(length).fill(10);
    expect(summarizePrices({ unix_seconds, price, unit })).toMatchObject({
      min: 10,
      max: 10,
      mean: 10,
    });
  });
});

describe('shared-mobility availability', () => {
  it('accepts only the provider’s boolean true, before applying the limit', async () => {
    const fixture = recorded.swiss_shared_mobility_nearby;
    const [sample] = JSON.parse(fixture.body);
    const vehicles = [false, 'false', 1, undefined, true, true].map((available, index) => ({
      ...sample,
      attributes: { ...sample.attributes, provider_name: `provider-${index}`, available },
    }));
    const client = await connect(async () => Response.json(vehicles), 'full');
    const result = await call(client, 'swiss_shared_mobility_nearby', {
      ...fixture.args,
      limit: 1,
    });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent?.data).toEqual([
      {
        provider: 'provider-4',
        vehicle: sample.attributes.vehicle_type,
        available: true,
        latitude: sample.geometry.y,
        longitude: sample.geometry.x,
      },
    ]);
  });
});
