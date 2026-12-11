import { Injectable } from '@nestjs/common';
import { and, asc, eq, gt, ilike, inArray, or, sql } from 'drizzle-orm';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Database } from '../../infrastructure/database/database.types.js';
import { grammarTopics } from '../../infrastructure/database/schema/grammar-topics.schema.js';
import { grammarStages } from '../../infrastructure/database/schema/grammar-stages.schema.js';
import { grammarPoints } from '../../infrastructure/database/schema/grammar-points.schema.js';
import { grammarQuestions } from '../../infrastructure/database/schema/grammar-questions.schema.js';
import { grammarChoiceOptions } from '../../infrastructure/database/schema/grammar-choice-options.schema.js';
import { grammarReorderItems } from '../../infrastructure/database/schema/grammar-reorder-items.schema.js';
import { grammarRewriteAnswers } from '../../infrastructure/database/schema/grammar-rewrite-answers.schema.js';
import { grammarPointSections } from '../../infrastructure/database/schema/grammar-point-sections.schema.js';

const questionTypeKeys = [
  'CHOOSE_PATTERN',
  'REORDER_SENTENCE',
  'DIALOGUE_GAP',
  'REWRITE_SENTENCE',
] as const;
type QuestionTypeKey = (typeof questionTypeKeys)[number];

function emptyQuestionTypeCounts(): Record<QuestionTypeKey, number> {
  return {
    CHOOSE_PATTERN: 0,
    REORDER_SENTENCE: 0,
    DIALOGUE_GAP: 0,
    REWRITE_SENTENCE: 0,
  };
}

@Injectable()
export class GrammarRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  // Danh sách chủ đề và dữ liệu tổng quan theo chặng.
  listTopics(
    cursor: { orderIndex: number; id: string } | null,
    limit: number,
    filters: { category: string | null; search: string; level: string | null },
  ) {
    const searchPattern = filters.search ? `%${filters.search}%` : undefined;
    return this.db
      .select({
        id: grammarTopics.id,
        slug: grammarTopics.slug,
        title: grammarTopics.title,
        description: grammarTopics.description,
        category: grammarTopics.category,
        jlptLevel: grammarTopics.jlptLevel,
        orderIndex: grammarTopics.orderIndex,
      })
      .from(grammarTopics)
      .where(
        and(
          eq(grammarTopics.status, 'published'),
          filters.category
            ? eq(grammarTopics.category, filters.category)
            : undefined,
          filters.level
            ? eq(grammarTopics.jlptLevel, filters.level)
            : undefined,
          searchPattern
            ? or(
                ilike(grammarTopics.title, searchPattern),
                ilike(grammarTopics.description, searchPattern),
                ilike(grammarTopics.category, searchPattern),
              )
            : undefined,
          cursor
            ? or(
                gt(grammarTopics.orderIndex, cursor.orderIndex),
                and(
                  eq(grammarTopics.orderIndex, cursor.orderIndex),
                  gt(grammarTopics.id, cursor.id),
                ),
              )
            : undefined,
        ),
      )
      .orderBy(asc(grammarTopics.orderIndex), asc(grammarTopics.id))
      .limit(limit);
  }

  listTopicCategories() {
    return this.db
      .selectDistinct({ category: grammarTopics.category })
      .from(grammarTopics)
      .where(eq(grammarTopics.status, 'published'))
      .orderBy(asc(grammarTopics.category));
  }

  findTopic(slug: string) {
    return this.db
      .select({
        id: grammarTopics.id,
        slug: grammarTopics.slug,
        title: grammarTopics.title,
        description: grammarTopics.description,
        category: grammarTopics.category,
        jlptLevel: grammarTopics.jlptLevel,
      })
      .from(grammarTopics)
      .where(
        and(
          eq(grammarTopics.slug, slug),
          eq(grammarTopics.status, 'published'),
        ),
      )
      .limit(1);
  }

  async listTopicStages(topicId: string) {
    const [stages, groupedCounts] = await Promise.all([
      this.db
        .select({
          id: grammarStages.id,
          stageNumber: grammarStages.stageNumber,
          title: grammarStages.title,
          description: grammarStages.description,
        })
        .from(grammarStages)
        .where(eq(grammarStages.topicId, topicId))
        .orderBy(asc(grammarStages.stageNumber), asc(grammarStages.id)),
      this.db
        .select({
          stageId: grammarQuestions.stageId,
          typeKey: grammarQuestions.typeKey,
          questionCount: sql<number>`count(*)::int`,
        })
        .from(grammarQuestions)
        .innerJoin(
          grammarStages,
          eq(grammarStages.id, grammarQuestions.stageId),
        )
        .where(
          and(
            eq(grammarStages.topicId, topicId),
            eq(grammarQuestions.status, 'published'),
          ),
        )
        .groupBy(grammarQuestions.stageId, grammarQuestions.typeKey),
    ]);

    const countsByStage = new Map<string, Record<QuestionTypeKey, number>>();
    for (const row of groupedCounts) {
      const counts =
        countsByStage.get(row.stageId) ?? emptyQuestionTypeCounts();
      counts[row.typeKey as QuestionTypeKey] = row.questionCount;
      countsByStage.set(row.stageId, counts);
    }

    const points = stages.length
      ? await this.db
          .select({
            id: grammarPoints.id,
            stageId: grammarPoints.stageId,
            title: grammarPoints.title,
            pattern: grammarPoints.pattern,
            explanation: grammarPoints.explanation,
            orderIndex: grammarPoints.orderIndex,
          })
          .from(grammarPoints)
          .where(
            inArray(
              grammarPoints.stageId,
              stages.map((stage) => stage.id),
            ),
          )
          .orderBy(asc(grammarPoints.orderIndex), asc(grammarPoints.id))
      : [];
    const pointsByStage = new Map<string, typeof points>();
    for (const point of points) {
      const current = pointsByStage.get(point.stageId) ?? [];
      current.push(point);
      pointsByStage.set(point.stageId, current);
    }

    return stages.map((stage) => {
      const questionTypeCounts =
        countsByStage.get(stage.id) ?? emptyQuestionTypeCounts();
      const questionCount = questionTypeKeys.reduce(
        (total, typeKey) => total + questionTypeCounts[typeKey],
        0,
      );
      return {
        ...stage,
        questionCount,
        questionTypeCounts,
        points: pointsByStage.get(stage.id) ?? [],
      };
    });
  }

  findStage(slug: string, stageId: string) {
    return this.db
      .select({
        id: grammarStages.id,
        stageNumber: grammarStages.stageNumber,
        title: grammarStages.title,
        topicId: grammarStages.topicId,
      })
      .from(grammarStages)
      .innerJoin(grammarTopics, eq(grammarTopics.id, grammarStages.topicId))
      .where(
        and(
          eq(grammarTopics.slug, slug),
          eq(grammarTopics.status, 'published'),
          eq(grammarStages.id, stageId),
        ),
      )
      .limit(1);
  }

  // Nội dung một mẫu ngữ pháp và các phần lý thuyết.
  findPoint(slug: string, stageId: string, pointId: string) {
    return this.db
      .select({
        topicSlug: grammarTopics.slug,
        topicTitle: grammarTopics.title,
        jlptLevel: grammarTopics.jlptLevel,
        stageId: grammarStages.id,
        stageNumber: grammarStages.stageNumber,
        stageTitle: grammarStages.title,
        pointId: grammarPoints.id,
        pointTitle: grammarPoints.title,
        pattern: grammarPoints.pattern,
        explanation: grammarPoints.explanation,
        orderIndex: grammarPoints.orderIndex,
      })
      .from(grammarPoints)
      .innerJoin(grammarStages, eq(grammarStages.id, grammarPoints.stageId))
      .innerJoin(grammarTopics, eq(grammarTopics.id, grammarStages.topicId))
      .where(
        and(
          eq(grammarTopics.slug, slug),
          eq(grammarTopics.status, 'published'),
          eq(grammarStages.id, stageId),
          eq(grammarPoints.id, pointId),
        ),
      )
      .limit(1);
  }

  // Danh sách section theo thứ tự hiển thị.
  findPointSections(pointId: string) {
    return this.db
      .select({
        id: grammarPointSections.id,
        title: grammarPointSections.title,
        sectionOrder: grammarPointSections.sectionOrder,
        theoryContent: grammarPointSections.theoryContent,
      })
      .from(grammarPointSections)
      .where(eq(grammarPointSections.grammarPointId, pointId))
      .orderBy(
        asc(grammarPointSections.sectionOrder),
        asc(grammarPointSections.id),
      );
  }

  // Câu hỏi và đáp án subtype theo thứ tự luyện tập.
  async findStageQuestions(stageId: string) {
    const questions = await this.db
      .select({
        id: grammarQuestions.id,
        grammarPointId: grammarQuestions.grammarPointId,
        typeKey: grammarQuestions.typeKey,
        prompt: grammarQuestions.prompt,
        context: grammarQuestions.context,
        explanation: grammarQuestions.explanation,
        questionOrder: grammarQuestions.questionOrder,
        pointTitle: grammarPoints.title,
        pattern: grammarPoints.pattern,
        grammarExplanation: grammarPoints.explanation,
      })
      .from(grammarQuestions)
      .leftJoin(
        grammarPoints,
        eq(grammarPoints.id, grammarQuestions.grammarPointId),
      )
      .where(
        and(
          eq(grammarQuestions.stageId, stageId),
          eq(grammarQuestions.status, 'published'),
        ),
      )
      .orderBy(asc(grammarQuestions.questionOrder), asc(grammarQuestions.id));
    if (!questions.length) return [];
    const ids = questions.map((question) => question.id);
    const [options, reorderItems, rewriteAnswers] = await Promise.all([
      this.db
        .select({
          id: grammarChoiceOptions.id,
          questionId: grammarChoiceOptions.questionId,
          text: grammarChoiceOptions.optionText,
          isCorrect: grammarChoiceOptions.isCorrect,
          order: grammarChoiceOptions.optionOrder,
        })
        .from(grammarChoiceOptions)
        .where(inArray(grammarChoiceOptions.questionId, ids))
        .orderBy(asc(grammarChoiceOptions.optionOrder)),
      this.db
        .select({
          id: grammarReorderItems.id,
          questionId: grammarReorderItems.questionId,
          text: grammarReorderItems.itemText,
          position: grammarReorderItems.correctPosition,
        })
        .from(grammarReorderItems)
        .where(inArray(grammarReorderItems.questionId, ids))
        .orderBy(asc(grammarReorderItems.correctPosition)),
      this.db
        .select({
          id: grammarRewriteAnswers.id,
          questionId: grammarRewriteAnswers.questionId,
          text: grammarRewriteAnswers.expectedText,
          matchMode: grammarRewriteAnswers.matchMode,
        })
        .from(grammarRewriteAnswers)
        .where(inArray(grammarRewriteAnswers.questionId, ids)),
    ]);
    return questions.map((question) => ({
      ...question,
      options: options.filter((item) => item.questionId === question.id),
      reorderItems: reorderItems.filter(
        (item) => item.questionId === question.id,
      ),
      acceptedAnswers: rewriteAnswers.filter(
        (item) => item.questionId === question.id,
      ),
    }));
  }
}
