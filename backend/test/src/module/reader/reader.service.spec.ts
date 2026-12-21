import { HttpException, ServiceUnavailableException } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExplainReaderDto } from '../../../../src/module/reader/dto/explain-reader.dto.js';
import { ReaderService } from '../../../../src/module/reader/reader.service.js';
import { LlmFailure } from '../../../../src/infrastructure/llm/llm-failure.js';

describe('ReaderService', () => {
  const llm = { generateText: vi.fn() };
  const errorLog = { write: vi.fn() };
  const service = new ReaderService(llm as never, errorLog as never);
  const result = {
    translation: 'Tôi là học sinh.',
    grammar: ['は đánh dấu chủ đề.'],
    examples: [
      { japanese: '私は先生です。', translation: 'Tôi là giáo viên.' },
    ],
  };

  beforeEach(() => {
    vi.resetAllMocks();
    llm.generateText.mockResolvedValue(JSON.stringify(result));
  });

  it('validates selected text length and whitespace', async () => {
    for (const text of ['', '   ', 'a'.repeat(4001), 123]) {
      expect(
        (await validate(plainToInstance(ExplainReaderDto, { text }))).length,
      ).toBeGreaterThan(0);
    }
    expect(
      await validate(
        plainToInstance(ExplainReaderDto, { text: '私は学生です。' }),
      ),
    ).toHaveLength(0);
  });

  it('returns structured results', async () => {
    await expect(service.explain(' 私は学生です。 ')).resolves.toEqual(result);
    expect(llm.generateText).toHaveBeenCalledWith(
      expect.arrayContaining([
        { role: 'user', content: JSON.stringify({ text: '私は学生です。' }) },
      ]),
      {
        maxTokens: 1536,
        reasoningEffort: 'low',
        jsonSchema: expect.objectContaining({
          required: ['translation', 'grammar', 'examples'],
          additionalProperties: false,
        }),
      },
    );
  });

  it('allows repeated requests without a Redis counter', async () => {
    for (let i = 0; i < 13; i++) {
      await expect(service.explain('はい')).resolves.toEqual(result);
    }
    expect(llm.generateText).toHaveBeenCalledTimes(13);
  });

  it('passes the cancellation signal to the LLM', async () => {
    const { signal } = new AbortController();
    await service.explain('はい', signal);
    expect(llm.generateText).toHaveBeenCalledWith(expect.any(Array), {
      maxTokens: 1536,
      reasoningEffort: 'low',
      jsonSchema: expect.any(Object),
      signal,
    });
  });

  it('rejects malformed AI output safely', async () => {
    llm.generateText.mockResolvedValueOnce('not JSON');
    await expect(service.explain('はい')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    llm.generateText.mockResolvedValueOnce(
      JSON.stringify({ translation: 'x', grammar: [], examples: [] }),
    );
    await expect(service.explain('はい')).rejects.toBeInstanceOf(HttpException);
  });

  it('logs classified failures with request ID and without text', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const localLog = { write: vi.fn() };
    const reader = new ReaderService(llm as never, localLog as never);
    try {
      llm.generateText.mockRejectedValueOnce(new LlmFailure('timeout'));
      await expect(
        reader.explain('private text', undefined, 'req-1'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      llm.generateText.mockRejectedValueOnce(
        new LlmFailure('upstream_http_error', 403),
      );
      await expect(
        reader.explain('private text', undefined, 'req-2'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      llm.generateText.mockResolvedValueOnce('invalid private output');
      await expect(
        reader.explain('private text', undefined, 'req-3'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      const entries = localLog.write.mock.calls.map(([entry]) => entry);
      expect(entries).toMatchObject([
        { request_id: 'req-1', reason: 'timeout' },
        {
          request_id: 'req-2',
          reason: 'upstream_http_error',
          upstream_status: 403,
        },
        { request_id: 'req-3', reason: 'invalid_ai_json' },
      ]);
      expect(JSON.stringify(localLog.write.mock.calls)).not.toContain(
        'private',
      );
      expect(warn).toHaveBeenCalledTimes(3);
    } finally {
      warn.mockRestore();
    }
  });
});
