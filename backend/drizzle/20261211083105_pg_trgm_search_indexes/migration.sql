CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE INDEX "grammar_topics_title_trgm_idx" ON "grammar_topics" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "grammar_topics_description_trgm_idx" ON "grammar_topics" USING gin ("description" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "grammar_topics_category_trgm_idx" ON "grammar_topics" USING gin ("category" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "quizzes_title_trgm_idx" ON "quizzes" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "quizzes_description_trgm_idx" ON "quizzes" USING gin ("description" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "quizzes_category_trgm_idx" ON "quizzes" USING gin ("category" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "vocabulary_topics_name_trgm_idx" ON "vocabulary_topics" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "vocabulary_topics_description_trgm_idx" ON "vocabulary_topics" USING gin ("description" gin_trgm_ops);
