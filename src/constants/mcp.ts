/** Shared by the HTTP server and the built-in Streamable HTTP clients. */
export const preferredProtocol = '2025-11-25';
export const supportedProtocols: readonly string[] = [preferredProtocol, '2025-06-18'];
export const mcpProtocolHeader = 'MCP-Protocol-Version';
export const mcpAccept = 'application/json, text/event-stream';

/** Limits of the public JSON-RPC envelope, not the upstream provider's HTTP limits. */
export const maxRequestBytes = 24_576;
export const maxResultChars = 100_000;

/** How long the public endpoint asks clients to wait after a rate-limit response. */
export const mcpRetryAfterSeconds = 60;

/** Public tool error quoted by the docs and permitted by the response error policy. */
export const resultTooLargeMessage = 'Result too large; lower the limit';
