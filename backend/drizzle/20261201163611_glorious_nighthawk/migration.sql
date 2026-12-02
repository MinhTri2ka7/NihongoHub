CREATE TABLE "quiz_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"quiz_id" uuid NOT NULL,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"total_questions" integer NOT NULL,
	"correct_count" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_at" timestamp with time zone,
	CONSTRAINT "quiz_attempts_status_check" CHECK ("status" IN ('in_progress', 'submitted')),
	CONSTRAINT "quiz_attempts_count_check" CHECK ("total_questions" > 0 AND "correct_count" BETWEEN 0 AND "total_questions"),
	CONSTRAINT "quiz_attempts_submitted_check" CHECK (("status" = 'submitted' AND "submitted_at" IS NOT NULL) OR ("status" = 'in_progress' AND "submitted_at" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "quiz_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"quiz_id" uuid NOT NULL,
	"question_text" text NOT NULL,
	"option_a" text NOT NULL,
	"option_b" text NOT NULL,
	"option_c" text NOT NULL,
	"option_d" text NOT NULL,
	"correct_answer" text NOT NULL,
	"question_order" integer NOT NULL,
	"explanation" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quiz_questions_correct_answer_check" CHECK ("correct_answer" IN ('A', 'B', 'C', 'D')),
	CONSTRAINT "quiz_questions_order_check" CHECK ("question_order" > 0)
);
--> statement-breakpoint
CREATE TABLE "quizzes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"title" text NOT NULL,
	"description" text,
	"quiz_type" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quizzes_type_check" CHECK ("quiz_type" IN ('vocabulary', 'custom')),
	CONSTRAINT "quizzes_status_check" CHECK ("status" IN ('draft', 'published'))
);
--> statement-breakpoint
ALTER TABLE "vocabulary_words" ADD COLUMN "quiz_id" uuid;--> statement-breakpoint
CREATE INDEX "quiz_attempts_user_started_idx" ON "quiz_attempts" ("user_id","started_at");--> statement-breakpoint
CREATE INDEX "quiz_attempts_quiz_idx" ON "quiz_attempts" ("quiz_id");--> statement-breakpoint
CREATE UNIQUE INDEX "quiz_questions_quiz_order_unique" ON "quiz_questions" ("quiz_id","question_order");--> statement-breakpoint
CREATE INDEX "quizzes_type_status_idx" ON "quizzes" ("quiz_type","status");--> statement-breakpoint
CREATE INDEX "vocabulary_words_quiz_id_idx" ON "vocabulary_words" ("quiz_id");--> statement-breakpoint
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_quiz_id_quizzes_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id");--> statement-breakpoint
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_quiz_id_quizzes_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "vocabulary_words" ADD CONSTRAINT "vocabulary_words_quiz_id_quizzes_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id") ON DELETE SET NULL;