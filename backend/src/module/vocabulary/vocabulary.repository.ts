import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  countDistinct,
  eq,
  gt,
  inArray,
  exists,
  ilike,
  isNull,
  isNotNull,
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
import { userVocabularyWords } from '../../infrastructure/database/schema/user-vocabulary-words.schema.js';
import { userQuizWords } from '../../infrastructure/database/schema/user-quiz-words.schema.js';
import { quizWords } from '../../infrastructure/database/schema/quiz-words.schema.js';
import type { ImportedVocabularyWord } from './interfaces/vocabulary-import.interface.js';
import { quizzes } from '../../infrastructure/database/schema/quizzes.schema.js';
import { VOCABULARY_LEVELS } from './vocabulary.constants.js';

@Injectable()
export class VocabularyRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  findAccessibleVocabularyQuizzes(
    userId: string,
    cursor: { createdAt: string; id: string } | null,
    limit: number,
    filters: { search: string; level: string | null },
  ) {
    const searchPattern = filters.search ? `%${filters.search}%` : undefined;
    const query = this.db
      .select({
        id: quizzes.id,
        title: quizzes.title,
        description: quizzes.description,
        category: quizzes.category,
        levels: sql<string[]>`coalesce(
          array_agg(distinct coalesce(${vocabularyWords.level}, ${userVocabularyWords.level})
            order by coalesce(${vocabularyWords.level}, ${userVocabularyWords.level}))
            filter (where coalesce(${vocabularyWords.level}, ${userVocabularyWords.level}) is not null),
          ARRAY[]::text[]
        )`,
        wordCount: sql<number>`count(coalesce(${vocabularyWords.id}, ${userVocabularyWords.id}))::int`,
        createdAt: sql<string>`to_char(${quizzes.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
      })
      .from(quizzes)
      .leftJoin(
        quizWords,
        and(eq(quizWords.quizId, quizzes.id), isNull(quizzes.ownerId)),
      )
      .leftJoin(vocabularyWords, eq(quizWords.wordId, vocabularyWords.id))
      .leftJoin(
        userQuizWords,
        and(
          eq(userQuizWords.quizId, quizzes.id),
          eq(userQuizWords.userId, userId),
          eq(quizzes.ownerId, userId),
        ),
      )
      .leftJoin(
        userVocabularyWords,
        and(
          eq(userQuizWords.wordId, userVocabularyWords.id),
          eq(userVocabularyWords.userId, userId),
        ),
      )
      .where(
        and(
          eq(quizzes.quizType, 'vocabulary'),
          or(
            eq(quizzes.ownerId, userId),
            and(
              isNull(quizzes.ownerId),
              eq(quizzes.visibility, 'public'),
              eq(quizzes.status, 'published'),
            ),
          ),
          cursor
            ? or(
                sql`${quizzes.createdAt} > ${cursor.createdAt}::timestamptz`,
                and(
                  sql`${quizzes.createdAt} = ${cursor.createdAt}::timestamptz`,
                  gt(quizzes.id, cursor.id),
                ),
              )
            : undefined,
          searchPattern
            ? or(
                ilike(quizzes.title, searchPattern),
                ilike(quizzes.description, searchPattern),
                ilike(quizzes.category, searchPattern),
              )
            : undefined,
        ),
      )
      .groupBy(quizzes.id)
      .having(
        filters.level
          ? sql`bool_or(coalesce(${vocabularyWords.level}, ${userVocabularyWords.level}) = ${filters.level})`
          : undefined,
      )
      .orderBy(asc(quizzes.createdAt), asc(quizzes.id));

    return query.limit(limit);
  }

  findAccessibleVocabularyQuiz(id: string, userId: string) {
    return this.db
      .select({ id: quizzes.id })
      .from(quizzes)
      .where(
        and(
          eq(quizzes.id, id),
          eq(quizzes.quizType, 'vocabulary'),
          or(
            eq(quizzes.ownerId, userId),
            and(
              isNull(quizzes.ownerId),
              eq(quizzes.visibility, 'public'),
              eq(quizzes.status, 'published'),
            ),
          ),
        ),
      )
      .limit(1);
  }

  findQuizVocabularyWords(quizId: string, userId: string) {
    return this.db
      .select({
        id: sql<string>`coalesce(${vocabularyWords.id}, ${userVocabularyWords.id})`,
        word: sql<string>`coalesce(${vocabularyWords.word}, ${userVocabularyWords.word})`,
        reading: sql<string>`coalesce(${vocabularyWords.reading}, ${userVocabularyWords.reading})`,
        meaning: sql<string>`coalesce(${vocabularyWords.meaning}, ${userVocabularyWords.meaning})`,
        example: sql<
          string | null
        >`coalesce(${vocabularyWords.example}, ${userVocabularyWords.example})`,
      })
      .from(quizzes)
      .leftJoin(
        quizWords,
        and(eq(quizWords.quizId, quizzes.id), isNull(quizzes.ownerId)),
      )
      .leftJoin(vocabularyWords, eq(vocabularyWords.id, quizWords.wordId))
      .leftJoin(
        userQuizWords,
        and(
          eq(userQuizWords.quizId, quizzes.id),
          eq(userQuizWords.userId, userId),
          eq(quizzes.ownerId, userId),
        ),
      )
      .leftJoin(
        userVocabularyWords,
        and(
          eq(userVocabularyWords.id, userQuizWords.wordId),
          eq(userVocabularyWords.userId, userId),
        ),
      )
      .where(
        and(
          eq(quizzes.id, quizId),
          eq(quizzes.quizType, 'vocabulary'),
          or(
            eq(quizzes.ownerId, userId),
            and(
              isNull(quizzes.ownerId),
              eq(quizzes.visibility, 'public'),
              eq(quizzes.status, 'published'),
            ),
          ),
          or(isNotNull(vocabularyWords.id), isNotNull(userVocabularyWords.id)),
        ),
      )
      .orderBy(
        sql`coalesce(${quizWords.position}, ${userQuizWords.position}) asc`,
        sql`coalesce(${vocabularyWords.id}, ${userVocabularyWords.id}) asc`,
      );
  }

  async createOwnedQuiz(
    userId: string,
    input: { title: string; description?: string; category?: string },
  ) {
    const [quiz] = await this.db
      .insert(quizzes)
      .values({
        ...input,
        ownerId: userId,
        quizType: 'vocabulary',
        status: 'draft',
        visibility: 'private',
      })
      .returning({
        id: quizzes.id,
        title: quizzes.title,
        status: quizzes.status,
        visibility: quizzes.visibility,
      });
    return quiz;
  }

  async importQuizWords(
    quizId: string,
    userId: string,
    words: ImportedVocabularyWord[],
  ) {
    return this.db.transaction(async (tx) => {
      // Serialize append operations on this quiz before calculating positions.
      const [quiz] = await tx
        .select({ id: quizzes.id })
        .from(quizzes)
        .where(
          and(
            eq(quizzes.id, quizId),
            eq(quizzes.ownerId, userId),
            eq(quizzes.quizType, 'vocabulary'),
          ),
        )
        .for('update');
      if (!quiz) return { kind: 'not_found' as const };
      const [last] = await tx
        .select({ position: userQuizWords.position })
        .from(userQuizWords)
        .where(eq(userQuizWords.quizId, quizId))
        .orderBy(sql`${userQuizWords.position} desc`)
        .limit(1);
      const start = last?.position ?? 0;
      if (start + words.length > 5000) return { kind: 'limit' as const };
      // Explicit IDs preserve CSV order independently of INSERT RETURNING order.
      await tx
        .insert(userVocabularyWords)
        .values(words.map((word) => ({ ...word, userId })));
      await tx.insert(userQuizWords).values(
        words.map((word, index) => ({
          quizId,
          userId,
          wordId: word.id,
          position: start + index + 1,
        })),
      );
      return { kind: 'imported' as const, importedCount: words.length };
    });
  }

  findStageByTopicSlug(slug: string, stageId: string) {
    return this.db
      .select({ id: vocabularyLessons.id, title: vocabularyLessons.title })
      .from(vocabularyLessons)
      .innerJoin(
        vocabularyTopics,
        eq(vocabularyTopics.id, vocabularyLessons.topicId),
      )
      .where(
        and(
          eq(vocabularyLessons.id, stageId),
          eq(vocabularyTopics.slug, slug),
          eq(vocabularyTopics.status, 'published'),
          eq(vocabularyLessons.status, 'published'),
        ),
      )
      .limit(1);
  }

  findStageWords(stageId: string) {
    return this.db
      .select({
        id: vocabularyWords.id,
        word: vocabularyWords.word,
        reading: vocabularyWords.reading,
        meaning: vocabularyWords.meaning,
        example: vocabularyWords.example,
      })
      .from(lessonWords)
      .innerJoin(vocabularyWords, eq(vocabularyWords.id, lessonWords.wordId))
      .innerJoin(
        vocabularyLessons,
        eq(vocabularyLessons.id, lessonWords.lessonId),
      )
      .innerJoin(
        vocabularyTopics,
        eq(vocabularyTopics.id, vocabularyLessons.topicId),
      )
      .where(
        and(
          eq(lessonWords.lessonId, stageId),
          eq(vocabularyLessons.status, 'published'),
          eq(vocabularyTopics.status, 'published'),
        ),
      )
      .orderBy(asc(lessonWords.wordOrder), asc(vocabularyWords.id));
  }

  findTopicsWithProgress(
    userId: string,
    cursor: { orderIndex: number; id: string } | null,
    limit: number,
    filters: { search: string; level: string | null; isStudying: boolean },
  ) {
    const searchPattern = filters.search ? `%${filters.search}%` : undefined;
    const canResolveSearchLevelInCode =
      searchPattern !== undefined && !/[%_\\]/.test(filters.search);
    const matchingSearchLevels = canResolveSearchLevelInCode
      ? VOCABULARY_LEVELS.filter((level) =>
          level.toLowerCase().includes(filters.search.toLowerCase()),
        )
      : null;
    const matchingLevel = filters.level
      ? exists(
          this.db
            .select({ id: vocabularyLessons.id })
            .from(vocabularyLessons)
            .where(
              and(
                eq(vocabularyLessons.topicId, vocabularyTopics.id),
                eq(vocabularyLessons.status, 'published'),
                eq(vocabularyLessons.level, filters.level),
              ),
            ),
        )
      : undefined;
    const matchingSearchLevel =
      searchPattern && matchingSearchLevels === null
        ? exists(
            this.db
              .select({ id: vocabularyLessons.id })
              .from(vocabularyLessons)
              .where(
                and(
                  eq(vocabularyLessons.topicId, vocabularyTopics.id),
                  eq(vocabularyLessons.status, 'published'),
                  ilike(vocabularyLessons.level, searchPattern),
                ),
              ),
          )
        : searchPattern && matchingSearchLevels?.length
          ? exists(
              this.db
                .select({ id: vocabularyLessons.id })
                .from(vocabularyLessons)
                .where(
                  and(
                    eq(vocabularyLessons.topicId, vocabularyTopics.id),
                    eq(vocabularyLessons.status, 'published'),
                    inArray(vocabularyLessons.level, matchingSearchLevels),
                  ),
                ),
            )
          : undefined;
    const isEnrolled = sql<boolean>`coalesce((
      select true
      from ${userTopicEnrollments}
      where ${userTopicEnrollments.topicId} = ${vocabularyTopics.id}
        and ${userTopicEnrollments.userId} = ${userId}
      limit 1
    ), false)`;
    const hasMasteredWord = (wordId: typeof lessonWords.wordId) =>
      exists(
        this.db
          .select({ wordId: userWordProgress.wordId })
          .from(userWordProgress)
          .where(
            and(
              eq(userWordProgress.userId, userId),
              eq(userWordProgress.wordId, wordId),
              gt(userWordProgress.masteryLevel, 3),
            ),
          ),
      );
    const currentStage = sql<{
      id: string;
      title: string;
      stageNumber: number;
    } | null>`(
      select jsonb_build_object(
        'id', ${vocabularyLessons.id},
        'title', ${vocabularyLessons.title},
        'stageNumber', ${vocabularyLessons.stageNumber}
      )
      from ${vocabularyLessons}
      where ${vocabularyLessons.topicId} = ${vocabularyTopics.id}
        and ${vocabularyLessons.status} = 'published'
        and ${isEnrolled}
        and not exists (
          select 1
          from ${userLessonProgress}
          where ${userLessonProgress.userId} = ${userId}
            and ${userLessonProgress.lessonId} = ${vocabularyLessons.id}
            and ${userLessonProgress.status} = 'completed'
        )
      order by ${vocabularyLessons.stageNumber}, ${vocabularyLessons.id}
      limit 1
    )`;

    return this.db
      .select({
        id: vocabularyTopics.id,
        slug: vocabularyTopics.slug,
        name: vocabularyTopics.name,
        description: vocabularyTopics.description,
        levels: sql<string[]>`coalesce((
          select array_agg(distinct ${vocabularyLessons.level} order by ${vocabularyLessons.level})
          from ${vocabularyLessons}
          where ${vocabularyLessons.topicId} = ${vocabularyTopics.id}
        and ${vocabularyLessons.status} = 'published'
        ), ARRAY[]::text[])`,
        practiceStageCount: sql<number>`(
          select count(*)::int
          from ${vocabularyLessons}
          where ${vocabularyLessons.topicId} = ${vocabularyTopics.id}
        and ${vocabularyLessons.status} = 'published'
        )`,
        wordCount: sql<number>`(
          select count(distinct ${lessonWords.wordId})::int
          from ${lessonWords}
          where ${lessonWords.lessonId} in (
            select ${vocabularyLessons.id}
            from ${vocabularyLessons}
            where ${vocabularyLessons.topicId} = ${vocabularyTopics.id}
        and ${vocabularyLessons.status} = 'published'
          )
        )`,
        masteredWords: sql<number>`(
          select count(distinct ${lessonWords.wordId})::int
          from ${lessonWords}
          where ${lessonWords.lessonId} in (
            select ${vocabularyLessons.id}
            from ${vocabularyLessons}
            where ${vocabularyLessons.topicId} = ${vocabularyTopics.id}
        and ${vocabularyLessons.status} = 'published'
          )
          and ${hasMasteredWord(lessonWords.wordId)}
        )`,
        isEnrolled,
        currentStage,
        orderIndex: vocabularyTopics.orderIndex,
      })
      .from(vocabularyTopics)
      .where(
        and(
          eq(vocabularyTopics.status, 'published'),
          cursor
            ? or(
                gt(vocabularyTopics.orderIndex, cursor.orderIndex),
                and(
                  eq(vocabularyTopics.orderIndex, cursor.orderIndex),
                  gt(vocabularyTopics.id, cursor.id),
                ),
              )
            : undefined,
          filters.isStudying ? isEnrolled : undefined,
          matchingLevel,
          searchPattern
            ? or(
                ilike(vocabularyTopics.name, searchPattern),
                ilike(vocabularyTopics.description, searchPattern),
                matchingSearchLevel,
              )
            : undefined,
        ),
      )
      .orderBy(asc(vocabularyTopics.orderIndex), asc(vocabularyTopics.id))
      .limit(limit);
  }

  async enrollTopic(slug: string, userId: string): Promise<string | null> {
    return this.db.transaction(async (tx) => {
      const [topic] = await tx
        .select({ id: vocabularyTopics.id })
        .from(vocabularyTopics)
        .where(
          and(
            eq(vocabularyTopics.slug, slug),
            eq(vocabularyTopics.status, 'published'),
          ),
        )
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
          .where(
            and(
              eq(vocabularyLessons.topicId, topic.id),
              eq(vocabularyLessons.status, 'published'),
            ),
          )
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
      .where(
        and(
          eq(vocabularyTopics.slug, slug),
          eq(vocabularyTopics.status, 'published'),
        ),
      )
      .leftJoin(
        vocabularyLessons,
        and(
          eq(vocabularyLessons.topicId, vocabularyTopics.id),
          eq(vocabularyLessons.status, 'published'),
        ),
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
          eq(vocabularyLessons.status, 'published'),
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
          eq(vocabularyLessons.status, 'published'),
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
