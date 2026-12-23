import { hourlyForecast } from '@/mcp/sources/forecast';
import {
  meteoSwissOperations,
  slfOperations,
  riverOperations,
  gbifOperations,
  sunOperations,
} from '@/mcp/sources/nature';
import { earthquakeOperations } from '@/mcp/sources/public-registers';
import { zurichLakeWeather } from '@/mcp/sources/zurich-lake-weather';
import { energyChartOperations } from '@/mcp/sources/society';
import { energyChartsSource } from '@/constants/providers';
import { elcomOperations } from '@/mcp/sources/official-data';
import type { SourceDescriptor } from '@/mcp/sources/descriptors/types';

export const environmentDescriptors: SourceDescriptor[] = [
  {
    id: 'met-norway',
    category: 'nature',
    name: 'MET Norway Locationforecast',
    url: 'https://api.met.no/weatherapi/locationforecast/2.0/documentation',
    operations: { hourly_forecast: hourlyForecast },
    actionOrder: 13,
    search: {
      aliases:
        'weather forecast|hourly forecast|wettervorhersage|wetter morgen|prévisions météo|météo demain|previsioni meteo|tempo farà|pronóstico|qué tiempo hará|tiempo mañana|previsiun',
      operations: {
        hourly_forecast: {
          aliases:
            'forecast|will it rain|will it snow|weather tomorrow|previsión|va a llover|lloverá|temperatura hará|fera-t-il|wird es regnen|meteo domani',
          includeSourceAliases: true,
        },
      },
    },
  },
  {
    id: 'meteoswiss',
    category: 'nature',
    name: 'MeteoSwiss station measurements',
    url: 'https://opendatadocs.meteoswiss.ch/a-data-groundbased/a1-automatic-weather-stations',
    operations: meteoSwissOperations,
    actionOrder: 8,
    search: {
      aliases:
        'current weather|air temperature|wetter|lufttemperatur|météo|temperatura aria|meteo attuale|tiempo actual|tiempo en|temperatura aire',
      operations: {
        nearest_stations: {
          aliases:
            'nearest weather station|weather stations nearby|nächste wetterstation|station météo proche|stazione meteo vicina|estación meteorológica cercana',
        },
        pollen: {
          aliases:
            'pollen|hay fever|pollenflug|heuschnupfen|pollens|rhume des foins|pollini|febbre da fieno|polen|alergia al polen',
        },
        current: {
          aliases:
            'weather|temperature now|how warm|wie warm|il fait combien|quanto fa caldo|qué temperatura|qué tiempo hace',
          includeSourceAliases: true,
        },
      },
    },
  },
  {
    id: 'open-meteo',
    category: 'nature',
    name: 'Forecast with MeteoSwiss models',
    url: 'https://open-meteo.com/en/docs/meteoswiss-api',
    note: 'Check non-commercial terms or configure a licensed endpoint; not proxied.',
    search: {
      aliases: 'weather forecast|wettervorhersage|prévisions météo|previsioni meteo|pronóstico',
    },
  },
  {
    id: 'meteoalarm',
    category: 'nature',
    name: 'Weather warnings',
    url: 'https://feeds.meteoalarm.org/',
  },
  {
    id: 'slf',
    category: 'nature',
    name: 'WSL Institute for Snow and Avalanche Research SLF',
    url: 'https://www.slf.ch/',
    operations: slfOperations,
    actionOrder: 9,
    search: {
      aliases:
        'snow conditions|snowpack|schneelage|enneigement|avalanche|avalanches|avalanche danger|lawinenbulletin|lawinengefahr|danger d’avalanche|pericolo valanghe|valanghe|lavinas|privel da lavinas|aludes|avalanchas|alud',
      operations: {
        bulletin: { includeSourceAliases: true },
      },
    },
  },
  {
    id: 'earthquakes',
    category: 'nature',
    name: 'Swiss Seismological Service',
    url: 'https://www.seismo.ethz.ch/',
    operations: earthquakeOperations,
    actionOrder: 23,
    search: {
      operations: {
        events: {
          aliases:
            'earthquake|earthquakes|seismic events|erdbeben|séisme|séismes|terremoto|terremotos|terratrembel',
        },
      },
    },
  },
  {
    id: 'rivers',
    category: 'nature',
    name: 'Hydrology and river temperatures',
    url: 'https://api.existenz.ch/',
    operations: riverOperations,
    actionOrder: 10,
    search: {
      aliases:
        'river flow|river level|water temperature|abfluss|pegel|wassertemperatur|débit rivière|niveau rivière|portata fiume|livello fiume|caudal río|nivel río|Aare|Rhône|Rhine|Rhein',
      operations: {
        stations: { aliases: 'gauging station|gauging stations|river station|river stations' },
        latest: {
          aliases:
            'how warm is the aare|aare temperature|wie warm ist die aare|temperatura del río|water temperature|river temperature|river flow|river level|abfluss|pegel|wassertemperatur|débit rivière|niveau rivière|portata fiume|livello fiume|caudal río|caudal del río|nivel río|nivel del río',
        },
      },
    },
  },
  {
    id: 'lakes',
    category: 'nature',
    name: 'Swiss lake temperatures',
    url: 'https://alplakes.eawag.ch/',
  },
  {
    id: 'zurich-lake-weather',
    category: 'nature',
    name: 'Lake Zürich weather stations (Wasserschutzpolizei)',
    url: 'https://data.stadt-zuerich.ch/dataset/sid_wapo_wetterstationen',
    operations: zurichLakeWeather,
    actionOrder: 29,
    search: {
      localScope: 'zurich',
      operations: {
        latest: {
          aliases:
            'lake zurich|how warm is lake zurich|wie warm ist der zürichsee|lake temperature|lake water temperature|zürichsee|seetemperatur|wassertemperatur see|wind on the lake|lac de zurich|température du lac|lago di zurigo|temperatura del lago|lago de zúrich',
        },
      },
    },
  },
  {
    id: 'glaciers',
    category: 'nature',
    name: 'Swiss glacier monitoring',
    url: 'https://glamos.ch/',
  },
  {
    id: 'gbif',
    category: 'nature',
    name: 'Biodiversity observations',
    url: 'https://www.gbif.org/developer/summary',
    note: 'Aggregates only; consult dataset licences and cite the original records.',
    operations: gbifOperations,
    actionOrder: 11,
    search: {
      aliases: 'species observations|arten|espèces|specie|especies|observaziuns da spezias',
      operations: {
        species_count: { aliases: 'species count|species occurrences', includeSourceAliases: true },
      },
    },
  },
  {
    id: 'sun',
    category: 'nature',
    name: 'Sunrise and sunset',
    url: 'https://sunrise-sunset.org/api',
    note: 'Attribution required.',
    operations: sunOperations,
    actionOrder: 12,
    search: {
      aliases: 'sunrise|sunset|sonnenaufgang|lever du soleil|tramonto|amanecer|uras dal sulegl',
      operations: {
        times: { includeSourceAliases: true },
      },
    },
  },
  {
    id: 'energy-charts',
    category: 'energy',
    name: 'Electricity mix and spot prices',
    url: energyChartsSource,
    operations: energyChartOperations,
    actionOrder: 14,
    search: {
      aliases:
        'spot price|electricity price|strompreis|prix électricité|prix de l’électricité|prezzo elettricità|prezzo dell’elettricità|precio electricidad|precio de la electricidad|precio de la luz',
      operations: {
        spot_price: { includeSourceAliases: true },
      },
    },
  },
  {
    id: 'energy-dashboard',
    category: 'energy',
    name: 'Federal energy dashboard',
    url: 'https://energiedashboard.ch/',
  },
  {
    id: 'elcom',
    category: 'energy',
    name: 'Electricity tariffs by municipality',
    url: 'https://www.strompreis.elcom.admin.ch/',
    operations: elcomOperations,
    actionOrder: 26,
    search: {
      operations: {
        household: {
          aliases:
            'strom|household electricity tariff|domestic electricity tariff|tarifa eléctrica doméstica|tarif électrique résidentiel|haushaltsstromtarif|tariffa elettrica domestica',
        },
      },
    },
  },
  {
    id: 'vese-pvtarif',
    category: 'energy',
    name: 'Solar feed-in tariffs by municipality (VESE)',
    url: 'https://www.vese.ch/pvtarif/',
    note: 'API access is granted by email; not proxied.',
  },
];
