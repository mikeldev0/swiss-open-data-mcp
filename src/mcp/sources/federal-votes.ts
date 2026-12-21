import { z } from 'zod';
import { InputError, ProviderHttpError, type Api } from '@/mcp/http';
import { isoDate } from '@/mcp/schema';
import { operation } from '@/mcp/sources/operation';

interface Count {
  gebietAusgezaehlt: boolean;
  jaStimmenInProzent: number | null;
  jaStimmenAbsolut: number | null;
  neinStimmenAbsolut: number | null;
  stimmbeteiligungInProzent: number | null;
  anzahlStimmberechtigte: number | null;
}
interface Area {
  geoLevelnummer: string;
  geoLevelname: string;
  resultat: Count;
}
interface Canton extends Area {
  gemeinden: Area[];
}
interface Proposal {
  vorlagenId: number;
  vorlagenTitel: { langKey: string; text: string }[];
  vorlageBeendet: boolean;
  provisorisch: boolean;
  vorlageAngenommen: boolean | null;
  vorlagenArtId: number;
  doppeltesMehr: boolean;
  staende: Record<
    'jaStaendeGanz' | 'jaStaendeHalb' | 'neinStaendeGanz' | 'neinStaendeHalb',
    number | null
  >;
  resultat: Count;
  kantone: Canton[];
}
interface VotingDay {
  abstimmtag: string;
  timestamp: string;
  spatial_reference: { spatial_unit: string; spatial_date: string }[];
  schweiz: { vorlagen: Proposal[] };
}

export const federalVotesDataset =
  'https://opendata.swiss/en/dataset/echtzeitdaten-am-abstimmungstag-zu-eidgenoessischen-abstimmungsvorlagen';
const votesBase = 'https://ogd-static.voteinfo-app.ch/v1/ogd/';

/** Canton codes in FSO canton-number order: ZH is 1, JU is 26. */
const cantonCodes = [
  'ZH',
  'BE',
  'LU',
  'UR',
  'SZ',
  'OW',
  'NW',
  'GL',
  'ZG',
  'FR',
  'SO',
  'BS',
  'BL',
  'SH',
  'AR',
  'AI',
  'SG',
  'GR',
  'AG',
  'TG',
  'TI',
  'VD',
  'VS',
  'NE',
  'GE',
  'JU',
] as const;
type CantonCode = (typeof cantonCodes)[number];

// FSO proposal types (vorlagenArtId), checked against the 2010, 2020, 2022 and 2024 files.
const proposalKinds: Readonly<Record<number, string>> = {
  1: 'mandatory referendum',
  2: 'optional referendum',
  3: 'popular initiative',
  4: 'popular initiative with counter-proposal',
  5: 'direct counter-proposal',
  6: 'tie-break question (yes prefers the initiative)',
};

function tally(count: Count) {
  return {
    counted: count.gebietAusgezaehlt,
    yes_percent: count.jaStimmenInProzent,
    yes_votes: count.jaStimmenAbsolut,
    no_votes: count.neinStimmenAbsolut,
    turnout_percent: count.stimmbeteiligungInProzent,
    eligible_voters: count.anzahlStimmberechtigte,
  };
}

/** A canton's or municipality's popular majority, derived from the counted yes and no votes. */
function majority({ gebietAusgezaehlt, jaStimmenAbsolut: yes, neinStimmenAbsolut: no }: Count) {
  if (!gebietAusgezaehlt || yes === null || no === null) return null;
  if (yes === no) return 'tie';
  return yes > no ? 'yes' : 'no';
}

function areaResult(area: Area, extra: Record<string, string> = {}) {
  return {
    ...extra,
    name: area.geoLevelname,
    ...tally(area.resultat),
    majority: majority(area.resultat),
  };
}

/** Cantonal votes, counting each half canton (OW, NW, BS, BL, AR, AI) as half a vote. */
function cantonVotes({ staende }: Proposal) {
  const { jaStaendeGanz, jaStaendeHalb, neinStaendeGanz, neinStaendeHalb } = staende;
  if (jaStaendeGanz === null || neinStaendeGanz === null) return null;
  return {
    yes: jaStaendeGanz + (jaStaendeHalb ?? 0) / 2,
    no: neinStaendeGanz + (neinStaendeHalb ?? 0) / 2,
  };
}

function title(proposal: Proposal, language: string) {
  const titles = proposal.vorlagenTitel;
  const text = (titles.find((t) => t.langKey === language) ?? titles[0])?.text ?? '';
  return text.replace(/\s+/g, ' ').trim();
}

interface Filters {
  language: string;
  canton?: CantonCode | undefined;
  municipality_id?: number | undefined;
}

function cantonResults(proposal: Proposal, { canton, municipality_id }: Filters) {
  const number = canton ? String(cantonCodes.indexOf(canton) + 1) : undefined;
  const selected = proposal.kantone.filter((k) => !number || k.geoLevelnummer === number);
  const municipality = proposal.kantone
    .flatMap((k) => k.gemeinden)
    .find((g) => g.geoLevelnummer === String(municipality_id));
  return {
    cantons: selected.map((k) =>
      areaResult(k, { canton: cantonCodes[Number(k.geoLevelnummer) - 1] ?? k.geoLevelnummer }),
    ),
    ...(municipality && {
      municipality: areaResult(municipality, { municipality_id: municipality.geoLevelnummer }),
    }),
  };
}

function proposalResult(proposal: Proposal, filters: Filters) {
  return {
    id: proposal.vorlagenId,
    title: title(proposal, filters.language),
    kind: proposalKinds[proposal.vorlagenArtId] ?? null,
    final: proposal.vorlageBeendet && !proposal.provisorisch,
    accepted: proposal.vorlageBeendet ? proposal.vorlageAngenommen : null,
    requires_canton_majority: proposal.doppeltesMehr,
    national: tally(proposal.resultat),
    canton_votes: proposal.doppeltesMehr ? cantonVotes(proposal) : null,
    ...cantonResults(proposal, filters),
  };
}

async function readVotingDay(api: Api, date: string) {
  try {
    return await api<VotingDay>(
      `${votesBase}sd-t-17-02-${date.replaceAll('-', '')}-eidgAbstimmung.json`,
    );
  } catch (error) {
    // The file name is the voting day; any other date has no file.
    if (error instanceof ProviderHttpError && error.status === 404)
      throw new InputError(
        `No federal popular vote results for ${date}. Voting days since 1981 are listed at ${federalVotesDataset}`,
      );
    throw error;
  }
}

export const federalResults = operation(
  {
    tool: 'swiss_federal_vote_results',
    description:
      'Federal popular vote results for one voting day since 1981: yes share, turnout and outcome per proposal, nationally and per canton.',
    coverage: 'Switzerland, federal popular votes since 1981',
    freshness: 'published',
    citation: federalVotesDataset,
    attribution:
      'Source: Federal Statistical Office (FSO), real-time data on federal popular votes. Commercial use requires permission from the FSO.',
  },
  {
    date: isoDate.refine((date) => date >= '1981-01-01', 'Federal vote data starts in 1981.'),
    canton: z.enum(cantonCodes).optional(),
    municipality_id: z.number().int().min(1).max(9999).optional(),
    language: z.enum(['de', 'fr', 'it', 'rm', 'en']).default('en'),
  },
  async (api, filters) => {
    const day = await readVotingDay(api, filters.date);
    const proposals = day.schweiz.vorlagen.map((proposal) => proposalResult(proposal, filters));
    if (!filters.municipality_id)
      return { vote_date: filters.date, updated: day.timestamp, proposals };
    // The FSO maps past results onto current municipalities ("voge" is the municipality level).
    const boundaries = day.spatial_reference.find((s) => s.spatial_unit === 'voge')?.spatial_date;
    if (!proposals.some((p) => p.municipality))
      throw new InputError(
        `Municipality ${filters.municipality_id} has no result on ${filters.date}. Use an FSO municipality number valid on ${boundaries ?? 'the current date'}.`,
      );
    return {
      vote_date: filters.date,
      updated: day.timestamp,
      municipality_boundaries: boundaries,
      proposals,
    };
  },
);
