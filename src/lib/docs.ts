import { z } from 'zod';
import { docsText, type DocsText } from '@/i18n/docs';
import { defaultLocale, localePath, type Locale } from '@/i18n/locales';
import { messages } from '@/i18n/messages';
import { actionGuidance, actionSummary, referenceLabel } from '@/i18n/reference';
import { sources } from '@/mcp/catalog';
import { coreTools, describeTool, endpointPath, queryTool } from '@/mcp/names';
import { actions, type Action } from '@/mcp/sources';
import { recordings, type Recording } from '@/lib/recordings';

/**
 * Action reference pages, generated from the action catalogue so they never drift from the
 * server. Each page is Markdown first: agents read it as is, and the site renders the same text.
 */

/** Sidebar labels for catalogue categories, in sidebar order. */
export const categoryLabels: Record<string, string> = {
  geography: 'Places',
  mobility: 'Mobility',
  local: 'Local',
  nature: 'Nature',
  energy: 'Energy',
  government: 'Government',
  economy: 'Economy',
  everyday: 'Everyday',
  data: 'Statistics',
};

/** The slice of JSON Schema that z.toJSONSchema writes for action inputs. */
interface JsonSchema {
  type?: string;
  description?: string;
  default?: unknown;
  enum?: unknown[];
  items?: JsonSchema | false;
  prefixItems?: JsonSchema[];
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  pattern?: string;
  format?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
}

export interface Param {
  name: string;
  type: string;
  required: boolean;
  /** Original schema prose, before translation and formatting with constraints. */
  description: string | undefined;
  details: string;
}

export interface ActionDoc extends Action {
  category: string;
  group: string;
  sourceName: string;
  citation: string;
  /** Listed as its own tool on /mcp too; otherwise /mcp reaches it through the gateway. */
  core: boolean;
  params: Param[];
  recording: Recording | undefined;
}

/** Docs pages end in a slash, as the static host serves them; other forms redirect. */
export const docsPath = (slug = '', locale: Locale = defaultLocale) =>
  localePath(locale, slug && slug !== 'index' ? `/docs/${slug}/` : '/docs/');
/** The Markdown twin of a docs page: /docs/install/ is /docs/install.md, /docs/ is /docs.md. */
export const markdownPath = (path: string) => `${path.replace(/\/$/, '')}.md`;
export const actionPath = (tool: string, locale: Locale = defaultLocale) =>
  docsPath(`actions/${tool}`, locale);
/** Parts of an action shown on both the home page and its docs page. */
type PairedPart = 'name' | 'description' | 'freshness';
/**
 * Marks a part for the page transition. src/components/PageTransitions.astro names it only when
 * the page on the other side shows the same part, so nothing flies in from nowhere.
 */
export const paired = (part: PairedPart, tool: string) => ({
  'data-vt': part,
  'data-vt-tool': tool,
});

const span = (text: DocsText, min?: number, max?: number) => {
  if (min === undefined && max === undefined) return '';
  if (min === undefined) return `${text.upTo} ${max}`;
  return max === undefined ? `${text.atLeast} ${min}` : `${min}–${max}`;
};

const labeled = (label: string, text: string) => (text ? `${label} ${text}` : '');

function typeLabel(s: JsonSchema): string {
  if (s.enum) return 'enum';
  if (s.prefixItems) return `[${s.prefixItems.map(typeLabel).join(', ')}]`;
  if (s.type === 'array') return `${s.items ? typeLabel(s.items) : 'value'}[]`;
  return s.type ?? 'value';
}

function arrayLimits(s: JsonSchema, text: DocsText) {
  if (!s.prefixItems) return labeled(text.items, span(text, s.minItems, s.maxItems));
  const ranges = s.prefixItems.map(
    (item) => span(text, item.minimum, item.maximum) || typeLabel(item),
  );
  return `[${ranges.join(', ')}]`;
}

/** Allowed values and limits in one short phrase, e.g. "1–10, default 5". */
function limits(s: JsonSchema, text: DocsText): string[] {
  const values = s.enum ?? (s.items && s.items.enum);
  // Prefer a named format or prose. Otherwise keep a required pattern visible to callers.
  const pattern = s.pattern && !s.description ? `\`${s.pattern}\`` : '';
  return [
    values ? `${text.oneOf} ${values.map((v) => `\`${String(v)}\``).join(', ')}` : '',
    span(text, s.minimum, s.maximum),
    labeled(text.length, span(text, s.minLength, s.maxLength)),
    arrayLimits(s, text),
    labeled(text.format, s.format ?? pattern),
    s.default === undefined ? '' : `${text.defaultValue} \`${JSON.stringify(s.default)}\``,
  ].filter(Boolean);
}

// Axis order and cross-coordinate limits are enforced by refinements, not JSON Schema.
const boxDetails: Record<string, string | undefined> = {
  bbox_lv95: 'West, south, east, north in Swiss LV95 metres.',
  bbox: 'West, south, east, north in WGS84; at most 0.5° per side.',
};

export function params(action: Action, locale: Locale = defaultLocale): Param[] {
  const schema = z.toJSONSchema(action.input, { io: 'input' }) as JsonSchema;
  const required = new Set(schema.required);
  return Object.entries(schema.properties ?? {}).map(([name, s]) => {
    const description = s.description ?? boxDetails[name];
    return {
      name,
      type: typeLabel(s),
      required: required.has(name),
      description,
      details: [
        description && referenceLabel(description, locale).replace(/\.$/, ''),
        ...limits(s, docsText[locale]),
      ]
        .filter(Boolean)
        .join('. '),
    };
  });
}

const sourceOf = (action: Action) => sources.find((s) => s.id === action.source);

export const actionDocs: ActionDoc[] = actions.map((action) => {
  const source = sourceOf(action);
  const category = source?.category ?? 'data';
  return {
    ...action,
    category,
    group: categoryLabels[category] ?? category,
    sourceName: source?.name ?? action.source,
    citation: action.citation ?? source?.url ?? '',
    core: coreTools.includes(action.tool),
    params: params(action),
    recording: recordings.find((r) => r.tool === action.tool),
  };
});

/** Actions grouped by category, in sidebar order. */
export const actionGroups = Object.entries(categoryLabels)
  .map(([category, label]) => ({
    label,
    actions: actionDocs.filter((doc) => doc.category === category),
  }))
  .filter((group) => group.actions.length > 0);

/** These filters are individually optional, but the operation needs at least one. */
const filterExamples: Record<string, Record<string, unknown> | undefined> = {
  swiss_postal_codes: { postcode: '8001' },
  swiss_transport_locations: { query: 'Zürich HB', type: 'station' },
  swiss_municipality_lookup: { bfs_code: '261' },
  swiss_parliament_search: { query: 'Energie' },
};

/** Prefer recorded arguments, then a worked example, then typed placeholders. */
function callArguments(doc: ActionDoc) {
  const example =
    doc.recording?.input ?? actionGuidance[doc.tool]?.input ?? filterExamples[doc.tool];
  if (example) return { args: example, template: false };
  const required = doc.params.filter((p) => p.required);
  const args = Object.fromEntries(required.map((p) => [p.name, `<${p.type}>`]));
  return { args, template: required.length > 0 };
}

export const jsonBlock = (value: unknown) =>
  ['```json', JSON.stringify(value, null, 2), '```'].join('\n');
const cell = (value: string | number) => String(value).replaceAll('|', '\\|');
const table = (columns: string[], rows: (string | number)[][]) =>
  [
    `| ${columns.join(' | ')} |`,
    `| ${columns.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
  ].join('\n');

function paramsSection(doc: ActionDoc, locale: Locale): string {
  const text = docsText[locale];
  if (doc.params.length === 0) return `## ${text.parameters}\n\n${text.none}`;
  const rows = params(doc, locale).map((p) => [
    `\`${p.name}\``,
    `\`${p.type}\``,
    p.required ? text.yes : text.no,
    p.details || '–',
  ]);
  return `## ${text.parameters}\n\n${table([text.name, text.type, text.required, text.details], rows)}`;
}

function callSection(doc: ActionDoc, text: DocsText): string {
  const { args, template } = callArguments(doc);
  const direct = jsonBlock({ name: doc.tool, arguments: args });
  const gateway = jsonBlock({
    name: queryTool,
    arguments: { source: doc.source, operation: doc.operation, params: args },
  });
  const directLabel = text.direct.replace('{full}', endpointPath.full);
  const lite = (doc.core ? text.core : text.gateway)
    .replace('{lite}', endpointPath.lite)
    .replace('{describe}', describeTool);
  return [
    `## ${text.call}`,
    ...(template ? [text.callTemplate] : []),
    directLabel,
    direct,
    lite,
    ...(doc.core ? [] : [gateway]),
  ].join('\n\n');
}

export function recordingSection({ recording }: ActionDoc, locale: Locale): string {
  if (!recording) return '';
  const text = docsText[locale];
  const note = text.recorded
    .replace('{date}', recording.recordedAt)
    .replace('{source}', recording.source);
  const columns = recording.columns.map((column) => referenceLabel(column, locale));
  return `## ${text.recording}\n\n${note}\n\n${table(columns, recording.rows)}`;
}

/** Key facts as a list: the docs page shows them as tags, the Markdown twin as text. */
export function actionFacts(doc: ActionDoc, locale: Locale = defaultLocale): string {
  const text = docsText[locale];
  return [
    `- ${text.freshness}: ${messages[locale][doc.freshness]}`,
    `- ${text.coverage}: ${referenceLabel(doc.coverage, locale)}`,
    `- ${text.source}: [${doc.sourceName}](${doc.citation})`,
    `- ${text.gatewayName}: \`${doc.source}.${doc.operation}\``,
  ].join('\n');
}

/** The page body under its title and facts. */
export function actionBody(doc: ActionDoc, locale: Locale = defaultLocale): string {
  const text = docsText[locale];
  const result = `## ${text.result}\n\n${text.resultText}`;
  return [
    actionGuidance[doc.tool]?.note[locale],
    paramsSection(doc, locale),
    callSection(doc, text),
    recordingSection(doc, locale),
    result,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** A page as one Markdown document: title, summary, then the body. */
export const markdownPage = (title: string, description: string, ...parts: string[]) =>
  `# ${title}\n\n${[description, ...parts].filter(Boolean).join('\n\n')}\n`;

/** The overview of every action, grouped as in the sidebar. */
export function actionsIndexBody(locale: Locale = defaultLocale): string {
  const text = docsText[locale];
  return actionGroups
    .map(
      (group) =>
        `## ${referenceLabel(group.label, locale)}\n\n${table(
          [text.action, text.answers, text.freshness, text.coverage],
          group.actions.map((a) => [
            `[\`${a.tool}\`](${actionPath(a.tool, locale)})`,
            actionSummary(a, locale),
            messages[locale][a.freshness],
            referenceLabel(a.coverage, locale),
          ]),
        )}`,
    )
    .join('\n\n');
}
