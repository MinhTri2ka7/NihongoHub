import 'reflect-metadata';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { SQL } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { getTableConfig, PgDialect } from 'drizzle-orm/pg-core';
import * as schema from '../../dist/infrastructure/database/schema/index.js';
import { AdminVocabularyRepository } from '../../dist/module/vocabulary/admin/admin-vocabulary.repository.js';
import { AdminVocabularyService } from '../../dist/module/vocabulary/admin/admin-vocabulary.service.js';
import { VocabularyRepository } from '../../dist/module/vocabulary/vocabulary.repository.js';
import { AdminQuizRepository } from '../../dist/module/quiz/admin/admin-quiz.repository.js';
import { AdminQuizService } from '../../dist/module/quiz/admin/admin-quiz.service.js';
import { QuizRepository } from '../../dist/module/quiz/quiz.repository.js';
import { AdminGrammarRepository } from '../../dist/module/grammar/admin/admin-grammar.repository.js';
import { AdminGrammarService } from '../../dist/module/grammar/admin/admin-grammar.service.js';
import { GrammarRepository } from '../../dist/module/grammar/grammar.repository.js';

const ns = `admin_learning_${randomUUID().replaceAll('-', '')}`;
const pool = new pg.Pool({
  host: '127.0.0.1',
  port: 55438,
  user: 'admin_test',
  database: 'postgres',
  max: 4,
  connectionTimeoutMillis: 3000,
  options: `-c search_path=${ns}`,
});
const quote = (value) => `"${value.replaceAll('"', '""')}"`;
const dialect = new PgDialect();
const checks = [];
const queries = [];
const addedVersion = new Set([
  'vocabulary_words',
  'grammar_topics',
  'grammar_stages',
  'grammar_points',
  'grammar_point_sections',
  'grammar_questions',
]);
const hasStatus = new Set(['vocabulary_topics', 'vocabulary_lessons']);
const page = { page: 1, pageSize: 20 };
const uuid = randomUUID;
try {
  const {
    rows: [identity],
  } = await pool.query(
    'SELECT current_user AS name,inet_server_port() AS port',
  );
  assert.equal(identity.name, 'admin_test');
  assert.equal(identity.port, 55438);
  await pool.query(`CREATE SCHEMA ${quote(ns)}`);
  const baseline = [
    schema.users,
    schema.vocabularyTopics,
    schema.vocabularyLessons,
    schema.vocabularyWords,
    schema.lessonWords,
    schema.quizzes,
    schema.quizQuestions,
    schema.quizWords,
    schema.userVocabularyWords,
    schema.userQuizWords,
    schema.userWordProgress,
    schema.userLessonProgress,
    schema.userTopicEnrollments,
    schema.grammarTopics,
    schema.grammarStages,
    schema.grammarPoints,
    schema.grammarPointSections,
    schema.grammarQuestions,
    schema.grammarChoiceOptions,
    schema.grammarReorderItems,
    schema.grammarRewriteAnswers,
  ];
  const configs = baseline.map(getTableConfig);
  for (const config of configs) {
    const columns = config.columns
      .filter(
        (col) =>
          !(addedVersion.has(config.name) && col.name === 'updated_at') &&
          !(hasStatus.has(config.name) && col.name === 'status'),
      )
      .map((col) => {
        let ddl = `${quote(col.name)} ${col.getSQLType()}${col.primary ? ' PRIMARY KEY' : ''}${col.notNull ? ' NOT NULL' : ''}`;
        if (col.default !== undefined) {
          const def =
            col.default instanceof SQL
              ? dialect.sqlToQuery(col.default).sql
              : typeof col.default === 'string'
                ? `'${col.default.replaceAll("'", "''")}'`
                : typeof col.default === 'object'
                  ? `'${JSON.stringify(col.default)}'::jsonb`
                  : String(col.default);
          ddl += ` DEFAULT ${def}`;
        }
        return ddl;
      });
    for (const pk of config.primaryKeys)
      columns.push(
        `PRIMARY KEY (${pk.columns.map((col) => quote(col.name)).join(',')})`,
      );
    for (const check of config.checks) {
      if (hasStatus.has(config.name) && check.name.endsWith('_status_check'))
        continue;
      columns.push(
        `CONSTRAINT ${quote(check.name)} CHECK (${dialect.sqlToQuery(check.value).sql})`,
      );
    }
    await pool.query(
      `CREATE TABLE ${quote(config.name)} (${columns.join(',')})`,
    );
  }
  for (const config of configs) {
    for (const fk of config.foreignKeys) {
      const ref = fk.reference();
      await pool.query(
        `ALTER TABLE ${quote(config.name)} ADD FOREIGN KEY (${ref.columns.map((col) => quote(col.name)).join(',')}) REFERENCES ${quote(getTableConfig(ref.foreignTable).name)} (${ref.foreignColumns.map((col) => quote(col.name)).join(',')}) ON DELETE ${fk.onDelete ?? 'no action'}`,
      );
    }
    for (const idx of config.indexes) {
      const c = idx.config;
      if (
        c.name.includes('_admin_') ||
        c.method !== 'btree' ||
        c.columns.some((col) => !col.name)
      )
        continue;
      const where = c.where
        ? ` WHERE ${dialect.sqlToQuery(c.where).sql.replaceAll(`${quote(config.name)}.`, '')}`
        : '';
      await pool.query(
        `CREATE ${c.unique ? 'UNIQUE ' : ''}INDEX ${quote(c.name)} ON ${quote(config.name)} (${c.columns.map((col) => quote(col.name)).join(',')})${where}`,
      );
    }
  }
  const legacyTopic = uuid(),
    legacyStage = uuid(),
    student = uuid();
  await pool.query(
    "INSERT INTO users(id,email,password_hash) VALUES($1,'learner@example.test','fixture')",
    [student],
  );
  await pool.query(
    "INSERT INTO vocabulary_topics(id,slug,name,order_index) VALUES($1,'legacy-topic','Chủ đề cũ',0)",
    [legacyTopic],
  );
  await pool.query(
    "INSERT INTO vocabulary_lessons(id,topic_id,title,level,stage_number) VALUES($1,$2,'Chặng cũ','N5',1)",
    [legacyStage, legacyTopic],
  );
  for (const name of [
    '20261214175736_absent_phil_sheldon',
    '20261214180602_tired_reptil',
  ]) {
    const migration = await fs.readFile(
      new URL(`../../drizzle/${name}/migration.sql`, import.meta.url),
      'utf8',
    );
    await pool.query(migration.replaceAll('--> statement-breakpoint', ''));
  }
  const {
    rows: [legacy],
  } = await pool.query(
    'SELECT t.status AS topic,l.status AS stage FROM vocabulary_topics t JOIN vocabulary_lessons l ON l.topic_id=t.id WHERE t.id=$1',
    [legacyTopic],
  );
  assert.deepEqual(legacy, { topic: 'published', stage: 'published' });
  checks.push(
    'migration preserves existing published curriculum and adds versions/indexes',
  );
  const db = drizzle({
    client: pool,
    logger: {
      logQuery(query, params) {
        queries.push({ query, params });
      },
    },
  });
  const vocabRepo = new AdminVocabularyRepository(db),
    vocab = new AdminVocabularyService(vocabRepo),
    reader = new VocabularyRepository(db);
  const quizRepo = new AdminQuizRepository(db),
    quiz = new AdminQuizService(quizRepo),
    quizReader = new QuizRepository(db);
  const grammarRepo = new AdminGrammarRepository(db),
    grammar = new AdminGrammarService(grammarRepo),
    grammarReader = new GrammarRepository(db);
  const wordInput = {
    word: '学校',
    reading: 'がっこう',
    meaning: 'Trường học',
    example: '学校へ行きます。',
    level: 'N5',
    category: 'Học tập',
  };
  const word = await vocab.saveWord(undefined, wordInput);
  const word2 = await vocab.saveWord(undefined, {
    ...wordInput,
    word: '学生',
    reading: 'がくせい',
    meaning: 'Học sinh',
  });
  await vocab.importWords(
    Buffer.from(
      'word,reading,meaning,example,level\n先生,せんせい,Giáo viên,,N5\n本,ほん,Sách,,N5',
    ),
  );
  const beforeCsv = await vocabRepo.listWords(page);
  assert.throws(() =>
    vocab.importWords(
      Buffer.from(
        'word,reading,meaning,example,level\n学校,がっこう,trường học,,N5\ninvalid,,,,N8',
      ),
    ),
  );
  assert.equal((await vocabRepo.listWords(page)).total, beforeCsv.total);
  checks.push('shared word CRUD and CSV all-or-nothing validation');
  const topicInput = {
    slug: 'admin-vocab',
    name: 'Từ vựng admin',
    description: '',
    orderIndex: 1,
    status: 'draft',
  };
  let topic = await vocab.saveTopic(undefined, topicInput);
  assert.equal(await reader.findTopicBySlug(topic.slug, student), null);
  const stageInput = {
    title: 'Chặng 1',
    description: '',
    level: 'N5',
    stageNumber: 1,
    status: 'published',
    wordIds: [word.id, word2.id],
  };
  const stage = await vocab.saveStage(topic.id, undefined, stageInput);
  assert.equal(
    (await reader.findStageByTopicSlug(topic.slug, stage.id)).length,
    0,
  );
  assert.equal((await reader.findStageWords(stage.id)).length, 0);
  topic = await vocab.saveTopic(topic.id, {
    ...topicInput,
    status: 'published',
    expectedUpdatedAt: topic.updatedAt.toISOString(),
  });
  const publicTopic = await reader.findTopicBySlug(topic.slug, student);
  assert.equal(publicTopic.practiceStageCount, 1);
  assert.equal((await reader.findStageWords(stage.id)).length, 2);
  await vocab.saveStage(topic.id, undefined, {
    ...stageInput,
    title: 'Chặng nháp',
    stageNumber: 2,
    status: 'draft',
  });
  assert.equal(
    (await reader.findPracticeStagesWithProgress(topic.id, student, null, 30))
      .length,
    1,
  );
  const detailStage = await vocabRepo.findStage(topic.id, stage.id);
  assert.deepEqual(detailStage.wordIds, [word.id, word2.id]);
  checks.push(
    'draft topics/stages are hidden on list, direct read and word endpoints; ordered links preserved',
  );
  const otherTopic = await vocab.saveTopic(undefined, {
    ...topicInput,
    slug: 'other-topic',
  });
  await assert.rejects(
    vocab.saveStage(otherTopic.id, stage.id, {
      ...stageInput,
      expectedUpdatedAt: stage.updatedAt.toISOString(),
    }),
  );
  await pool.query(
    "INSERT INTO user_lesson_progress(user_id,lesson_id,status) VALUES($1,$2,'in_progress')",
    [student, stage.id],
  );
  const stageSaved = await vocab.saveStage(topic.id, stage.id, {
    ...stageInput,
    wordIds: [word2.id, word.id],
    expectedUpdatedAt: stage.updatedAt.toISOString(),
  });
  const {
    rows: [progress],
  } = await pool.query(
    'SELECT count(*)::int AS total FROM user_lesson_progress WHERE user_id=$1 AND lesson_id=$2',
    [student, stage.id],
  );
  assert.equal(progress.total, 1);
  assert.equal(stageSaved.id, stage.id);
  checks.push(
    'nested parent mismatch rejected; changing word order retains stage IDs and progress',
  );
  const races = await Promise.all(
    [1, 2].map((value) =>
      vocabRepo.saveWord(word.id, {
        ...wordInput,
        meaning: `Trường ${value}`,
        expectedUpdatedAt: word.updatedAt.toISOString(),
      }),
    ),
  );
  assert.equal(races.filter((row) => row.value).length, 1);
  assert.equal(races.filter((row) => row.error === 'conflict').length, 1);
  checks.push(
    'concurrent word updates have one winner and one stale-version conflict',
  );
  const question = {
    questionText: '学校 nghĩa là gì?',
    optionA: 'Trường học',
    optionB: 'Bệnh viện',
    optionC: 'Nhà ga',
    optionD: 'Cửa hàng',
    correctAnswer: 'A',
    explanation: '学校 = trường học',
  };
  const quizInput = {
    title: 'Quiz admin',
    description: '',
    category: 'N5',
    quizType: 'custom',
    status: 'published',
    questions: [question],
    wordIds: [],
  };
  const custom = await quiz.save(undefined, quizInput);
  assert.equal(
    (await quizReader.findAccessibleCustomQuiz(custom.id, student)).length,
    1,
  );
  const customDetail = await quiz.get(custom.id);
  const qid = customDetail.questions[0].id;
  const updatedCustom = await quiz.save(custom.id, {
    ...quizInput,
    questions: [{ ...question, id: qid, explanation: 'Đã sửa' }],
    expectedUpdatedAt: custom.updatedAt.toISOString(),
  });
  assert.equal((await quiz.get(custom.id)).questions[0].id, qid);
  await assert.rejects(
    quizRepo.save(custom.id, {
      ...quizInput,
      title: 'Must rollback',
      questions: [{ ...question, id: qid, correctAnswer: 'Z' }],
      expectedUpdatedAt: updatedCustom.updatedAt.toISOString(),
    }),
  );
  assert.equal((await quiz.get(custom.id)).title, quizInput.title);
  assert.equal((await quiz.get(custom.id)).questions[0].id, qid);
  checks.push(
    'custom quiz publish, stable question ID and rollback restore metadata/questions',
  );
  const privateId = uuid();
  await pool.query(
    "INSERT INTO quizzes(id,owner_id,title,quiz_type,status) VALUES($1,$2,'Private','custom','draft')",
    [privateId, student],
  );
  assert.equal(await quizRepo.find(privateId), undefined);
  assert.equal(
    (
      await quizRepo.save(privateId, {
        ...quizInput,
        expectedUpdatedAt: new Date().toISOString(),
      })
    ).error,
    'missing',
  );
  checks.push('admin authoring cannot read or overwrite personal quizzes');
  const vocabQuiz = await quiz.save(undefined, {
    ...quizInput,
    quizType: 'vocabulary',
    questions: [],
    wordIds: [word.id, word2.id],
  });
  assert.equal(
    (await reader.findQuizVocabularyWords(vocabQuiz.id, student)).length,
    2,
  );
  assert.equal((await vocab.getWord(word.id)).quizCount, 1);
  checks.push(
    'vocabulary quiz uses public library links and reports shared usage',
  );
  const grammarTopicInput = {
    slug: 'admin-grammar',
    title: 'Ngữ pháp admin',
    description: '',
    category: 'N5',
    jlptLevel: 'N5',
    orderIndex: 0,
    status: 'draft',
  };
  let grammarTopic = await grammar.saveTopic(undefined, grammarTopicInput);
  assert.equal((await grammarReader.findTopic(grammarTopic.slug)).length, 0);
  const grammarStage = await grammar.saveStage(grammarTopic.id, undefined, {
    title: 'Chặng 1',
    description: '',
    stageNumber: 1,
  });
  const point = await grammar.savePoint(grammarStage.id, undefined, {
    title: 'N は N です',
    pattern: 'N は N です',
    explanation: 'Giới thiệu bản thân',
    orderIndex: 0,
  });
  const section = await grammar.saveSection(point.id, undefined, {
    title: 'Lý thuyết',
    sectionOrder: 1,
    theoryContent: [
      { type: 'text', text: 'Câu giới thiệu' },
      { type: 'pattern', pattern: 'N は N です', note: '' },
      {
        type: 'example',
        japanese: '私は学生です。',
        reading: 'わたしはがくせいです',
        meaning: 'Tôi là học sinh.',
      },
    ],
  });
  assert.equal(
    (await grammarRepo.findSection(section.id)).theoryContent.length,
    3,
  );
  checks.push(
    'grammar topic/stage/point and structured theory block persistence',
  );
  const grammarQuestion = {
    grammarPointId: point.id,
    sectionId: section.id,
    typeKey: 'CHOOSE_PATTERN',
    prompt: 'Chọn đáp án',
    context: '',
    explanation: 'Giải thích',
    questionOrder: 1,
    status: 'published',
    options: ['です', 'ます'],
    correctOption: 0,
    items: [],
    answers: [],
  };
  for (const [index, type] of [
    'CHOOSE_PATTERN',
    'DIALOGUE_GAP',
    'REORDER_SENTENCE',
    'REWRITE_SENTENCE',
  ].entries()) {
    const payload = {
      ...grammarQuestion,
      typeKey: type,
      questionOrder: index + 1,
      ...(type === 'REORDER_SENTENCE'
        ? { options: [], items: ['私', 'です'] }
        : type === 'REWRITE_SENTENCE'
          ? { options: [], answers: ['私は学生です。'] }
          : {}),
    };
    const result = await grammar.saveQuestion(
      grammarStage.id,
      undefined,
      payload,
    );
    const detail = await grammar.getQuestion(grammarStage.id, result.id);
    assert.equal(detail.typeKey, type);
  }
  const questionRows = await grammarReader.findStageQuestions(grammarStage.id);
  assert.equal(questionRows.length, 4);
  assert.equal(
    questionRows[0].options.filter((option) => option.isCorrect).length,
    1,
  );
  assert.equal(
    questionRows.find((q) => q.typeKey === 'REORDER_SENTENCE').reorderItems
      .length,
    2,
  );
  assert.equal(
    questionRows.find((q) => q.typeKey === 'REWRITE_SENTENCE').acceptedAnswers
      .length,
    1,
  );
  checks.push(
    'all four grammar subtypes map to current learner response contracts',
  );
  const otherStage = await grammar.saveStage(grammarTopic.id, undefined, {
    title: 'Chặng khác',
    description: '',
    stageNumber: 2,
  });
  const foreignPoint = await grammar.savePoint(otherStage.id, undefined, {
    title: 'Other',
    pattern: 'X',
    explanation: 'Y',
    orderIndex: 0,
  });
  await assert.rejects(
    grammar.saveQuestion(grammarStage.id, undefined, {
      ...grammarQuestion,
      questionOrder: 8,
      grammarPointId: foreignPoint.id,
    }),
  );
  assert.equal(
    (await grammarRepo.listQuestions(grammarStage.id, page)).total,
    4,
  );
  await assert.rejects(grammar.getStage(uuid(), grammarStage.id));
  checks.push(
    'grammar point/section/stage mismatches fail without partial writes',
  );
  grammarTopic = await grammar.saveTopic(grammarTopic.id, {
    ...grammarTopicInput,
    status: 'published',
    expectedUpdatedAt: grammarTopic.updatedAt.toISOString(),
  });
  assert.equal((await grammarReader.findTopic(grammarTopic.slug)).length, 1);
  assert.equal(
    (
      await grammarReader.findPoint(
        grammarTopic.slug,
        grammarStage.id,
        point.id,
      )
    ).length,
    1,
  );
  checks.push(
    'published grammar topic and lesson are readable through existing learner queries',
  );
  const bigBatch = Array.from({ length: 35 }, (_, index) => ({
    id: uuid(),
    word: `Word ${String(index).padStart(2, '0')}`,
    reading: 'reading',
    meaning: 'fixture',
    example: null,
    level: 'N5',
  }));
  await vocabRepo.importWords(bigBatch);
  const first = await vocabRepo.listWords({ ...page, pageSize: 20 }),
    second = await vocabRepo.listWords({ ...page, page: 2, pageSize: 20 });
  assert.equal(first.items.length, 20);
  assert.equal(second.items.length, 19);
  assert.equal(
    new Set([...first.items, ...second.items].map((row) => row.id)).size,
    39,
  );
  const literal = await vocab.saveWord(undefined, {
    ...wordInput,
    word: '100%_literal',
  });
  assert.equal(
    (await vocabRepo.listWords({ ...page, search: '100%_' })).items[0].id,
    literal.id,
  );
  checks.push(
    'stable ID-first pagination, page counts and escaped wildcard search',
  );
  const lists = [
    vocabRepo.listTopics(page),
    vocabRepo.listStages(topic.id, page),
    quizRepo.list(page),
    grammarRepo.listTopics(page),
    grammarRepo.listStages(grammarTopic.id, page),
    grammarRepo.listPoints(grammarStage.id, page),
    grammarRepo.listSections(point.id, page),
    grammarRepo.listQuestions(grammarStage.id, page),
  ];
  await Promise.all(lists);
  const select = queries.find(
    (item) =>
      item.query.includes('page_ids') &&
      item.query.includes('vocabulary_words'),
  );
  assert.match(select.query, /from \(select "id"/i);
  const plan = await pool.query(
    `EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) ${select.query}`,
    select.params,
  );
  await fs.mkdir(
    new URL('../../../output/admin-learning-qa-20261215', import.meta.url),
    { recursive: true },
  );
  await fs.writeFile(
    new URL(
      '../../../output/admin-learning-qa-20261215/database-report.json',
      import.meta.url,
    ),
    JSON.stringify(
      { checks, query: select.query, plan: plan.rows[0]['QUERY PLAN'] },
      null,
      2,
    ),
  );
  console.log(JSON.stringify({ passed: checks.length, checks }, null, 2));
} finally {
  await pool
    .query(`DROP SCHEMA IF EXISTS ${quote(ns)} CASCADE`)
    .catch(() => {});
  await pool.end();
}
