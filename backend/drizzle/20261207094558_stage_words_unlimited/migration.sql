ALTER TABLE "lesson_words" DROP CONSTRAINT "lesson_words_lesson_level_fkey";--> statement-breakpoint
ALTER TABLE "lesson_words" DROP CONSTRAINT "lesson_words_word_level_fkey";--> statement-breakpoint
ALTER TABLE "lesson_words" DROP COLUMN "level";--> statement-breakpoint
ALTER TABLE "lesson_words" ADD CONSTRAINT "lesson_words_lesson_id_vocabulary_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "vocabulary_lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_words" ADD CONSTRAINT "lesson_words_word_id_vocabulary_words_id_fkey" FOREIGN KEY ("word_id") REFERENCES "vocabulary_words"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_words" DROP CONSTRAINT "lesson_words_word_order_check", ADD CONSTRAINT "lesson_words_word_order_check" CHECK ("word_order" > 0);