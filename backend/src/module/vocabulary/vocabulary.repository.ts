import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  countDistinct,
  eq,
  gt,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import type { Database } from '../../infrastructure/database/database.types.js';
import { lessonWords } from '../../infrastructure/database/schema/lesson-words.schema.js';
import { userLessonProgress } from '../../infrastructure/database/schema/user-lesson-progress.schema.js';
import { userTopicEnrollments } from '../../infrastructure/database/schema/user-topic-enrollments.schema.js';
import { userWordProgress } from '../../infrastructure/database/schema/user-word-progress.schema.js';
import { vocabularyLessons } from '../../infrastructure/database/schema/vocabulary-lessons.schema.js';
import { vocabularyTopics } from '../../infrastructure/database/schema/vocabulary-topics.schema.js';
import { vocabularyWords } from '../../infrastructure/database/schema/vocabulary-words.schema.js';
import { quizzes } from '../../infrastructure/database/schema/quizzes.schema.js';

@Injectable()
export class VocabularyRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  findPublishedVocabularyQuizzes() {
    return this.db
      .select({
        id: quizzes.id,
        title: quizzes.title,
        description: quizzes.description,
        category: quizzes.category,
        levels: sql<string[]>`coalesce(
          array_agg(distinct ${vocabularyWords.level} order by ${vocabularyWords.level})
            filter (where ${vocabularyWords.id} is not null),
          ARRAY[]::text[]
        )`,
        wordCount: sql<number>`count(${vocabularyWords.id})::int`,
        createdAt: quizzes.createdAt,
      })
      .from(quizzes)
      .leftJoin(vocabularyWords, eq(vocabularyWords.quizId, quizzes.id))
      .where(
        and(
          eq(quizzes.quizType, 'vocabulary'),
          eq(quizzes.status, 'published'),
        ),
      )
      .groupBy(quizzes.id)
      .orderBy(asc(quizzes.createdAt), asc(quizzes.id));
  }

  findPublishedVocabularyQuiz(id: string) {
    return this.db
      .select({ id: quizzes.id })
      .from(quizzes)
      .where(
        and(
          eq(quizzes.id, id),
          eq(quizzes.quizType, 'vocabulary'),
          eq(quizzes.status, 'published'),
        ),
      )
      .limit(1);
  }

  findQuizVocabularyWords(quizId: string) {
    return this.db
      .select({
        id: vocabularyWords.id,
        word: vocabularyWords.word,
        reading: vocabularyWords.reading,
        meaning: vocabularyWords.meaning,
        example: vocabularyWords.example,
      })
      .from(vocabularyWords)
      .where(eq(vocabularyWords.quizId, quizId))
      .orderBy(asc(vocabularyWords.createdAt), asc(vocabularyWords.id));
  }

  findTopicsWithProgress(
    userId: string,
    cursor: { orderIndex: number; id: string } | null,
    limit: number,
  ) {
    const query = this.db
      .select({
        id: vocabularyTopics.id,
        slug: vocabularyTopics.slug,
        name: vocabularyTopics.name,
        description: vocabularyTopics.description,
        levels: sql<
          string[]
        >`coalesce(array_agg(distinct ${vocabularyLessons.level} order by ${vocabularyLessons.level}) filter (where ${vocabularyLessons.id} is not null), ARRAY[]::text[])`,
        practiceStageCount: countDistinct(vocabularyLessons.id),
        wordCount: countDistinct(lessonWords.wordId),
        masteredWords: countDistinct(
          sql`case when ${userWordProgress.masteryLevel} >= 4 then ${lessonWords.wordId} end`,
        ),
        isEnrolled: sql<boolean>`${userTopicEnrollments.userId} IS NOT NULL`,
        orderIndex: vocabularyTopics.orderIndex,
      })
      .from(vocabularyTopics)
      .leftJoin(
        vocabularyLessons,
        eq(vocabularyLessons.topicId, vocabularyTopics.id),
      )
      .leftJoin(lessonWords, eq(lessonWords.lessonId, vocabularyLessons.id))
      .leftJoin(
        userWordProgress,
        and(
          eq(userWordProgress.wordId, lessonWords.wordId),
          eq(userWordProgress.userId, userId),
        ),
      )
      .leftJoin(
        userTopicEnrollments,
        and(
          eq(userTopicEnrollments.topicId, vocabularyTopics.id),
          eq(userTopicEnrollments.userId, userId),
        ),
      )
      .where(
        cursor
          ? or(
              gt(vocabularyTopics.orderIndex, cursor.orderIndex),
              and(
                eq(vocabularyTopics.orderIndex, cursor.orderIndex),
                gt(vocabularyTopics.id, cursor.id),
              ),
            )
          : undefined,
      )
      .groupBy(
        vocabularyTopics.id,
        vocabularyTopics.slug,
        vocabularyTopics.name,
        vocabularyTopics.description,
        vocabularyTopics.orderIndex,
        userTopicEnrollments.userId,
      )
      .orderBy(asc(vocabularyTopics.orderIndex), asc(vocabularyTopics.id));

    return query.limit(limit);
  }

  findCurrentStageRecords(userId: string, topicIds: string[]) {
    return this.db
      .selectDistinctOn([vocabularyLessons.topicId], {
        topicId: vocabularyLessons.topicId,
        id: vocabularyLessons.id,
        title: vocabularyLessons.title,
        stageNumber: vocabularyLessons.stageNumber,
      })
      .from(vocabularyLessons)
      .innerJoin(
        userTopicEnrollments,
        and(
          eq(userTopicEnrollments.topicId, vocabularyLessons.topicId),
          eq(userTopicEnrollments.userId, userId),
        ),
      )
      .leftJoin(
        userLessonProgress,
        and(
          eq(userLessonProgress.lessonId, vocabularyLessons.id),
          eq(userLessonProgress.userId, userId),
        ),
      )
      .where(
        and(
          inArray(vocabularyLessons.topicId, topicIds),
          or(
            isNull(userLessonProgress.status),
            ne(userLessonProgress.status, 'completed'),
          ),
        ),
      )
      .orderBy(
        asc(vocabularyLessons.topicId),
        asc(vocabularyLessons.stageNumber),
        asc(vocabularyLessons.id),
      );
  }

  async enrollTopic(slug: string, userId: string): Promise<string | null> {
    return this.db.transaction(async (tx) => {
      const [topic] = await tx
        .select({ id: vocabularyTopics.id })
        .from(vocabularyTopics)
        .where(eq(vocabularyTopics.slug, slug))
        .limit(1);
      if (!topic) return null;

      const [enrollment] = await tx
        .insert(userTopicEnrollments)
        .values({ userId, topicId: topic.id })
        .onConflictDoNothing()
        .returning({ topicId: userTopicEnrollments.topicId });

      if (enrollment) {
        const [firstStage] = await tx
          .select({ id: vocabularyLessons.id })
          .from(vocabularyLessons)
          .where(eq(vocabularyLessons.topicId, topic.id))
          .orderBy(
            asc(vocabularyLessons.stageNumber),
            asc(vocabularyLessons.id),
          )
          .limit(1);

        if (firstStage) {
          await tx
            .insert(userLessonProgress)
            .values({ userId, lessonId: firstStage.id, status: 'in_progress' })
            .onConflictDoNothing();
        }
      }

      return topic.id;
    });
  }

  async findTopicBySlug(slug: string, userId: string) {
    const [topic] = await this.db
      .select({
        id: vocabularyTopics.id,
        slug: vocabularyTopics.slug,
        name: vocabularyTopics.name,
        description: vocabularyTopics.description,
        isEnrolled: sql<boolean>`${userTopicEnrollments.userId} IS NOT NULL`,
        levels: sql<
          string[]
        >`coalesce(array_agg(distinct ${vocabularyLessons.level} order by ${vocabularyLessons.level}) filter (where ${vocabularyLessons.id} is not null), ARRAY[]::text[])`,
        practiceStageCount: countDistinct(vocabularyLessons.id),
        wordCount: countDistinct(lessonWords.wordId),
        masteredWords: countDistinct(
          sql`case when ${userWordProgress.masteryLevel} >= 4 then ${lessonWords.wordId} end`,
        ),
      })
      .from(vocabularyTopics)
      .where(eq(vocabularyTopics.slug, slug))
      .leftJoin(
        vocabularyLessons,
        eq(vocabularyLessons.topicId, vocabularyTopics.id),
      )
      .leftJoin(lessonWords, eq(lessonWords.lessonId, vocabularyLessons.id))
      .leftJoin(
        userWordProgress,
        and(
          eq(userWordProgress.wordId, lessonWords.wordId),
          eq(userWordProgress.userId, userId),
        ),
      )
      .leftJoin(
        userTopicEnrollments,
        and(
          eq(userTopicEnrollments.topicId, vocabularyTopics.id),
          eq(userTopicEnrollments.userId, userId),
        ),
      )
      .groupBy(
        vocabularyTopics.id,
        vocabularyTopics.slug,
        vocabularyTopics.name,
        vocabularyTopics.description,
        vocabularyTopics.orderIndex,
        userTopicEnrollments.userId,
      )
      .limit(1);
    return topic ?? null;
  }

  findFirstIncompletePracticeStage(topicId: string, userId: string) {
    return this.db
      .select({
        id: vocabularyLessons.id,
        title: vocabularyLessons.title,
        stageNumber: vocabularyLessons.stageNumber,
      })
      .from(vocabularyLessons)
      .leftJoin(
        userLessonProgress,
        and(
          eq(userLessonProgress.lessonId, vocabularyLessons.id),
          eq(userLessonProgress.userId, userId),
        ),
      )
      .where(
        and(
          eq(vocabularyLessons.topicId, topicId),
          or(
            isNull(userLessonProgress.status),
            ne(userLessonProgress.status, 'completed'),
          ),
        ),
      )
      .orderBy(asc(vocabularyLessons.stageNumber), asc(vocabularyLessons.id))
      .limit(1);
  }

  findPracticeStagesWithProgress(
    topicId: string,
    userId: string,
    cursor: { stageNumber: number; id: string } | null,
    limit: number,
  ) {
    const query = this.db
      .select({
        id: vocabularyLessons.id,
        title: vocabularyLessons.title,
        description: vocabularyLessons.description,
        level: vocabularyLessons.level,
        stageNumber: vocabularyLessons.stageNumber,
        wordCount: countDistinct(lessonWords.wordId),
        masteredWords: countDistinct(
          sql`case when ${userWordProgress.masteryLevel} >= 4 then ${lessonWords.wordId} end`,
        ),
        progressStatus: userLessonProgress.status,
      })
      .from(vocabularyLessons)
      .leftJoin(lessonWords, eq(lessonWords.lessonId, vocabularyLessons.id))
      .leftJoin(
        userWordProgress,
        and(
          eq(userWordProgress.wordId, lessonWords.wordId),
          eq(userWordProgress.userId, userId),
        ),
      )
      .leftJoin(
        userLessonProgress,
        and(
          eq(userLessonProgress.lessonId, vocabularyLessons.id),
          eq(userLessonProgress.userId, userId),
        ),
      )
      .where(
        and(
          eq(vocabularyLessons.topicId, topicId),
          cursor
            ? or(
                gt(vocabularyLessons.stageNumber, cursor.stageNumber),
                and(
                  eq(vocabularyLessons.stageNumber, cursor.stageNumber),
                  gt(vocabularyLessons.id, cursor.id),
                ),
              )
            : undefined,
        ),
      )
      .groupBy(
        vocabularyLessons.id,
        vocabularyLessons.title,
        vocabularyLessons.description,
        vocabularyLessons.level,
        vocabularyLessons.stageNumber,
        userLessonProgress.status,
      )
      .orderBy(asc(vocabularyLessons.stageNumber), asc(vocabularyLessons.id));

    return query.limit(limit);
  }
}
