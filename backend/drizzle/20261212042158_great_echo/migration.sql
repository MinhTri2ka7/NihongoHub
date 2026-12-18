CREATE TABLE "learning_activity_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"client_session_id" uuid NOT NULL,
	"activity_type" text NOT NULL,
	"duration_seconds" integer NOT NULL,
	"answered_count" integer NOT NULL,
	"correct_count" integer NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learning_activity_sessions_type_check" CHECK ("activity_type" IN ('vocabulary_games','vocabulary_quiz','custom_quiz','grammar_stage')),
	CONSTRAINT "learning_activity_sessions_duration_check" CHECK ("duration_seconds" BETWEEN 0 AND 86400),
	CONSTRAINT "learning_activity_sessions_counts_check" CHECK ("answered_count" BETWEEN 0 AND 100000 AND "correct_count" BETWEEN 0 AND "answered_count")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "learning_activity_sessions_user_client_unique" ON "learning_activity_sessions" ("user_id","client_session_id");--> statement-breakpoint
CREATE INDEX "learning_activity_sessions_user_completed_idx" ON "learning_activity_sessions" ("user_id","completed_at");--> statement-breakpoint
ALTER TABLE "learning_activity_sessions" ADD CONSTRAINT "learning_activity_sessions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;