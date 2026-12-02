import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { VocabularyService } from '../../../../src/module/vocabulary/vocabulary.service.js';

describe('VocabularyService', () => {
  it('returns at most 20 topics and a cursor when a next page exists', async () => {
    const topics = Array.from({ length: 21 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      slug: `topic-${index + 1}`,
      name: `Topic ${index + 1}`,
      description: null,
      levels: ['N5'],
      practiceStageCount: 0,
      wordCount: 0,
      masteredWords: 0,
      isEnrolled: false,
      orderIndex: index + 1,
    }));
    const repository = {
      findTopicsWithProgress: vi.fn().mockResolvedValue(topics),
      findCurrentStageRecords: vi.fn().mockResolvedValue([]),
    };
    const service = new VocabularyService(repository as never);

    const page = await service.listTopics('learner-id');

    expect(page.items).toHaveLength(20);
    expect(page).toMatchObject({ limit: 20, hasMore: true });
    expect(page.nextCursor).toBeTruthy();
    expect(repository.findTopicsWithProgress).toHaveBeenCalledWith(
      'learner-id',
      null,
      21,
    );
  });

  it('rejects an invalid topic cursor before querying the repository', async () => {
    const repository = {
      findTopicsWithProgress: vi.fn(),
      findCurrentStageRecords: vi.fn(),
    };
    const service = new VocabularyService(repository as never);

    await expect(
      service.listTopics('learner-id', 'bad-cursor'),
    ).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({ errorCode: 'BAD_REQUEST' }),
    });
    expect(repository.findTopicsWithProgress).not.toHaveBeenCalled();
  });

  it('rejects a stage cursor created for a different topic', async () => {
    const cursor = Buffer.from(
      JSON.stringify({
        version: 1,
        kind: 'stages',
        position: 20,
        id: '00000000-0000-4000-8000-000000000020',
        scope: 'other-topic',
      }),
    ).toString('base64url');
    const repository = {
      findTopicBySlug: vi.fn(),
      findPracticeStagesWithProgress: vi.fn(),
      findFirstIncompletePracticeStage: vi.fn(),
    };
    const service = new VocabularyService(repository as never);

    await expect(
      service.getTopicBySlug('greetings', 'learner-id', cursor),
    ).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({ errorCode: 'BAD_REQUEST' }),
    });
    expect(repository.findTopicBySlug).not.toHaveBeenCalled();
    expect(repository.findPracticeStagesWithProgress).not.toHaveBeenCalled();
  });

  it('returns enrollment and current-stage status for each topic', async () => {
    const repository = {
      findTopicsWithProgress: vi.fn().mockResolvedValue([
        {
          id: 'topic-id',
          slug: 'greetings',
          name: 'Chào hỏi cơ bản',
          description: null,
          levels: ['N5'],
          practiceStageCount: 2,
          wordCount: 0,
          masteredWords: 0,
          isEnrolled: true,
          orderIndex: 1,
        },
      ]),
      findCurrentStageRecords: vi.fn().mockResolvedValue([
        {
          topicId: 'topic-id',
          id: 'stage-1',
          title: 'Chào hỏi đầu tiên',
          stageNumber: 1,
        },
      ]),
    };
    const service = new VocabularyService(repository as never);

    await expect(service.listTopics('learner-id')).resolves.toEqual({
      limit: 20,
      hasMore: false,
      nextCursor: null,
      items: [
        {
          id: 'topic-id',
          slug: 'greetings',
          name: 'Chào hỏi cơ bản',
          description: null,
          levels: ['N5'],
          practiceStageCount: 2,
          wordCount: 0,
          masteredWords: 0,
          isEnrolled: true,
          currentStage: {
            id: 'stage-1',
            title: 'Chào hỏi đầu tiên',
            stageNumber: 1,
          },
        },
      ],
    });
  });

  it('returns enrolled stages with the current stage active and later stages locked', async () => {
    const repository = {
      findTopicBySlug: vi.fn().mockResolvedValue({
        id: 'topic-id',
        slug: 'greetings',
        name: 'Chào hỏi cơ bản',
        description: 'Chào hỏi',
        levels: ['N5'],
        practiceStageCount: 2,
        wordCount: 12,
        masteredWords: 8,
        isEnrolled: true,
      }),
      findPracticeStagesWithProgress: vi.fn().mockResolvedValue([
        {
          id: 'stage-1',
          title: 'Chào hỏi đầu tiên',
          description: null,
          level: 'N5',
          stageNumber: 1,
          wordCount: 10,
          masteredWords: 10,
          progressStatus: 'completed',
        },
        {
          id: 'stage-2',
          title: 'Làm quen và giới thiệu',
          description: null,
          level: 'N5',
          stageNumber: 2,
          wordCount: 2,
          masteredWords: 1,
          progressStatus: 'in_progress',
        },
      ]),
      findFirstIncompletePracticeStage: vi.fn().mockResolvedValue([
        {
          id: 'stage-2',
          title: 'Làm quen và giới thiệu',
          stageNumber: 2,
        },
      ]),
    };
    const service = new VocabularyService(repository as never);

    await expect(
      service.getTopicBySlug('greetings', 'learner-id'),
    ).resolves.toMatchObject({
      levels: ['N5'],
      isEnrolled: true,
      currentStage: {
        id: 'stage-2',
        title: 'Làm quen và giới thiệu',
        stageNumber: 2,
      },
      stages: {
        items: [
          { id: 'stage-1', stageNumber: 1, status: 'completed' },
          { id: 'stage-2', stageNumber: 2, status: 'active' },
        ],
        limit: 20,
        hasMore: false,
        nextCursor: null,
      },
    });
  });

  it('keeps every stage locked until the learner enrolls', async () => {
    const repository = {
      findTopicBySlug: vi.fn().mockResolvedValue({
        id: 'topic-id',
        slug: 'greetings',
        name: 'Chào hỏi cơ bản',
        description: null,
        levels: ['N5'],
        practiceStageCount: 1,
        wordCount: 0,
        masteredWords: 0,
        isEnrolled: false,
      }),
      findPracticeStagesWithProgress: vi.fn().mockResolvedValue([
        {
          id: 'stage-1',
          title: 'Chào hỏi đầu tiên',
          description: null,
          level: 'N5',
          stageNumber: 1,
          wordCount: 0,
          masteredWords: 0,
          progressStatus: null,
        },
      ]),
      findFirstIncompletePracticeStage: vi.fn().mockResolvedValue([
        {
          id: 'stage-1',
          title: 'Chào hỏi đầu tiên',
          stageNumber: 1,
        },
      ]),
    };
    const service = new VocabularyService(repository as never);

    await expect(
      service.getTopicBySlug('greetings', 'learner-id'),
    ).resolves.toMatchObject({
      isEnrolled: false,
      currentStage: null,
      stages: {
        items: [{ stageNumber: 1, status: 'locked' }],
        limit: 20,
        hasMore: false,
        nextCursor: null,
      },
    });
  });

  it('enrolls the learner and returns the current stage', async () => {
    const repository = {
      enrollTopic: vi.fn().mockResolvedValue('topic-id'),
      findTopicBySlug: vi.fn().mockResolvedValue({
        id: 'topic-id',
        slug: 'greetings',
        name: 'Chào hỏi cơ bản',
        description: null,
        levels: ['N5'],
        practiceStageCount: 1,
        wordCount: 0,
        masteredWords: 0,
        isEnrolled: true,
      }),
      findPracticeStagesWithProgress: vi.fn().mockResolvedValue([
        {
          id: 'stage-1',
          title: 'Chào hỏi đầu tiên',
          description: null,
          level: 'N5',
          stageNumber: 1,
          wordCount: 0,
          masteredWords: 0,
          progressStatus: 'in_progress',
        },
      ]),
      findFirstIncompletePracticeStage: vi.fn().mockResolvedValue([
        {
          id: 'stage-1',
          title: 'Chào hỏi đầu tiên',
          stageNumber: 1,
        },
      ]),
    };
    const service = new VocabularyService(repository as never);

    await expect(
      service.enrollInTopic('greetings', 'learner-id'),
    ).resolves.toEqual({
      slug: 'greetings',
      isEnrolled: true,
      currentStage: {
        id: 'stage-1',
        title: 'Chào hỏi đầu tiên',
        stageNumber: 1,
      },
    });
    expect(repository.enrollTopic).toHaveBeenCalledWith(
      'greetings',
      'learner-id',
    );
  });

  it('returns NOT_FOUND for an unknown topic slug', async () => {
    const repository = {
      findTopicBySlug: vi.fn().mockResolvedValue(null),
      findPracticeStagesWithProgress: vi.fn(),
      findFirstIncompletePracticeStage: vi.fn(),
    };
    const service = new VocabularyService(repository as never);

    await expect(
      service.getTopicBySlug('unknown', 'learner-id'),
    ).rejects.toMatchObject({
      constructor: NotFoundException,
      response: expect.objectContaining({ errorCode: 'NOT_FOUND' }),
    });
    expect(repository.findPracticeStagesWithProgress).not.toHaveBeenCalled();
  });
});
