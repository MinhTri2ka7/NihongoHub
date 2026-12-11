import { defineRelations } from 'drizzle-orm';
import * as schema from './schema/index.js';

export const relations = defineRelations(schema, (relation) => ({
  users: {
    refreshTokens: relation.many.refreshTokens(),
    ownedQuizzes: relation.many.quizzes(),
    ownedWords: relation.many.userVocabularyWords(),
    quizAttempts: relation.many.quizAttempts(),
    wordProgress: relation.many.userWordProgress(),
    lessonProgress: relation.many.userLessonProgress(),
    topicEnrollments: relation.many.userTopicEnrollments(),
  },
  refreshTokens: {
    user: relation.one.users({
      from: relation.refreshTokens.userId,
      to: relation.users.id,
      optional: false,
    }),
  },
  quizzes: {
    words: relation.many.quizWords(),
    personalWords: relation.many.userQuizWords(),
    owner: relation.one.users({
      from: relation.quizzes.ownerId,
      to: relation.users.id,
    }),
    questions: relation.many.quizQuestions(),
    attempts: relation.many.quizAttempts(),
  },
  vocabularyTopics: {
    lessons: relation.many.vocabularyLessons(),
    enrollments: relation.many.userTopicEnrollments(),
  },
  vocabularyLessons: {
    topic: relation.one.vocabularyTopics({
      from: relation.vocabularyLessons.topicId,
      to: relation.vocabularyTopics.id,
      optional: false,
    }),
    lessonWords: relation.many.lessonWords(),
    userProgress: relation.many.userLessonProgress(),
  },
  vocabularyWords: {
    lessonWords: relation.many.lessonWords(),
    progress: relation.many.userWordProgress(),
    quizzes: relation.many.quizWords(),
  },
  userVocabularyWords: {
    owner: relation.one.users({
      from: relation.userVocabularyWords.userId,
      to: relation.users.id,
      optional: false,
    }),
    quizzes: relation.many.userQuizWords(),
  },
  userQuizWords: {
    quiz: relation.one.quizzes({
      from: [relation.userQuizWords.quizId, relation.userQuizWords.userId],
      to: [relation.quizzes.id, relation.quizzes.ownerId],
      optional: false,
    }),
    word: relation.one.userVocabularyWords({
      from: [relation.userQuizWords.wordId, relation.userQuizWords.userId],
      to: [
        relation.userVocabularyWords.id,
        relation.userVocabularyWords.userId,
      ],
      optional: false,
    }),
  },
  quizWords: {
    quiz: relation.one.quizzes({
      from: relation.quizWords.quizId,
      to: relation.quizzes.id,
      optional: false,
    }),
    word: relation.one.vocabularyWords({
      from: relation.quizWords.wordId,
      to: relation.vocabularyWords.id,
      optional: false,
    }),
  },
  quizQuestions: {
    quiz: relation.one.quizzes({
      from: relation.quizQuestions.quizId,
      to: relation.quizzes.id,
      optional: false,
    }),
  },
  quizAttempts: {
    user: relation.one.users({
      from: relation.quizAttempts.userId,
      to: relation.users.id,
      optional: false,
    }),
    quiz: relation.one.quizzes({
      from: relation.quizAttempts.quizId,
      to: relation.quizzes.id,
      optional: false,
    }),
  },
  lessonWords: {
    lesson: relation.one.vocabularyLessons({
      from: relation.lessonWords.lessonId,
      to: relation.vocabularyLessons.id,
      optional: false,
    }),
    word: relation.one.vocabularyWords({
      from: relation.lessonWords.wordId,
      to: relation.vocabularyWords.id,
      optional: false,
    }),
  },
  userLessonProgress: {
    user: relation.one.users({
      from: relation.userLessonProgress.userId,
      to: relation.users.id,
      optional: false,
    }),
    lesson: relation.one.vocabularyLessons({
      from: relation.userLessonProgress.lessonId,
      to: relation.vocabularyLessons.id,
      optional: false,
    }),
  },
  userTopicEnrollments: {
    user: relation.one.users({
      from: relation.userTopicEnrollments.userId,
      to: relation.users.id,
      optional: false,
    }),
    topic: relation.one.vocabularyTopics({
      from: relation.userTopicEnrollments.topicId,
      to: relation.vocabularyTopics.id,
      optional: false,
    }),
  },
  userWordProgress: {
    user: relation.one.users({
      from: relation.userWordProgress.userId,
      to: relation.users.id,
      optional: false,
    }),
    word: relation.one.vocabularyWords({
      from: relation.userWordProgress.wordId,
      to: relation.vocabularyWords.id,
      optional: false,
    }),
  },
  grammarPoints: {
    sections: relation.many.grammarPointSections({
      from: relation.grammarPoints.id,
      to: relation.grammarPointSections.grammarPointId,
    }),
    questions: relation.many.grammarQuestions({
      from: relation.grammarPoints.id,
      to: relation.grammarQuestions.grammarPointId,
    }),
  },
  grammarPointSections: {
    grammarPoint: relation.one.grammarPoints({
      from: relation.grammarPointSections.grammarPointId,
      to: relation.grammarPoints.id,
      optional: false,
    }),
    questions: relation.many.grammarQuestions({
      from: relation.grammarPointSections.id,
      to: relation.grammarQuestions.sectionId,
    }),
  },
  grammarQuestions: {
    section: relation.one.grammarPointSections({
      from: relation.grammarQuestions.sectionId,
      to: relation.grammarPointSections.id,
    }),
  },
}));
