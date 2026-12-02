CREATE TABLE "user_topic_enrollments" (
	"user_id" uuid,
	"topic_id" uuid,
	"enrolled_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_topic_enrollments_pkey" PRIMARY KEY("user_id","topic_id")
);
--> statement-breakpoint
ALTER TABLE "lesson_words" RENAME COLUMN "order_index" TO "word_order";--> statement-breakpoint
ALTER TABLE "vocabulary_lessons" RENAME COLUMN "order_index" TO "stage_number";--> statement-breakpoint
ALTER TABLE "lesson_words" RENAME CONSTRAINT "lesson_words_order_check" TO "lesson_words_word_order_check";--> statement-breakpoint
ALTER INDEX "lesson_words_lesson_order_unique" RENAME TO "lesson_words_lesson_word_order_unique";--> statement-breakpoint
ALTER INDEX "vocabulary_lessons_topic_order_unique" RENAME TO "vocabulary_lessons_topic_stage_unique";--> statement-breakpoint
ALTER INDEX "vocabulary_lessons_topic_level_order_idx" RENAME TO "vocabulary_lessons_topic_level_stage_idx";--> statement-breakpoint
CREATE INDEX "user_topic_enrollments_topic_user_idx" ON "user_topic_enrollments" ("topic_id","user_id");--> statement-breakpoint
ALTER TABLE "user_topic_enrollments" ADD CONSTRAINT "user_topic_enrollments_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_topic_enrollments" ADD CONSTRAINT "user_topic_enrollments_topic_id_vocabulary_topics_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "vocabulary_topics"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "vocabulary_lessons" ADD CONSTRAINT "vocabulary_lessons_stage_number_check" CHECK ("stage_number" > 0);--> statement-breakpoint
ALTER TABLE "lesson_words" DROP CONSTRAINT "lesson_words_word_order_check", ADD CONSTRAINT "lesson_words_word_order_check" CHECK ("word_order" BETWEEN 1 AND 10);