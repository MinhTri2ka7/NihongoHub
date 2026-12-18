import { connectTestDatabase, readRunId } from './test-db.mjs';

const runId = readRunId();
const prefix = `stress-${runId}`;
const { pool, databaseName } = await connectTestDatabase();
const client = await pool.connect();

try {
  const marker = await client.query(
    'select marker from codex_test_runs where run_id = $1',
    [runId],
  );
  if (marker.rows[0]?.marker !== prefix) {
    throw new Error(
      'Run marker was not found or did not match; refusing cleanup.',
    );
  }

  await client.query('begin');
  const deletedQuizzes = await client.query(
    'delete from quizzes where title like $1 or title like $2',
    [`${prefix}-quiz-%`, `${prefix}-vocabulary-quiz-%`],
  );
  const deletedVocabularyTopics = await client.query(
    'delete from vocabulary_topics where slug like $1',
    [`${prefix}-vocab-%`],
  );
  const deletedGrammarTopics = await client.query(
    'delete from grammar_topics where slug like $1',
    [`${prefix}-grammar-%`],
  );
  const deletedUserWords = await client.query(
    `delete from user_vocabulary_words
     where user_id in (select id from users where email like $1)`,
    [`${prefix}-%@example.invalid`],
  );
  const deletedUsers = await client.query(
    'delete from users where email like $1',
    [`${prefix}-%@example.invalid`],
  );
  const deletedOrphanWords = await client.query(
    'delete from vocabulary_words where word like $1 and not exists (select 1 from lesson_words where lesson_words.word_id = vocabulary_words.id)',
    [`${prefix}-word-%`],
  );
  await client.query(
    'delete from codex_test_runs where run_id = $1 and marker = $2',
    [runId, prefix],
  );
  await client.query('commit');

  const remaining = await client.query(
    `select
       (select count(*)::int from users where email like $1) as users,
       (select count(*)::int from quizzes where title like $2 or title like $3) as quizzes,
       (select count(*)::int from vocabulary_topics where slug like $4) as vocabulary_topics,
       (select count(*)::int from grammar_topics where slug like $5) as grammar_topics,
       (select count(*)::int from vocabulary_words where word like $6) as vocabulary_words,
       (select count(*)::int from user_vocabulary_words where user_id in (select id from users where email like $1)) as user_vocabulary_words,
       (select count(*)::int from codex_test_runs where run_id = $7) as run_markers`,
    [
      `${prefix}-%@example.invalid`,
      `${prefix}-quiz-%`,
      `${prefix}-vocabulary-quiz-%`,
      `${prefix}-vocab-%`,
      `${prefix}-grammar-%`,
      `${prefix}-word-%`,
      runId,
    ],
  );
  const leftover = Object.values(remaining.rows[0]).some(
    (value) => Number(value) !== 0,
  );
  console.log(
    JSON.stringify({
      database: databaseName,
      runId,
      deleted: {
        quizzes: deletedQuizzes.rowCount,
        vocabularyTopics: deletedVocabularyTopics.rowCount,
        grammarTopics: deletedGrammarTopics.rowCount,
        userVocabularyWords: deletedUserWords.rowCount,
        users: deletedUsers.rowCount,
        orphanWords: deletedOrphanWords.rowCount,
      },
      remaining: remaining.rows[0],
      cleanupVerified: !leftover,
    }),
  );
  if (leftover) process.exitCode = 1;
} catch (error) {
  await client.query('rollback').catch(() => undefined);
  throw error;
} finally {
  client.release();
  await pool.end();
}
