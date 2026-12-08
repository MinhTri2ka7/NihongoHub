CREATE TABLE "quiz_words" (
	"quiz_id" uuid,
	"word_id" uuid,
	"position" integer NOT NULL,
	CONSTRAINT "quiz_words_pkey" PRIMARY KEY("quiz_id","word_id"),
	CONSTRAINT "quiz_words_position_check" CHECK ("position" > 0)
);
--> statement-breakpoint
ALTER TABLE "vocabulary_words" DROP CONSTRAINT "vocabulary_words_quiz_id_quizzes_id_fkey";--> statement-breakpoint
DROP INDEX "vocabulary_words_quiz_id_idx";--> statement-breakpoint
ALTER TABLE "quizzes" ADD COLUMN "owner_id" uuid;--> statement-breakpoint
ALTER TABLE "quizzes" ADD COLUMN "visibility" text DEFAULT 'private' NOT NULL;--> statement-breakpoint
ALTER TABLE "vocabulary_words" ADD COLUMN "owner_id" uuid;--> statement-breakpoint
-- Preserve existing public catalogue and the previous created_at/id word order.
UPDATE "quizzes" SET "visibility" = 'public';
--> statement-breakpoint
INSERT INTO "quiz_words" ("quiz_id", "word_id", "position")
SELECT "quiz_id", "id", row_number() OVER (
  PARTITION BY "quiz_id" ORDER BY "created_at", "id"
)::integer
FROM "vocabulary_words" WHERE "quiz_id" IS NOT NULL;
--> statement-breakpoint
ALTER TABLE "vocabulary_words" DROP COLUMN "quiz_id";--> statement-breakpoint
ALTER TABLE "vocabulary_words" ALTER COLUMN "level" DROP NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "quiz_words_quiz_position_unique" ON "quiz_words" ("quiz_id","position");--> statement-breakpoint
CREATE INDEX "quiz_words_word_idx" ON "quiz_words" ("word_id");--> statement-breakpoint
CREATE INDEX "quizzes_owner_created_idx" ON "quizzes" ("owner_id","created_at","id");--> statement-breakpoint
CREATE INDEX "vocabulary_words_owner_idx" ON "vocabulary_words" ("owner_id","id");--> statement-breakpoint
ALTER TABLE "quiz_words" ADD CONSTRAINT "quiz_words_quiz_id_quizzes_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "quiz_words" ADD CONSTRAINT "quiz_words_word_id_vocabulary_words_id_fkey" FOREIGN KEY ("word_id") REFERENCES "vocabulary_words"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_owner_id_users_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "vocabulary_words" ADD CONSTRAINT "vocabulary_words_owner_id_users_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_visibility_check" CHECK ("visibility" IN ('private', 'public'));--> statement-breakpoint
ALTER TABLE "vocabulary_words" ADD CONSTRAINT "vocabulary_words_word_nonempty" CHECK (length(btrim("word")) > 0);--> statement-breakpoint
ALTER TABLE "vocabulary_words" ADD CONSTRAINT "vocabulary_words_reading_nonempty" CHECK (length(btrim("reading")) > 0);--> statement-breakpoint
ALTER TABLE "vocabulary_words" ADD CONSTRAINT "vocabulary_words_meaning_nonempty" CHECK (length(btrim("meaning")) > 0);