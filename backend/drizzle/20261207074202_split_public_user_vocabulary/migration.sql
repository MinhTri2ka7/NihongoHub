CREATE TABLE "user_quiz_words" (
	"quiz_id" uuid,
	"word_id" uuid,
	"user_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "user_quiz_words_pkey" PRIMARY KEY("quiz_id","word_id"),
	CONSTRAINT "user_quiz_words_position_check" CHECK ("position" > 0)
);
--> statement-breakpoint
CREATE TABLE "user_vocabulary_words" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"word" text NOT NULL,
	"reading" text NOT NULL,
	"meaning" text NOT NULL,
	"example" text,
	"level" text,
	"category" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_vocabulary_words_word_nonempty" CHECK (length(btrim("word")) > 0),
	CONSTRAINT "user_vocabulary_words_reading_nonempty" CHECK (length(btrim("reading")) > 0),
	CONSTRAINT "user_vocabulary_words_meaning_nonempty" CHECK (length(btrim("meaning")) > 0),
	CONSTRAINT "user_vocabulary_words_level_check" CHECK ("level" IN ('N1','N2','N3','N4','N5'))
);
--> statement-breakpoint
ALTER TABLE "vocabulary_words" DROP CONSTRAINT "vocabulary_words_owner_id_users_id_fkey";--> statement-breakpoint
DROP INDEX "vocabulary_words_owner_idx";--> statement-breakpoint
-- Refuse unsupported cross-owner/curriculum links rather than losing or exposing data.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "quiz_words" qw
    JOIN "quizzes" q ON q.id=qw.quiz_id
    JOIN "vocabulary_words" w ON w.id=qw.word_id
    WHERE (w.owner_id IS NOT NULL AND q.owner_id IS DISTINCT FROM w.owner_id)
       OR (w.owner_id IS NULL AND q.owner_id IS NOT NULL)
  ) THEN RAISE EXCEPTION 'Resolve mixed-source or cross-owner quiz links before splitting vocabulary'; END IF;
  IF EXISTS (SELECT 1 FROM "lesson_words" lw JOIN "vocabulary_words" w ON w.id=lw.word_id WHERE w.owner_id IS NOT NULL)
     OR EXISTS (SELECT 1 FROM "user_word_progress" p JOIN "vocabulary_words" w ON w.id=p.word_id WHERE w.owner_id IS NOT NULL)
  THEN RAISE EXCEPTION 'Resolve curriculum/progress links to personal vocabulary before splitting'; END IF;
END $$;
--> statement-breakpoint
INSERT INTO "user_vocabulary_words" (id,user_id,word,reading,meaning,example,level,category,created_at)
SELECT id,owner_id,word,reading,meaning,example,level,category,created_at
FROM "vocabulary_words" WHERE owner_id IS NOT NULL;
--> statement-breakpoint
INSERT INTO "user_quiz_words" (quiz_id,word_id,user_id,position)
SELECT qw.quiz_id,qw.word_id,w.owner_id,qw.position
FROM "quiz_words" qw JOIN "vocabulary_words" w ON w.id=qw.word_id
WHERE w.owner_id IS NOT NULL;
--> statement-breakpoint
DELETE FROM "quiz_words" qw USING "vocabulary_words" w WHERE qw.word_id=w.id AND w.owner_id IS NOT NULL;
--> statement-breakpoint
DELETE FROM "vocabulary_words" WHERE owner_id IS NOT NULL;
--> statement-breakpoint
ALTER TABLE "vocabulary_words" DROP COLUMN "owner_id";--> statement-breakpoint
CREATE UNIQUE INDEX "quizzes_id_owner_unique" ON "quizzes" ("id","owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_quiz_words_quiz_position_unique" ON "user_quiz_words" ("quiz_id","position");--> statement-breakpoint
CREATE INDEX "user_quiz_words_word_idx" ON "user_quiz_words" ("word_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_vocabulary_words_id_user_unique" ON "user_vocabulary_words" ("id","user_id");--> statement-breakpoint
CREATE INDEX "user_vocabulary_words_user_created_idx" ON "user_vocabulary_words" ("user_id","created_at","id");--> statement-breakpoint
ALTER TABLE "user_quiz_words" ADD CONSTRAINT "user_quiz_words_quiz_owner_fkey" FOREIGN KEY ("quiz_id","user_id") REFERENCES "quizzes"("id","owner_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_quiz_words" ADD CONSTRAINT "user_quiz_words_word_owner_fkey" FOREIGN KEY ("word_id","user_id") REFERENCES "user_vocabulary_words"("id","user_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "user_vocabulary_words" ADD CONSTRAINT "user_vocabulary_words_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT;