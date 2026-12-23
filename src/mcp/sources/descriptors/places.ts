import { catalogSearchTool, datasetRecordsTool } from '@/mcp/names';
import { parkingTerms } from '@/mcp/sources/descriptors/phrases';
import {
  openPlzOperations,
  geoAdminOperations,
  placeNameOperations,
  geoLayerOperations,
} from '@/mcp/sources/places';
import { geoSearchDocs } from '@/mcp/geo';
import { municipalityOperations } from '@/mcp/sources/public-registers';
import { transportOperations, sharedMobilityOperations } from '@/mcp/sources/mobility';
import { zurichParking } from '@/mcp/sources/zurich-parking';
import type { SourceDescriptor } from '@/mcp/sources/descriptors/types';

const departureTerms =
  'departure|departures|abfahrt|abfahrten|départ|départs|partenza|partenze|partenzas|próxima salida|próximas salidas';

export const placesDescriptors: SourceDescriptor[] = [
  {
    id: 'openplz',
    category: 'geography',
    name: 'OpenPLZ Switzerland',
    url: 'https://www.openplzapi.org/en/switzerland/',
    tools: ['swiss_postal_codes'],
    operations: openPlzOperations,
    actionOrder: 0,
    search: {
      aliases:
        'postcode|postal code|postleitzahl|code postal|codice postale|código postal|numers postals',
      operations: {
        localities: {
          aliases: 'postcode|postcodes|postal code|zip code|plz|npa|cap',
          includeSourceAliases: true,
        },
      },
    },
  },
  {
    id: 'geo-admin',
    category: 'geography',
    name: 'Federal geoportal search and elevation',
    url: 'https://api3.geo.admin.ch/',
    tools: ['swiss_geo_search', 'swiss_elevation', 'swiss_elevation_profile'],
    operations: geoAdminOperations,
    actionOrder: 1,
    search: {
      aliases:
        'altitude|height|höhe|adresse|indirizzo|altitudine|dirección|altitud|adressas|autezza',
      operations: {
        search: {
          aliases: 'geocode|geocoding|address lookup|find address|find an address|street address',
        },
        elevation: {
          aliases:
            'elevation|altitude|height above sea level|höhe über meer|altitud|altitudine|autezza',
        },
        elevation_profile: {
          aliases:
            'elevation gain|elevation profile|ascent|descent|höhenprofil|höhenmeter|aufstieg|dénivelé|profil altimétrique|dislivello|profilo altimetrico|desnivel|perfil de elevación',
        },
      },
    },
  },
  {
    id: 'nominatim',
    category: 'geography',
    name: 'OpenStreetMap Nominatim',
    url: 'https://operations.osmfoundation.org/policies/nominatim/',
    note: 'Public instance restrictions; not proxied.',
  },
  {
    id: 'ortsnamen',
    category: 'geography',
    name: 'Swiss place names',
    url: geoSearchDocs,
    operations: placeNameOperations,
    actionOrder: 2,
    search: {
      operations: {
        search: { aliases: 'place name|place names|gazetteer|ortsnamen' },
      },
    },
  },
  {
    id: 'municipalities',
    category: 'geography',
    name: 'Official municipality directory',
    url: 'https://www.agvchapp.bfs.admin.ch/',
    operations: municipalityOperations,
    actionOrder: 22,
    search: {
      operations: {
        search: {
          aliases:
            'municipality code|municipality codes|municipal register|gemeindeverzeichnis|bfs nummer|registre des communes|numéro ofs|codice comune|código municipal|registro de municipios',
        },
      },
    },
  },
  {
    id: 'geo-layers',
    category: 'geography',
    name: 'Federal geodata layers: buildings, solar, zoning and radon',
    url: 'https://docs.geo.admin.ch/',
    operations: geoLayerOperations,
    actionOrder: 3,
    search: {
      aliases: 'radon|solar roof|solardach|toit solaire|tetto solare|tejado solar',
      operations: {
        trail_closures: {
          aliases:
            'trail closure|hiking trail closed|hiking detour|wegsperrung|wanderweg gesperrt|fermeture sentier|chiusura sentiero|cierre senderos|cierre de senderos|desvío sendero',
        },
        at_point: { aliases: 'map layer|building zone', includeSourceAliases: true },
      },
    },
  },
  {
    id: 'geodienste',
    category: 'geography',
    name: 'Cantonal geodata including parcels',
    url: 'https://geodienste.ch/',
  },
  {
    id: 'transport',
    category: 'mobility',
    name: 'Swiss public transport',
    url: 'https://transport.opendata.ch/',
    tools: ['swiss_departures', 'swiss_transport_connections'],
    operations: transportOperations,
    actionOrder: 4,
    search: {
      aliases: `train timetable|train departures|next train|bus schedule|zugabfahrten|fahrplan|horaire train|orario treni|partenze treno|salidas de tren|horario autobús|traffic public|tren|${departureTerms}`,
      operations: {
        departures: {
          aliases: `train|trains|tram|trams|bus|buses|timetable|bus schedule|zugabfahrten|fahrplan|nächster zug|wann fährt|abfahrtstafel|horaire train|orario treni|partenze treno|prossime partenze|salidas de tren|horario autobús|próximo tren|trenes salen|tren|${departureTerms}`,
        },
        station_events: {
          aliases:
            'arrival board|station arrivals|arrivals|ankunft|ankünfte|arrivées|arrivi|llegadas',
        },
        locations: {
          aliases:
            'station id|stop id|nearby stops|nearest station|nearest stop|gare la plus proche|nächste haltestelle|parada más cercana|stazione più vicina',
        },
        connections: {
          aliases:
            'connection|connections|train journey|route from|train from|train to|how do i get from|comment aller de|comment se rendre de|come arrivo da|wie komme ich von|verbindung|itinéraire|correspondance|collegamento|itinerario|conexión|cómo llego de|cómo voy de|come vado da|co vegn jau da|traffic public',
        },
        fare_for_itinerary: {
          aliases:
            'train fare|train ticket price|how much is the train|prix du billet|prix du train|fahrpreis|ticketpreis|biglietto del treno|prezzo del biglietto|precio del tren|cuánto cuesta el tren|cuánto cuesta el billete',
        },
      },
    },
  },
  {
    id: 'sbb',
    category: 'mobility',
    name: 'SBB open data',
    url: 'https://data.sbb.ch/',
    tools: [catalogSearchTool, datasetRecordsTool],
  },
  {
    id: 'charging',
    category: 'mobility',
    name: 'Federal portal: charge points',
    url: 'https://data.geo.admin.ch/',
  },
  {
    id: 'shared-mobility',
    category: 'mobility',
    name: 'Shared mobility services',
    url: 'https://api.sharedmobility.ch/',
    operations: sharedMobilityOperations,
    actionOrder: 5,
    search: {
      aliases:
        'bike sharing|shared bikes|leihvelo|vélo partagé|bici condivisa|bicicleta compartida',
      operations: {
        nearby: {
          aliases:
            'bike|bikes|velo|velos|bici|bicicleta|shared scooters|shared cars|shared mobility',
          includeSourceAliases: true,
        },
      },
    },
  },
  {
    id: 'zurich-parking',
    category: 'mobility',
    name: 'Zürich car park guidance',
    url: 'https://www.pls-zh.ch/',
    operations: zurichParking,
    actionOrder: 28,
    search: {
      localScope: 'zurich',
      operations: {
        free_spaces: { aliases: parkingTerms },
      },
    },
  },
];
