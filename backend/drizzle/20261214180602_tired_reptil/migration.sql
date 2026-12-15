CREATE INDEX "quizzes_admin_created_idx" ON "quizzes" ("created_at","id");--> statement-breakpoint
CREATE INDEX "vocabulary_topics_admin_status_idx" ON "vocabulary_topics" ("status","order_index","id");--> statement-breakpoint
CREATE INDEX "vocabulary_words_admin_word_idx" ON "vocabulary_words" ("word","id");