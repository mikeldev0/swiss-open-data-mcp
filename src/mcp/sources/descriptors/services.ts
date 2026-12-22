import { parkingTerms } from '@/mcp/sources/descriptors/phrases';
import {
  wasteOperations,
  foodOperations,
  alemannicWikipediaOperations,
} from '@/mcp/sources/society';
import { openFoodFactsUrl, alemannicWikipediaUrl } from '@/constants/providers';
import { fsoOperations } from '@/mcp/sources/official-data';
import { zurichOperations, baselOperations } from '@/mcp/sources/local';
import type { SourceDescriptor } from '@/mcp/sources/descriptors/types';

const toiletTerms =
  'toilet|toilets|wc|toilette|toilettes|rollstuhlgängig|bagno|bagni|servizi igienici|baño|baños|aseo';

export const servicesDescriptors: SourceDescriptor[] = [
  {
    id: 'openerz',
    category: 'everyday',
    name: 'Municipal waste calendars (OpenERZ)',
    url: 'https://openerz.metaodi.ch/',
    operations: wasteOperations,
    actionOrder: 18,
    search: {
      aliases:
        'waste collection|abfallkalender|collecte déchets|raccolta rifiuti|recogida basura|recogida de basura',
      operations: {
        waste_calendar: {
          aliases:
            'waste calendar|waste|rubbish|trash|garbage|abfall|poubelles|spazzatura|basura|garbage collection|rubbish collection|rubbish collected|trash pickup|abfall abgeholt|déchets|rifiuti|rument|recogen la basura',
          includeSourceAliases: true,
        },
      },
    },
  },
  {
    id: 'openfoodfacts',
    category: 'everyday',
    name: 'Food product nutrition',
    url: openFoodFactsUrl,
    note: 'Open Food Facts attribution and downstream licence conditions apply.',
    operations: foodOperations,
    actionOrder: 19,
    search: {
      aliases:
        'barcode|nutrition label|strichcode|code barres|codice barre|código barras|products alimentars',
      operations: {
        product: { aliases: 'nutri score|allergens', includeSourceAliases: true },
      },
    },
  },
  {
    id: 'food-composition',
    category: 'everyday',
    name: 'Swiss food composition database',
    url: 'https://naehrwertdaten.ch/',
  },
  {
    id: 'swissmedic',
    category: 'everyday',
    name: 'Swissmedic open data',
    url: 'https://ogd.swissmedic.cloud/',
    note: 'Source catalogue only; no medical advice.',
  },
  {
    id: 'srg',
    category: 'everyday',
    name: 'Swiss radio and TV developer portal',
    url: 'https://developer.srgssr.ch/',
  },
  {
    id: 'bfs',
    category: 'data',
    name: 'Federal Statistical Office tables',
    url: 'https://www.pxweb.bfs.admin.ch/',
    operations: fsoOperations,
    actionOrder: 27,
    search: {
      operations: {
        health_financing: {
          aliases:
            'public health financing|health expenditure by government|financiación sanitaria pública|financement public de la santé|öffentliche gesundheitsfinanzierung|finanziamento sanitario pubblico',
        },
        find_table: {
          aliases:
            'population|inhabitants|resident population|statistics table|official statistics|stat-tab|how many people live|einwohner|einwohnerzahl|bevölkerung|bevölkerungszahl|wohnbevölkerung|statistiktabelle|habitants|population résidante|tableau statistique|popolazione|abitanti|tabella statistica|población|habitantes|tabla estadística|populaziun|abitants',
        },
      },
    },
  },
  {
    id: 'opendata-swiss',
    category: 'data',
    name: 'Swiss public data catalogue',
    url: 'https://opendata.swiss/',
    tools: ['swiss_catalog_search'],
    search: {
      aliases:
        'national datasets|datenkatalog|catalogue national|catalogo nazionale|catálogo nacional|catalogs da datas avertas',
    },
  },
  {
    id: 'basel-landschaft',
    category: 'data',
    name: 'Basel-Landschaft data',
    url: 'https://data.bl.ch/',
    tools: ['swiss_catalog_search', 'swiss_open_dataset_records'],
  },
  {
    id: 'thurgau',
    category: 'data',
    name: 'Thurgau data',
    url: 'https://data.tg.ch/',
    tools: ['swiss_catalog_search', 'swiss_open_dataset_records'],
  },
  {
    id: 'zug',
    category: 'data',
    name: 'Zug data',
    url: 'https://data.zg.ch/',
  },
  {
    id: 'zurich',
    category: 'local',
    name: 'Zürich datasets: dogs, fountains, benches, trees, WCs and pools',
    url: 'https://data.stadt-zuerich.ch/',
    tools: ['swiss_catalog_search', 'swiss_open_dataset_records'],
    operations: zurichOperations,
    actionOrder: 6,
    search: {
      localScope: 'zurich',
      operations: {
        toilets_nearby: { aliases: toiletTerms },
      },
    },
  },
  {
    id: 'basel',
    category: 'local',
    name: 'Basel datasets: dogs, WCs, Rhine level, car parks, roadworks and markets',
    url: 'https://data.bs.ch/',
    tools: ['swiss_catalog_search', 'swiss_open_dataset_records'],
    operations: baselOperations,
    actionOrder: 7,
    search: {
      localScope: 'basel',
      operations: {
        toilets_nearby: { aliases: toiletTerms },
        dog_areas: {
          aliases:
            'dog park|dog zone|dog area|dog areas|off leash|leash zone|hundezone|freilauf|leinenpflicht|zone canine|area cani|zona canina|pipican',
        },
        rhine_level: {
          aliases:
            'rhine level|rhine water level|rhine flow|rhine discharge|level of the rhine|rhein pegel|rheinpegel|rhein wasserstand|rhein abfluss|niveau du rhin|débit du rhin|livello del reno|portata del reno|nivel del rin|caudal del rin',
        },
        parking: { aliases: parkingTerms },
      },
    },
  },
  {
    id: 'st-gallen',
    category: 'local',
    name: 'St. Gallen datasets including dog waste bins',
    url: 'https://daten.stadt.sg.ch/',
    tools: ['swiss_catalog_search', 'swiss_open_dataset_records'],
  },
  {
    id: 'overpass',
    category: 'local',
    name: 'OpenStreetMap POIs: fondue, raclette, fuel, post offices and more',
    url: 'https://overpass-turbo.eu/',
    note: 'Public shared endpoint not proxied.',
  },
  {
    id: 'als-wikipedia',
    category: 'local',
    name: 'Alemannic Wikipedia',
    url: alemannicWikipediaUrl,
    operations: alemannicWikipediaOperations,
    actionOrder: 20,
    search: {
      operations: {
        search: { aliases: 'alemannic wikipedia|alemannische wikipedia' },
      },
    },
  },
  {
    id: 'musicbrainz',
    category: 'local',
    name: 'MusicBrainz music catalogue',
    url: 'https://musicbrainz.org/',
  },
  {
    id: 'commons',
    category: 'local',
    name: 'Wikimedia Commons: Swiss cows',
    url: 'https://commons.wikimedia.org/wiki/Category:Cows_in_Switzerland',
  },
];
