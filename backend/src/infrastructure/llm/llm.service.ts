import { BadRequestException, Injectable } from '@nestjs/common';
import { envConfig } from '../../config/env.config.js';
import { LlmFailure } from './llm-failure.js';
import type { LlmMessage, LlmTextOptions } from './llm.types.js';

function getResponseText(
  payload: unknown,
  structured: boolean,
): string | undefined {
  if (
    !payload ||
    typeof payload !== 'object' ||
    !('success' in payload) ||
    payload.success !== true ||
    !('result' in payload) ||
    !payload.result ||
    typeof payload.result !== 'object'
  ) {
    return undefined;
  }
  const result = payload.result;
  if ('response' in result && typeof result.response === 'string')
    return result.response;
  if (
    structured &&
    'response' in result &&
    result.response !== null &&
    typeof result.response === 'object'
  ) {
    return JSON.stringify(result.response);
  }
  if ('choices' in result && Array.isArray(result.choices)) {
    const message = result.choices[0]?.message;
    if (typeof message?.content === 'string') return message.content;
  }
  return undefined;
}

@Injectable()
export class LlmService {
  async generateText(
    messages: LlmMessage[],
    options: LlmTextOptions = {},
  ): Promise<string> {
    const settings = envConfig.llm;
    if (!settings.enabled) throw new LlmFailure('llm_disabled');

    const maxTokens = options.maxTokens ?? 1024;
    if (
      !Array.isArray(messages) ||
      !messages.length ||
      messages.some(
        (message) =>
          !message ||
          !['system', 'user', 'assistant'].includes(message.role) ||
          typeof message.content !== 'string' ||
          !message.content.trim(),
      ) ||
      !Number.isSafeInteger(maxTokens) ||
      maxTokens < 1 ||
      maxTokens > 8192 ||
      (options.reasoningEffort !== undefined &&
        !['none', 'low', 'high', 'max'].includes(options.reasoningEffort))
    )
      throw new BadRequestException('Invalid LLM input');

    const timeout = AbortSignal.timeout(settings.timeoutMs);
    const signal = options.signal
      ? AbortSignal.any([options.signal, timeout])
      : timeout;
    try {
      const response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${settings.accountId}/ai/run/${settings.model}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${settings.apiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messages,
            max_completion_tokens: maxTokens,
            ...(options.reasoningEffort
              ? { reasoning_effort: options.reasoningEffort }
              : {}),
            ...(options.jsonSchema
              ? {
                  response_format: {
                    type: 'json_schema',
                    json_schema: options.jsonSchema,
                  },
                }
              : {}),
          }),
          signal,
        },
      );
      if (!response.ok)
        throw new LlmFailure('upstream_http_error', response.status);
      let payload: unknown;
      try {
        payload = await response.json();
      } catch (error) {
        if (!signal.aborted && error instanceof SyntaxError)
          throw new LlmFailure('invalid_upstream_response');
        throw error;
      }
      const text = getResponseText(payload, !!options.jsonSchema);
      if (text === undefined) throw new LlmFailure('invalid_upstream_response');
      return text;
    } catch (error) {
      if (error instanceof LlmFailure) throw error;
      if (options.signal?.aborted) throw new LlmFailure('cancelled');
      if (timeout.aborted) throw new LlmFailure('timeout');
      throw new LlmFailure('network_error');
    }
  }
}
