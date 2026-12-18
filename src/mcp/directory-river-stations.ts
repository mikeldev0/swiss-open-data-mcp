import snapshot from '@/mcp/foen-stations.json';
import { resultLimit, term } from '@/mcp/schema';
import { operation } from '@/mcp/sources/operation';

// The directory reads FOEN's published metadata directly, not the noncommercial Full provider.
export const directoryRiverStations = operation(
  {
    tool: 'swiss_river_stations',
    description: `Find FOEN gauging stations by name or water body in the ${snapshot.retrieved} snapshot. No live measurements or operational status.`,
    coverage: 'Switzerland, FOEN gauging stations',
    freshness: 'published',
    citation: snapshot.source,
    attribution: `${snapshot.author}, ${snapshot.title}. Station metadata retrieved ${snapshot.retrieved}. Not live measurements or current availability.`,
  },
  { query: term, limit: resultLimit },
  async (_api, { query, limit }) => {
    const search = query.toLowerCase();
    const matching = snapshot.stations.filter(({ name, water }) =>
      `${name} ${water}`.toLowerCase().includes(search),
    );
    const stations = matching.slice(0, limit);
    return { total_matching_records: matching.length, returned: stations.length, stations };
  },
);
