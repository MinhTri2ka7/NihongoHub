CREATE TABLE "user_word_progress" (
	"user_id" uuid,
	"word_id" uuid,
	"mastery_level" integer NOT NULL,
	CONSTRAINT "user_word_progress_pkey" PRIMARY KEY("user_id","word_id"),
	CONSTRAINT "user_word_progress_mastery_level_check" CHECK ("mastery_level" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "vocabulary_sets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"level" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vocabulary_sets_level_check" CHECK ("level" IS NULL OR "level" IN ('N1', 'N2', 'N3', 'N4', 'N5'))
);
--> statement-breakpoint
CREATE TABLE "vocabulary_words" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"set_id" uuid NOT NULL,
	"word" text NOT NULL,
	"reading" text NOT NULL,
	"meaning" text NOT NULL,
	"example" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "vocabulary_sets_user_created_idx" ON "vocabulary_sets" ("user_id","created_at","id");--> statement-breakpoint
CREATE INDEX "vocabulary_words_set_created_idx" ON "vocabulary_words" ("set_id","created_at","id");--> statement-breakpoint
ALTER TABLE "user_word_progress" ADD CONSTRAINT "user_word_progress_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_word_progress" ADD CONSTRAINT "user_word_progress_word_id_vocabulary_words_id_fkey" FOREIGN KEY ("word_id") REFERENCES "vocabulary_words"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "vocabulary_sets" ADD CONSTRAINT "vocabulary_sets_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "vocabulary_words" ADD CONSTRAINT "vocabulary_words_set_id_vocabulary_sets_id_fkey" FOREIGN KEY ("set_id") REFERENCES "vocabulary_sets"("id") ON DELETE RESTRICT;