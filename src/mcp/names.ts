/** Gateway tool names, dependency-free so the browser prompt can import them too. */
export const findTool = 'swiss_find_sources';
export const describeTool = 'swiss_describe_source';
export const queryTool = 'swiss_query_source';
/** The gateway, in the order an agent should call it. */
export const gatewayTools = [findTool, describeTool, queryTool];
/** Tools that only read the built-in directory, never a provider. */
export const closedWorldTools = new Set([findTool, describeTool]);
