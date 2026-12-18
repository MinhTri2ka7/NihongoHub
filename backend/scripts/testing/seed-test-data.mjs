import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { connectTestDatabase } from './test-db.mjs';

const sizeArg = process.argv.indexOf('--size');
const size = Number(sizeArg >= 0 ? process.argv[sizeArg + 1] : 1000);
if (![1000, 10000].includes(size)) {
  throw new Error(
    'Allowed dataset sizes are 1000 and 10000 records per catalog.',
  );
}

const runId = `${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${randomBytes(4).toString('hex')}`;
const prefix = `stress-${runId}`;
const testPassword = 'Nihongo-Stress-Test-Only-42!';
const passwordHash = await argon2.hash(testPassword, { type: argon2.argon2id });
const { pool, databaseName } = await connectTestDatabase();
const client = await pool.connect();

try {
  await client.query('begin');
  await client.query(`
    create table if not exists codex_test_runs (
      run_id text primary key,
      marker text not null unique,
      created_at timestamptz not null default now()
    )
  `);
  await client.query(
    'insert into codex_test_runs (run_id, marker) values ($1, $2)',
    [runId, prefix],
  );

  const users = await client.query(
    `insert into users (email, password_hash, email_verified_at)
     values ($1, $3, now()), ($2, $3, now()) returning id, email`,
    [
      `${prefix}-owner@example.invalid`,
      `${prefix}-viewer@example.invalid`,
      passwordHash,
    ],
  );
  const owner = users.rows.find((user) => user.email.includes('-owner@'));

  await client.query(
    `insert into vocabulary_topics (slug, name, description, order_index)
     select $1 || '-vocab-' || n, 'Stress vocabulary ' || n,
            'Synthetic load fixture ' || $1, n
     from generate_series(1, $2::int) n`,
    [prefix, size],
  );
  await client.query(
    `insert into grammar_topics (slug, title, description, category, jlpt_level, order_index, status)
     select $1 || '-grammar-' || n, 'Stress grammar ' || n,
            'Synthetic load fixture ' || $1, 'Stress-test', 'N5', n, 'published'
     from generate_series(1, $2::int) n`,
    [prefix, size],
  );
  const quizzes = await client.query(
    `insert into quizzes (owner_id, visibility, title, description, category, quiz_type, status)
     select $1, 'private', $2 || '-quiz-' || n,
            'Synthetic load fixture ' || $2, 'Stress-test', 'custom', 'published'
     from generate_series(1, $3::int) n
     returning id`,
    [owner.id, prefix, size],
  );
  await client.query(
    `insert into quizzes (owner_id, visibility, title, description, category, quiz_type, status)
     select $1, 'private', $2 || '-vocabulary-quiz-' || n,
            'Synthetic vocabulary quiz fixture ' || $2, 'Stress-test', 'vocabulary', 'published'
     from generate_series(1, $3::int) n`,
    [owner.id, prefix, size],
  );
  const questionQuizId = quizzes.rows[0]?.id;
  if (!questionQuizId) throw new Error('Test quiz seed did not return an ID.');
  await client.query(
    `insert into quiz_questions
       (quiz_id, question_text, option_a, option_b, option_c, option_d, correct_answer, question_order)
     values ($1, 'Stress fixture question', 'A', 'B', 'C', 'D', 'A', 1)`,
    [questionQuizId],
  );

  const topic = await client.query(
    'select id from vocabulary_topics where slug = $1',
    [`${prefix}-vocab-1`],
  );
  const lesson = await client.query(
    `insert into vocabulary_lessons (topic_id, title, description, level, stage_number)
     values ($1, 'Stress stage', 'Synthetic test stage', 'N5', 1) returning id`,
    [topic.rows[0].id],
  );
  await client.query(
    `with words as (
       insert into vocabulary_words (word, reading, meaning, example, level, category)
       select $1 || '-word-' || n, 'stress reading ' || n, 'stress meaning ' || n,
              'stress example ' || n, 'N5', 'Stress-test'
       from generate_series(1, 10) n returning id, word
     )
     insert into lesson_words (lesson_id, word_id, word_order)
     select $2, id, row_number() over (order by word) from words`,
    [prefix, lesson.rows[0].id],
  );

  const grammarTopic = await client.query(
    'select id from grammar_topics where slug = $1',
    [`${prefix}-grammar-1`],
  );
  const stage = await client.query(
    `insert into grammar_stages (topic_id, stage_number, title)
     values ($1, 1, 'Stress stage') returning id`,
    [grammarTopic.rows[0].id],
  );
  const question = await client.query(
    `insert into grammar_questions (stage_id, type_key, prompt, question_order)
     values ($1, 'CHOOSE_PATTERN', 'Stress fixture question', 1) returning id`,
    [stage.rows[0].id],
  );
  await client.query(
    `insert into grammar_choice_options (question_id, option_text, is_correct, option_order)
     values ($1, 'Correct synthetic option', true, 1),
            ($1, 'Other synthetic option', false, 2)`,
    [question.rows[0].id],
  );
  await client.query('commit');

  console.log(
    JSON.stringify({
      database: databaseName,
      runId,
      datasetSizePerCatalog: size,
      users: users.rows.map((user) => user.email),
      password: testPassword,
      quizId: questionQuizId,
      grammarTopicSlug: `${prefix}-grammar-1`,
      vocabularyTopicSlug: `${prefix}-vocab-1`,
      created: {
        users: users.rowCount,
        vocabularyTopics: size,
        grammarTopics: size,
        quizzes: size,
        vocabularyQuizzes: size,
        vocabularyWords: 10,
        quizQuestions: 1,
        grammarQuestions: 1,
      },
    }),
  );
} catch (error) {
  await client.query('rollback').catch(() => undefined);
  throw error;
} finally {
  client.release();
  await pool.end();
}
