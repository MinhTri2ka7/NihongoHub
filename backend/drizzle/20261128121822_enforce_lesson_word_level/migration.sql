ALTER TABLE "lesson_words" DROP CONSTRAINT "lesson_words_lesson_id_vocabulary_lessons_id_fkey";--> statement-breakpoint
ALTER TABLE "lesson_words" DROP CONSTRAINT "lesson_words_word_id_vocabulary_words_id_fkey";--> statement-breakpoint
ALTER TABLE "lesson_words" ADD COLUMN "level" text NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "vocabulary_lessons_id_level_unique" ON "vocabulary_lessons" ("id","level");--> statement-breakpoint
CREATE UNIQUE INDEX "vocabulary_words_id_level_unique" ON "vocabulary_words" ("id","level");--> statement-breakpoint
ALTER TABLE "lesson_words" ADD CONSTRAINT "lesson_words_lesson_level_fkey" FOREIGN KEY ("lesson_id","level") REFERENCES "vocabulary_lessons"("id","level") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_words" ADD CONSTRAINT "lesson_words_word_level_fkey" FOREIGN KEY ("word_id","level") REFERENCES "vocabulary_words"("id","level") ON DELETE CASCADE;