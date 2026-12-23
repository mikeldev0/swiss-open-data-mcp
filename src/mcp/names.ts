/** Tool names, dependency-free so the browser prompt can import them too. */
export const catalogSearchTool = 'swiss_catalog_search';
export const datasetRecordsTool = 'swiss_open_dataset_records';
export const departuresTool = 'swiss_departures';
export const feedbackTool = 'swiss_send_feedback';
export const findTool = 'swiss_find_sources';
export const describeTool = 'swiss_describe_source';
export const queryTool = 'swiss_query_source';
export const findActionsTool = 'swiss_find_actions';
/** The gateway, in the order an agent should call it. */
export const gatewayTools = [findTool, describeTool, queryTool];
/** Actions that /mcp exposes as their own tools; /mcp/full exposes every action. */
export const coreTools = [
  'swiss_postal_codes',
  'swiss_geo_search',
  'swiss_elevation',
  departuresTool,
  'swiss_transport_connections',
];
/** Tools that only read the built-in directory, never a provider. */
export const closedWorldTools = new Set([findTool, describeTool, findActionsTool]);

/** The two endpoints share one catalogue. Lite keeps tools/list small; full lists every action. */
export type Profile = 'lite' | 'full';
export const endpointPath = {
  lite: '/mcp',
  full: '/mcp/full',
  plugin: '/mcp/openai',
  claude: '/mcp/claude',
} as const;
