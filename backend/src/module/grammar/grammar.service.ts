import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-code.js';
import { GrammarRepository } from './grammar.repository.js';

const GRAMMAR_TOPIC_PAGE_SIZE = 30;
const GRAMMAR_LEVELS = ['N1', 'N2', 'N3', 'N4', 'N5'] as const;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type GrammarTopicCursor = { orderIndex: number; id: string };

function encodeTopicCursor(cursor: GrammarTopicCursor, scope: string) {
  return Buffer.from(
    JSON.stringify({ version: 1, kind: 'grammar-topics', ...cursor, scope }),
  ).toString('base64url');
}

function decodeTopicCursor(
  value: string | undefined,
  scope: string,
): GrammarTopicCursor | null {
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
      !('orderIndex' in parsed) ||
      !('id' in parsed) ||
      !('scope' in parsed) ||
      parsed.version !== 1 ||
      parsed.kind !== 'grammar-topics' ||
      parsed.scope !== scope ||
      !Number.isSafeInteger(parsed.orderIndex) ||
      !UUID_PATTERN.test(String(parsed.id)) ||
      Object.keys(parsed).length !== 5
    )
      throw new Error();
    return {
      orderIndex: parsed.orderIndex as number,
      id: parsed.id as string,
    };
  } catch {
    throw new BadRequestException('Invalid grammar pagination cursor', {
      errorCode: ErrorCode.BAD_REQUEST,
    });
  }
}

@Injectable()
export class GrammarService {
  constructor(private readonly repository: GrammarRepository) {}

  // Danh sách chủ đề và tổng quan chặng.
  async listTopics(
    cursorValue?: string,
    categoryValue?: string,
    searchValue?: string,
    levelValue?: string,
  ) {
    const category = categoryValue?.trim() ?? '';
    if (category.length > 80) {
      throw new BadRequestException('Category is too long', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const search = searchValue?.trim() ?? '';
    if (search.length > 100) {
      throw new BadRequestException('Search text is too long', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const level = levelValue?.trim() ?? '';
    if (
      level &&
      !GRAMMAR_LEVELS.includes(level as (typeof GRAMMAR_LEVELS)[number])
    ) {
      throw new BadRequestException('Invalid grammar level', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const scope = JSON.stringify({ category, search, level });
    const cursor = decodeTopicCursor(cursorValue, scope);
    const [rows, categories] = await Promise.all([
      this.repository.listTopics(cursor, GRAMMAR_TOPIC_PAGE_SIZE + 1, {
        category: category || null,
        search,
        level: level || null,
      }),
      this.repository.listTopicCategories(),
    ]);
    const hasMore = rows.length > GRAMMAR_TOPIC_PAGE_SIZE;
    const items = rows.slice(0, GRAMMAR_TOPIC_PAGE_SIZE);
    const lastTopic = items.at(-1);
    return {
      items,
      categories: categories.map((item) => item.category),
      limit: GRAMMAR_TOPIC_PAGE_SIZE,
      hasMore,
      nextCursor:
        hasMore && lastTopic
          ? encodeTopicCursor(
              { orderIndex: lastTopic.orderIndex, id: lastTopic.id },
              scope,
            )
          : null,
    };
  }

  async getTopic(slug: string) {
    const [topic] = await this.repository.findTopic(slug);
    if (!topic) throw new NotFoundException('Grammar topic not found');
    return {
      ...topic,
      stages: await this.repository.listTopicStages(topic.id),
    };
  }

  // Nội dung bài lý thuyết.
  async getPointLesson(slug: string, stageId: string, pointId: string) {
    const [lesson] = await this.repository.findPoint(slug, stageId, pointId);
    if (!lesson) throw new NotFoundException('Grammar lesson not found');
    const sections = await this.repository.findPointSections(pointId);
    return {
      topicSlug: lesson.topicSlug,
      topicTitle: lesson.topicTitle,
      jlptLevel: lesson.jlptLevel,
      stageId: lesson.stageId,
      stageNumber: lesson.stageNumber,
      stageTitle: lesson.stageTitle,
      point: {
        id: lesson.pointId,
        title: lesson.pointTitle,
        pattern: lesson.pattern,
        explanation: lesson.explanation,
        orderIndex: lesson.orderIndex,
      },
      sections,
    };
  }

  // Câu hỏi luyện tập theo chặng.
  async getStageQuestions(slug: string, stageId: string) {
    const [stage] = await this.repository.findStage(slug, stageId);
    if (!stage) throw new NotFoundException('Grammar stage not found');
    const items = await this.repository.findStageQuestions(stageId);
    return {
      topicSlug: slug,
      stageId,
      stageNumber: stage.stageNumber,
      title: stage.title,
      questionCount: items.length,
      items,
    };
  }
}
