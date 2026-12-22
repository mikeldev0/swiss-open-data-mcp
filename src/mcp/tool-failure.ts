import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { InputError, SourceUnavailableError } from '@/mcp/http';
import { toolError } from '@/mcp/result';

/** Provider errors safe to show verbatim; anything else gets a generic message. */
const publicError =
  /^Provider HTTP \d{3}$|^Provider response exceeds size limit$|^Result too large; lower the limit$/;

/** Turns a thrown value into the tool error an agent may see, optionally citing a source. */
export function failure(error: unknown, source?: string): CallToolResult {
  if (error instanceof InputError || error instanceof SourceUnavailableError)
    return toolError(error.message);
  const message = error instanceof Error ? error.message : '';
  const text = publicError.test(message)
    ? message
    : 'The upstream data could not be retrieved. Retry later or visit the source directly.';
  return toolError(source ? `${text.replace(/\.$/, '')}. Source: ${source}` : text);
}
