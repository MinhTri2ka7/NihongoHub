import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GrammarService } from '../../../../src/module/grammar/grammar.service.js';

describe('GrammarService', () => {
  const repository = {
    listTopics: vi.fn(),
    listTopicCategories: vi.fn(),
    findTopic: vi.fn(),
    listTopicStages: vi.fn(),
    findPoint: vi.fn(),
    findPointSections: vi.fn(),
    findStage: vi.fn(),
    findStageQuestions: vi.fn(),
  };
  let service: GrammarService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new GrammarService(repository as never);
    repository.listTopicCategories.mockResolvedValue([{ category: 'Basics' }]);
  });

  it('applies filters before the bounded cursor query and returns next cursor', async () => {
    const rows = Array.from({ length: 31 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      orderIndex: index + 1,
      title: `Topic ${index + 1}`,
    }));
    repository.listTopics.mockResolvedValue(rows);

    const result = await service.listTopics(
      undefined,
      ' Basics ',
      '  です ',
      'N5',
    );

    expect(repository.listTopics).toHaveBeenCalledWith(null, 31, {
      category: 'Basics',
      search: 'です',
      level: 'N5',
    });
    expect(result.items).toHaveLength(30);
    expect(result).toMatchObject({
      categories: ['Basics'],
      limit: 30,
      hasMore: true,
    });
    const cursor = JSON.parse(
      Buffer.from(result.nextCursor!, 'base64url').toString(),
    );
    expect(cursor).toMatchObject({ kind: 'grammar-topics', id: rows[29].id });
  });

  it('rejects malformed or filter-mismatched cursor without querying topics', async () => {
    await expect(service.listTopics('%%%')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    repository.listTopics.mockResolvedValue(
      Array.from({ length: 31 }, (_, index) => ({
        id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
        orderIndex: index + 1,
      })),
    );
    const page = await service.listTopics(undefined, undefined, 'one');
    await expect(
      service.listTopics(page.nextCursor!, undefined, 'two'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.listTopics).toHaveBeenCalledOnce();
  });

  it('returns lesson sections and subtype-specific exercise payloads', async () => {
    repository.findPoint.mockResolvedValue([
      {
        topicSlug: 'basics',
        topicTitle: 'Basics',
        jlptLevel: 'N5',
        stageId: 'stage-id',
        stageNumber: 1,
        stageTitle: 'Stage 1',
        pointId: 'point-id',
        pointTitle: 'は',
        pattern: 'A は B',
        explanation: 'Topic marker',
        orderIndex: 1,
      },
    ]);
    repository.findPointSections.mockResolvedValue([
      { id: 'section-id', sectionOrder: 1, theoryContent: [{ type: 'text' }] },
    ]);
    repository.findStage.mockResolvedValue([
      { stageNumber: 1, title: 'Stage 1' },
    ]);
    repository.findStageQuestions.mockResolvedValue([
      {
        id: 'question-id',
        typeKey: 'REORDER_SENTENCE',
        reorderItems: [{ text: 'です', position: 2 }],
      },
    ]);

    await expect(
      service.getPointLesson('basics', 'stage-id', 'point-id'),
    ).resolves.toMatchObject({
      point: { title: 'は', pattern: 'A は B' },
      sections: [{ sectionOrder: 1 }],
    });
    await expect(
      service.getStageQuestions('basics', 'stage-id'),
    ).resolves.toMatchObject({
      questionCount: 1,
      items: [{ typeKey: 'REORDER_SENTENCE', reorderItems: [{ position: 2 }] }],
    });
  });

  it('returns not found for unpublished or missing resources', async () => {
    repository.findTopic.mockResolvedValue([]);
    repository.findPoint.mockResolvedValue([]);
    repository.findStage.mockResolvedValue([]);
    await expect(service.getTopic('hidden')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.getPointLesson('hidden', 'stage', 'point'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.getStageQuestions('hidden', 'stage'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
