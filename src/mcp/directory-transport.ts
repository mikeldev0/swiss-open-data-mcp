import { z } from 'zod';
import { geoAdmin } from '@/mcp/geo';
import { InputError, ProviderHttpError, SourceUnavailableError, type Api } from '@/mcp/http';
import type { Action } from '@/mcp/sources';
import { operation } from '@/mcp/sources/operation';
import { stopOperations } from '@/mcp/sources/transport-stops';
import { tripOperations } from '@/mcp/sources/transport-trips';

const stopLayer = 'ch.bav.haltestellen-oev';
const stopDataset = 'https://opendata.swiss/en/dataset/haltestellen-des-offentlichen-verkehrs';
const source = 'https://transport.opendata.ch/docs.html#source';
const attribution = `Timetable and reported real-time data: opentransportdata.swiss, via Opendata.ch Transport API. Stop identification: Federal Office of Transport (FOT), Public transport stops (${stopDataset}).`;
const publicStopId = z
  .string()
  .regex(/^85\d{5}$/)
  .describe('Exact published seven-digit Swiss stop ID, not a name or coordinates. Do not guess.');
const stopFeature = z.object({
  featureId: z.number().int(),
  layerBodId: z.literal(stopLayer),
  attributes: z.object({ betriebspunkttyp_de: z.string() }),
});
const stopResponse = z.union([
  z.object({ feature: stopFeature }).transform(({ feature }) => [feature]),
  z.object({ features: z.array(stopFeature) }).transform(({ features }) => features),
]);

async function publishedStops(api: Api, ids: string[]) {
  try {
    const data = await api<unknown>(`${geoAdmin}/ech/MapServer/${stopLayer}/${ids.join(',')}`, {
      returnGeometry: false,
      lang: 'en',
    });
    return stopResponse.parse(data);
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 404) return [];
    throw new SourceUnavailableError('Public Swiss stop IDs could not be verified.', stopDataset);
  }
}

async function requirePublicStops(api: Api, ids: string[]) {
  const uniqueIds = [...new Set(ids)].toSorted();
  const verified = new Set(
    (await publishedStops(api, uniqueIds))
      // BAV classes VP (passenger stop) and VPG (passenger and operational stop) only.
      .filter(({ attributes }) =>
        ['Haltestelle', 'Haltestelle und Bedienpunkt'].includes(attributes.betriebspunkttyp_de),
      )
      .map(({ featureId }) => String(featureId)),
  );
  if (!uniqueIds.every((id) => verified.has(id))) {
    throw new InputError(`Use exact active Swiss passenger-stop IDs from ${stopDataset}`);
  }
}

const arrivalsAndDepartures = stopOperations.station_events;
const departures = stopOperations.departures;
const connections = tripOperations.connections;

/** Candidate only: the production transport map below does not include this action. */
export const directoryStationEvents = {
  title: 'Get arrivals or departures by Swiss public stop ID',
  action: {
    ...operation(
      {
        tool: arrivalsAndDepartures.tool,
        coverage: arrivalsAndDepartures.coverage,
        freshness: arrivalsAndDepartures.freshness,
        description:
          'Get scheduled arrivals or departures and any reported predictions for one verified Swiss public stop ID. No free-text station search.',
        citation: source,
        attribution,
      },
      {
        id: publicStopId,
        ...arrivalsAndDepartures.input.pick({ type: true, datetime: true, limit: true }).shape,
      },
      async (api, { id, ...args }) => {
        await requirePublicStops(api, [id]);
        return arrivalsAndDepartures.run(api, { ...args, id });
      },
    ),
    source: 'transport',
    operation: 'station_events',
  },
};

/** Directory variants verify public stops before forwarding identifiers to the timetable API. */
export const directoryTransport = new Map<string, { title: string; action: Action }>([
  [
    departures.tool,
    {
      title: 'Get departures by Swiss public stop ID',
      action: {
        ...operation(
          {
            tool: departures.tool,
            coverage: departures.coverage,
            freshness: departures.freshness,
            description:
              'Get scheduled departures and reported delays for one verified Swiss public stop ID. No free-text station search.',
            citation: source,
            attribution,
          },
          {
            station_id: publicStopId,
            ...departures.input.pick({ datetime: true, limit: true }).shape,
          },
          async (api, { station_id, ...args }) => {
            await requirePublicStops(api, [station_id]);
            return departures.run(api, { ...args, station: station_id });
          },
        ),
        source: 'transport',
        operation: 'departures',
      },
    },
  ],
  [
    connections.tool,
    {
      title: 'Plan trips between Swiss public stop IDs',
      action: {
        ...operation(
          {
            tool: connections.tool,
            coverage: connections.coverage,
            freshness: connections.freshness,
            description:
              'Find scheduled trips and reported delays between two verified Swiss public stop IDs. No addresses, coordinates, fares or bookings.',
            citation: source,
            attribution:
              attribution +
              ' Walking transfers may use © OpenStreetMap contributors (ODbL: https://www.openstreetmap.org/copyright).',
          },
          {
            from_id: publicStopId,
            to_id: publicStopId,
            ...connections.input.pick({ date: true, time: true, arrive_by: true, limit: true })
              .shape,
          },
          async (api, { from_id, to_id, ...args }) => {
            await requirePublicStops(api, [from_id, to_id]);
            return connections.run(api, { ...args, from: from_id, to: to_id });
          },
        ),
        source: 'transport',
        operation: 'connections',
      },
    },
  ],
]);
