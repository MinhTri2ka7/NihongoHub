import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-code.js';
import type {
  VocabularyLevel,
  VocabularyPracticeStatus,
  VocabularyTopicDetailDto,
} from './dto/vocabulary-topic.dto.js';
import { VOCABULARY_LEVELS } from './dto/vocabulary-topic.dto.js';
import type { CreateVocabularyQuizDto } from './dto/create-vocabulary-quiz.dto.js';
import type { ImportedVocabularyWord } from './interfaces/vocabulary-import.interface.js';
import { VocabularyRepository } from './vocabulary.repository.js';

const VOCABULARY_PAGE_SIZE = 30;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type TopicCursor = { orderIndex: number; id: string };
type StageCursor = { stageNumber: number; id: string };
type QuizCursor = { createdAt: string; id: string };

function isValidCursorTimestamp(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(value) ||
    value.startsWith('0000')
  ) {
    return false;
  }
  const parsed = new Date(value);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 19) === value.slice(0, 19)
  );
}

function encodeCursor(
  kind: 'topics' | 'stages' | 'quizzes',
  position: number | string,
  id: string,
  scope?: string,
) {
  return Buffer.from(
    JSON.stringify({
      version: 1,
      kind,
      position,
      id,
      ...(scope !== undefined ? { scope } : {}),
    }),
  ).toString('base64url');
}

function decodeCursor<T extends TopicCursor | StageCursor | QuizCursor>(
  value: string | undefined,
  kind: 'topics' | 'stages' | 'quizzes',
  positionKey: 'orderIndex' | 'stageNumber' | 'createdAt',
  scope?: string,
): T | null {
  if (value === undefined) return null;
  try {
    if (value.length > 512 || !/^[A-Za-z0-9_-]+$/.test(value))
      throw new Error();
    const parsed: unknown = JSON.parse(
      Buffer.from(value, 'base64url').toString(),
    );
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('version' in parsed) ||
      !('kind' in parsed) ||
      !('position' in parsed) ||
      !('id' in parsed) ||
      parsed.version !== 1 ||
      parsed.kind !== kind ||
      (scope !== undefined &&
        (!('scope' in parsed) || parsed.scope !== scope)) ||
      (kind === 'quizzes'
        ? !isValidCursorTimestamp(parsed.position)
        : !Number.isSafeInteger(parsed.position)) ||
      !UUID_PATTERN.test(String(parsed.id)) ||
      Object.keys(parsed).length !== (scope === undefined ? 4 : 5)
    ) {
      throw new Error();
    }
    return { [positionKey]: parsed.position, id: parsed.id } as T;
  } catch {
    throw new BadRequestException('Invalid vocabulary pagination cursor', {
      errorCode: ErrorCode.BAD_REQUEST,
    });
  }
}

function toVocabularyLevel(value: string): VocabularyLevel {
  if (VOCABULARY_LEVELS.includes(value as VocabularyLevel)) {
    return value as VocabularyLevel;
  }
  throw new Error('Invalid vocabulary level returned by database');
}

@Injectable()
export class VocabularyService {
  constructor(private readonly repository: VocabularyRepository) {}

  createQuiz(userId: string, input: CreateVocabularyQuizDto) {
    return this.repository.createOwnedQuiz(userId, {
      title: input.title.trim(),
      description: input.description?.trim(),
      category: input.category?.trim(),
    });
  }

  async importWords(
    quizId: string,
    userId: string,
    words: ImportedVocabularyWord[],
  ) {
    const result = await this.repository.importQuizWords(quizId, userId, words);
    if (result.kind === 'not_found')
      throw new NotFoundException('Vocabulary quiz not found', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    if (result.kind === 'limit')
      throw new BadRequestException('Maximum 5000 words per quiz', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    return { quizId, importedCount: result.importedCount };
  }

  async listAccessibleVocabularyQuizzes(
    userId: string,
    cursorValue?: string,
    searchValue?: string,
    levelValue?: string,
  ) {
    const search = searchValue?.trim() ?? '';
    if (search.length > 100) {
      throw new BadRequestException('Search text is too long', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const level = levelValue?.trim() ?? '';
    if (level && !VOCABULARY_LEVELS.includes(level as VocabularyLevel)) {
      throw new BadRequestException('Invalid vocabulary level', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const scope = JSON.stringify({ search, level });
    const cursor = decodeCursor<QuizCursor>(
      cursorValue,
      'quizzes',
      'createdAt',
      scope,
    );
    const rows = await this.repository.findAccessibleVocabularyQuizzes(
      userId,
      cursor,
      VOCABULARY_PAGE_SIZE + 1,
      { search, level: level || null },
    );
    const hasMore = rows.length > VOCABULARY_PAGE_SIZE;
    const pageRows = rows.slice(0, VOCABULARY_PAGE_SIZE);
    const lastQuiz = pageRows.at(-1);
    return {
      items: pageRows.map(({ createdAt: _createdAt, ...quiz }) => quiz),
      limit: VOCABULARY_PAGE_SIZE,
      hasMore,
      nextCursor:
        hasMore && lastQuiz
          ? encodeCursor('quizzes', lastQuiz.createdAt, lastQuiz.id, scope)
          : null,
    };
  }

  async getAccessibleVocabularyQuizWords(quizId: string, userId: string) {
    if (!UUID_PATTERN.test(quizId)) {
      throw new BadRequestException('Invalid quiz ID', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const [quiz] = await this.repository.findAccessibleVocabularyQuiz(
      quizId,
      userId,
    );
    if (!quiz) {
      throw new NotFoundException('Vocabulary quiz not found', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    }
    return {
      quizId,
      items: await this.repository.findQuizVocabularyWords(quizId, userId),
    };
  }

  async getStageWords(slug: string, stageId: string) {
    const [stage] = await this.repository.findStageByTopicSlug(slug, stageId);
    if (!stage)
      throw new NotFoundException('Vocabulary stage not found', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    const items = await this.repository.findStageWords(stageId);
    return { stageId, title: stage.title, wordCount: items.length, items };
  }

  async listTopics(
    userId: string,
    cursorValue?: string,
    searchValue?: string,
    filterValue = 'all',
  ) {
    const search = searchValue?.trim() ?? '';
    if (search.length > 100) {
      throw new BadRequestException('Search text is too long', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const filter = filterValue.trim();
    const isStudying = filter === 'studying';
    const level =
      filter === 'all' || isStudying ? null : (filter as VocabularyLevel);
    if (
      filter !== 'all' &&
      !isStudying &&
      !VOCABULARY_LEVELS.includes(filter as VocabularyLevel)
    ) {
      throw new BadRequestException('Invalid vocabulary filter', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const scope = JSON.stringify({ search, filter });
    const cursor = decodeCursor<TopicCursor>(
      cursorValue,
      'topics',
      'orderIndex',
      scope,
    );
    const rows = await this.repository.findTopicsWithProgress(
      userId,
      cursor,
      VOCABULARY_PAGE_SIZE + 1,
      { search, level, isStudying },
    );
    const hasMore = rows.length > VOCABULARY_PAGE_SIZE;
    const pageRows = rows.slice(0, VOCABULARY_PAGE_SIZE);
    const stageRecords = await this.repository.findCurrentStageRecords(
      userId,
      pageRows.filter((topic) => topic.isEnrolled).map((topic) => topic.id),
    );
    const currentStageByTopic = new Map(
      stageRecords.map((stage) => [stage.topicId, stage]),
    );
    const lastTopic = pageRows.at(-1);
    return {
      items: pageRows.map(({ orderIndex: _orderIndex, ...topic }) => {
        const currentStage = currentStageByTopic.get(topic.id);
        return {
          ...topic,
          masteredWords: Math.min(topic.masteredWords, topic.wordCount),
          currentStage: currentStage
            ? {
                id: currentStage.id,
                title: currentStage.title,
                stageNumber: currentStage.stageNumber,
              }
            : null,
        };
      }),
      limit: VOCABULARY_PAGE_SIZE,
      hasMore,
      nextCursor:
        hasMore && lastTopic
          ? encodeCursor('topics', lastTopic.orderIndex, lastTopic.id, scope)
          : null,
    };
  }

  async getTopicBySlug(
    slug: string,
    userId: string,
    cursorValue?: string,
  ): Promise<VocabularyTopicDetailDto> {
    const cursor = decodeCursor<StageCursor>(
      cursorValue,
      'stages',
      'stageNumber',
      slug,
    );
    const topic = await this.repository.findTopicBySlug(slug, userId);
    if (!topic) {
      throw new NotFoundException('Vocabulary topic not found', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    }

    const [records, currentStageRecords] = await Promise.all([
      this.repository.findPracticeStagesWithProgress(
        topic.id,
        userId,
        cursor,
        VOCABULARY_PAGE_SIZE + 1,
      ),
      topic.isEnrolled
        ? this.repository.findFirstIncompletePracticeStage(topic.id, userId)
        : Promise.resolve([]),
    ]);
    const hasMore = records.length > VOCABULARY_PAGE_SIZE;
    const pageRecords = records.slice(0, VOCABULARY_PAGE_SIZE);
    const currentStageRecord = currentStageRecords[0];
    const stages = pageRecords.map((record) => {
      const status: VocabularyPracticeStatus = !topic.isEnrolled
        ? 'locked'
        : record.progressStatus === 'completed'
          ? 'completed'
          : record.id === currentStageRecord?.id
            ? 'active'
            : 'locked';
      return {
        id: record.id,
        title: record.title,
        description: record.description,
        level: toVocabularyLevel(record.level),
        stageNumber: record.stageNumber,
        wordCount: record.wordCount,
        masteredWords: Math.min(record.masteredWords, record.wordCount),
        status,
      };
    });
    const levels: VocabularyLevel[] = topic.levels.map(toVocabularyLevel);
    const lastStage = pageRecords.at(-1);

    return {
      ...topic,
      levels,
      masteredWords: Math.min(topic.masteredWords, topic.wordCount),
      currentStage: currentStageRecord
        ? {
            id: currentStageRecord.id,
            title: currentStageRecord.title,
            stageNumber: currentStageRecord.stageNumber,
          }
        : null,
      stages: {
        items: stages,
        limit: VOCABULARY_PAGE_SIZE,
        hasMore,
        nextCursor:
          hasMore && lastStage
            ? encodeCursor('stages', lastStage.stageNumber, lastStage.id, slug)
            : null,
      },
    };
  }

  async enrollInTopic(slug: string, userId: string) {
    const topicId = await this.repository.enrollTopic(slug, userId);
    if (!topicId) {
      throw new NotFoundException('Vocabulary topic not found', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    }

    const topic = await this.getTopicBySlug(slug, userId);
    return {
      slug: topic.slug,
      isEnrolled: true as const,
      currentStage: topic.currentStage,
    };
  }
}
