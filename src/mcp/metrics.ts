import {
  InputError,
  isProviderTimeout,
  ProviderBodyError,
  ProviderHttpError,
  SourceUnavailableError,
} from '@/mcp/http';
import { endpointPath } from '@/mcp/names';
import type { ServerProfile } from '@/mcp/server';
import type { Action } from '@/mcp/sources';

export type MetricsBinding = Pick<AnalyticsEngineDataset, 'writeDataPoint'>;

function failureCategory(error: unknown) {
  if (error instanceof ProviderHttpError) return 'provider_http';
  if (error instanceof InputError) return 'invalid_input';
  if (error instanceof ProviderBodyError) return 'provider_body';
  if (error instanceof SourceUnavailableError) return 'source_unavailable';
  if (isProviderTimeout(error)) return 'provider_timeout';
  return 'tool_error';
}

/** One stateless RPC request. Never pass request fields, error messages or tool outputs to the binding. */
export class OperationMetrics {
  private readonly start = performance.now();
  private tool = 'none';
  private source = 'none';
  private category: ReturnType<typeof failureCategory> | 'none' = 'none';
  private upstreamStatus = 0;

  private constructor(
    private readonly binding: MetricsBinding,
    private readonly profile: ServerProfile,
  ) {}

  static forRequest(binding: MetricsBinding | undefined, profile: ServerProfile) {
    if (binding && Object.hasOwn(endpointPath, profile))
      return new OperationMetrics(binding, profile);
    return undefined;
  }

  /** Only called inside a registered read-only tool callback; never use the client-supplied name. */
  startedTool(registeredName: string) {
    this.tool = registeredName;
  }

  selectedAction(action: Action) {
    this.source = action.source;
  }

  failed(error: unknown) {
    this.category = failureCategory(error);
    if (error instanceof ProviderHttpError) this.upstreamStatus = error.status;
  }

  toolError() {
    if (this.category === 'none') this.category = 'tool_error';
  }

  finish(status: number) {
    const tool = this.tool !== 'none';
    if (!tool && status < 400) return;
    const httpCategory = status >= 500 ? 'http_failure' : 'http_rejected';
    const category = status >= 400 ? httpCategory : this.category;
    try {
      this.binding.writeDataPoint({
        indexes: [this.profile],
        blobs: [
          tool ? 'tool' : 'transport',
          this.tool,
          this.source,
          category === 'none' ? 'success' : 'error',
          category,
        ],
        doubles: [performance.now() - this.start, status, this.upstreamStatus],
      });
    } catch {
      // A refused write must not change the response, trigger a retry or log its contents.
    }
  }
}
