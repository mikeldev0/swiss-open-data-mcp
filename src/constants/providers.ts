/** Shared by provider adapters, HTTP policy and the published limits. */
export const maxProviderBytes = 1_500_000;
/** Fixed FSO publications can reach 8.8 MB for a single voting day (18 May 2003). */
export const maxVoteFileBytes = 12_000_000;
export const providerTimeoutMs = 6000;
/** STAT-TAB computes uncached queries in 7–36 s; it completes and caches them after a timeout. */
export const tableQueryTimeoutMs = 25_000;

/** Upstream addresses shared by adapters, cache/HTTP policy or the source catalogue. */
export const avalancheBulletinBase = 'https://aws.slf.ch/api/bulletin/caaml/';
export const baselDatasetApi = 'https://data.bs.ch/api/explore/v2.1/catalog/datasets';
export const baselParkingDatasetId = '100088';
export const baselRhineDatasetId = '100089';
export const coinbasePricesBase = 'https://api.coinbase.com/v2/prices/';
export const energyChartsSource = 'https://api.energy-charts.info/';
export const energyChartsPriceUrl = `${energyChartsSource}price`;
export const fedlexOrigin = 'https://fedlex.data.admin.ch';
export const fedlexSparqlUrl = `${fedlexOrigin}/sparqlendpoint`;
export const fedlexSparqlFormat = 'application/sparql-results+json';
export const federalVotesBase = 'https://ogd-static.voteinfo-app.ch/v1/ogd/';
export const fsoCatalogueHost = 'dam-api.bfs.admin.ch';
export const statTabOrigin = 'https://www.pxweb.bfs.admin.ch';
export const statTabApiBase = `${statTabOrigin}/api/v1/`;
export const pollenFilesBase = 'https://data.geo.admin.ch/ch.meteoschweiz.ogd-pollen';
export const zurichParkingFeed = 'https://www.pls-zh.ch/plsFeed/rss';
export const zurichLakeWeatherBase = 'https://tecdottir.metaodi.ch/weather';
export const alemannicWikipediaUrl = 'https://als.wikipedia.org/';
export const openFoodFactsUrl = 'https://world.openfoodfacts.org/';

/** Local limits shared with published action descriptions, not provider guarantees. */
export const trailMaxSpanDegrees = 0.5;
export const statTabMaxCells = 200;
export const zurichParkingFreshHours = 3;
export const connectionDefaultLimit = 3;

/** First year accepted by the FSO federal voting results adapter. */
export const firstFederalVoteYear = 1981;
/** Its first published voting day; the vote of 5 April 1981 has no file. */
export const firstFederalVoteDate = '1981-06-14';
