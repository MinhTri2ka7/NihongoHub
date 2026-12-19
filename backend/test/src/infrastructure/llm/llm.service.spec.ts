import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LlmService } from '../../../../src/infrastructure/llm/llm.service.js';
import { LlmFailure } from '../../../../src/infrastructure/llm/llm-failure.js';

const settings = vi.hoisted(() => ({
  enabled: true,
  accountId: '00000000000000000000000000000000',
  apiToken: 'test-token',
  model: '@cf/deepseek-ai/deepseek-v4.1-flash-1214',
  timeoutMs: 60000,
}));

vi.mock('../../../../src/config/env.config.js', () => ({
  envConfig: { llm: settings },
}));

describe('LlmService', () => {
  const service = new LlmService();
  const fetchMock = vi.fn();
  const messages = [{ role: 'user' as const, content: 'Giải thích は' }];

  beforeEach(() => {
    settings.enabled = true;
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends messages to the configured Workers AI model', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, result: { response: 'Giải thích' } }),
    });
    await expect(
      service.generateText(messages, { reasoningEffort: 'none' }),
    ).resolves.toBe('Giải thích');
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toContain(
      `/accounts/${settings.accountId}/ai/run/${settings.model}`,
    );
    expect(options.headers.Authorization).toBe('Bearer test-token');
    expect(JSON.parse(options.body)).toMatchObject({
      messages,
      max_completion_tokens: 1024,
      reasoning_effort: 'none',
    });
  });

  it('reads the completion choices format', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        result: { choices: [{ message: { content: 'Kết quả' } }] },
      }),
    });
    await expect(service.generateText(messages)).resolves.toBe('Kết quả');
  });

  it('sends the schema and reads a structured response', async () => {
    const schema = {
      type: 'object',
      properties: { translation: { type: 'string' } },
      required: ['translation'],
    };
    const result = { translation: 'Xin chào' };
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        result: { response: result },
      }),
    });
    await expect(
      service.generateText(messages, { jsonSchema: schema }),
    ).resolves.toBe(JSON.stringify(result));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      response_format: { type: 'json_schema', json_schema: schema },
    });
  });

  it('forwards caller cancellation to the upstream fetch', async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(
      (_url: string, options: RequestInit) =>
        new Promise((_resolve, reject) => {
          options.signal?.addEventListener(
            'abort',
            () => reject(new Error('aborted')),
            {
              once: true,
            },
          );
        }),
    );
    const pending = service.generateText(messages, {
      signal: controller.signal,
    });
    const signal = fetchMock.mock.calls[0][1].signal as AbortSignal;
    controller.abort();
    expect(signal.aborted).toBe(true);
    await expect(pending).rejects.toMatchObject({ reason: 'cancelled' });
  });

  it('distinguishes timeout, network, HTTP and invalid responses', async () => {
    const timeout = new AbortController();
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
    fetchMock.mockImplementationOnce(() => {
      timeout.abort();
      return Promise.reject(new Error('aborted'));
    });
    await expect(service.generateText(messages)).rejects.toMatchObject({
      reason: 'timeout',
    });
    vi.mocked(AbortSignal.timeout).mockReturnValue(
      new AbortController().signal,
    );
    fetchMock
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ ok: false, status: 429 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => {
          throw new SyntaxError('bad JSON');
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, result: {} }),
      });
    await expect(service.generateText(messages)).rejects.toMatchObject({
      reason: 'network_error',
    });
    await expect(service.generateText(messages)).rejects.toMatchObject({
      reason: 'upstream_http_error',
      upstreamStatus: 429,
    });
    for (let i = 0; i < 2; i++) {
      await expect(service.generateText(messages)).rejects.toMatchObject({
        reason: 'invalid_upstream_response',
      });
    }
  });

  it('rejects disabled and invalid requests without calling Cloudflare', async () => {
    await expect(service.generateText([])).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      service.generateText(messages, { maxTokens: 0 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    settings.enabled = false;
    await expect(service.generateText(messages)).rejects.toBeInstanceOf(
      LlmFailure,
    );
    await expect(service.generateText(messages)).rejects.toMatchObject({
      reason: 'llm_disabled',
    });
    await expect(service.generateText(messages)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps network, HTTP and invalid response errors to a safe 503', async () => {
    fetchMock
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, result: {} }),
      });
    for (let i = 0; i < 3; i++) {
      await expect(service.generateText(messages)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    }
  });
});
