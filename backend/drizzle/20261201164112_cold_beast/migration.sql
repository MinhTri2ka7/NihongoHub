ALTER TABLE "quizzes" ADD COLUMN "category" text;--> statement-breakpoint
ALTER TABLE "vocabulary_words" ADD COLUMN "category" text;--> statement-breakpoint
CREATE INDEX "quizzes_category_idx" ON "quizzes" ("category");--> statement-breakpoint
CREATE INDEX "vocabulary_words_category_idx" ON "vocabulary_words" ("category");