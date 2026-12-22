import { fedlexOperations } from '@/mcp/sources/official-data';
import { parliamentOperations, voteOperations } from '@/mcp/sources/society';
import { zefix } from '@/mcp/sources/zefix';
import { snbOperations } from '@/mcp/sources/economy';
import { coinbase } from '@/mcp/sources/coinbase';
import type { SourceDescriptor } from '@/mcp/sources/descriptors/types';

export const governmentDescriptors: SourceDescriptor[] = [
  {
    id: 'fedlex',
    category: 'government',
    name: 'Federal legislation',
    url: 'https://fedlex.data.admin.ch/',
    operations: fedlexOperations,
    actionOrder: 25,
    search: {
      operations: {
        act: {
          aliases:
            'law|laws|gesetz|gesetze|loi|lois|legge|leggi|ley|leyes|federal legislation|federal constitution|sr number|lei federale|ley federal|bundesgesetz|loi fédérale|lescha federala',
        },
        versions: {
          aliases:
            'law versions|consolidated law|version de la ley|fassung des gesetzes|version consolidée|versione consolidata',
        },
      },
    },
  },
  {
    id: 'parliament',
    category: 'government',
    name: 'Federal Parliament',
    url: 'https://www.parlament.ch/',
    operations: parliamentOperations,
    actionOrder: 15,
    search: {
      aliases: 'parliamentary motion|parlament|parlement|parlamento|moción',
      operations: {
        search_business: {
          aliases: 'parliament|parliamentary motions',
          includeSourceAliases: true,
        },
      },
    },
  },
  {
    id: 'openparldata',
    category: 'government',
    name: 'Cantonal and local parliaments',
    url: 'https://openparldata.ch/',
  },
  {
    id: 'swissvotes',
    category: 'government',
    name: 'Swiss votes since 1848',
    url: 'https://swissvotes.ch/',
  },
  {
    id: 'votes',
    category: 'government',
    name: 'Federal popular vote results (FSO)',
    url: 'https://opendata.swiss/en/dataset/echtzeitdaten-am-abstimmungstag-zu-eidgenoessischen-abstimmungsvorlagen',
    operations: voteOperations,
    actionOrder: 16,
    search: {
      operations: {
        federal_results: {
          aliases:
            'votes|popular vote|federal vote|referendum|vote result|vote results|votes in canton|votes in the canton|abstimmung|abstimmungen|volksabstimmung|votation|votations|votazione|votazioni|votación|votaciones|referéndum|referendum federal|votaziun',
        },
      },
    },
  },
  {
    id: 'lobbywatch',
    category: 'government',
    name: 'Lobbying transparency',
    url: 'https://lobbywatch.ch/',
  },
  {
    id: 'entscheidsuche',
    category: 'government',
    name: 'Court decisions',
    url: 'https://entscheidsuche.ch/',
  },
  {
    id: 'opencaselaw',
    category: 'government',
    name: 'Court decisions and legislation',
    url: 'https://opencaselaw.ch/',
  },
  {
    id: 'official-gazette',
    category: 'government',
    name: 'Official gazettes',
    url: 'https://amtsblattportal.ch/',
  },
  {
    id: 'uid',
    category: 'economy',
    name: 'Business identifier directory',
    url: 'https://www.uid.admin.ch/',
  },
  {
    id: 'simap',
    category: 'economy',
    name: 'Public procurement',
    url: 'https://simap.ch/',
  },
  {
    id: 'tax',
    category: 'economy',
    name: 'Federal tax calculator',
    url: 'https://swisstaxcalculator.estv.admin.ch/',
  },
  {
    id: 'zefix',
    category: 'economy',
    name: 'Zefix',
    url: 'https://www.zefix.admin.ch/',
    note: 'Active-entity extract from the Federal Commercial Registry Office via LINDAS; not a certified extract.',
    operations: zefix,
    actionOrder: 24,
    search: {
      aliases:
        'zefix|company|companies|commercial register|legal name|uid|handelsregister|firmenregister|firmenname|firma|unternehmen|registre du commerce|raison sociale|entreprise|registro di commercio|ragione sociale|azienda|register da commerzi|interpresa|registro mercantil|razón social|empresa',
      operations: {
        search: { includeSourceAliases: true },
      },
    },
  },
  {
    id: 'snb',
    category: 'economy',
    name: 'National Bank statistics',
    url: 'https://data.snb.ch/',
    operations: snbOperations,
    actionOrder: 21,
    search: {
      operations: {
        exchange_rates: {
          aliases:
            'exchange rate|exchange rates|currency conversion|how many francs|wie viele franken|combien de francs|quanti franchi|quants francs|cuántos francos|eur chf|eur to chf|usd to chf|euro to franc|wechselkurs|devisenkurs|taux de change|tasso di cambio|tipo de cambio|cambio euro franco',
        },
        consumer_prices: {
          aliases:
            'inflation|consumer prices|cpi|teuerung|landesindex|konsumentenpreise|prix à la consommation|inflazione|prezzi al consumo|inflación|ipc|precios al consumo',
        },
        policy_rate: {
          aliases:
            'interest rate|policy rate|saron|leitzins|taux directeur|tasso guida|tipo de interés|tipo oficial',
        },
      },
    },
  },
  {
    id: 'coinbase',
    category: 'economy',
    name: 'Cryptocurrency reference prices (Coinbase)',
    url: 'https://www.coinbase.com/',
    operations: coinbase,
    actionOrder: 17,
    search: {
      operations: {
        ticker: {
          aliases: 'cryptocurrency quote|precio criptomoneda|kriptokurs|cours cryptomonnaie',
        },
        bitcoin_chf: { aliases: 'bitcoin|btc' },
      },
    },
  },
];
