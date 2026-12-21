import { ServiceUnavailableException } from '@nestjs/common';

export type LlmFailureReason =
  | 'llm_disabled'
  | 'upstream_http_error'
  | 'timeout'
  | 'network_error'
  | 'invalid_upstream_response'
  | 'cancelled';

export class LlmFailure extends ServiceUnavailableException {
  constructor(
    readonly reason: LlmFailureReason,
    readonly upstreamStatus?: number,
  ) {
    super('LLM service unavailable');
  }
}
