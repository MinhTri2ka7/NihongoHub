CREATE TABLE "grammar_choice_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"question_id" uuid NOT NULL,
	"option_text" text NOT NULL,
	"is_correct" boolean DEFAULT false NOT NULL,
	"option_order" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "grammar_points" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"stage_id" uuid NOT NULL,
	"title" text NOT NULL,
	"pattern" text NOT NULL,
	"explanation" text NOT NULL,
	"order_index" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "grammar_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"stage_id" uuid NOT NULL,
	"grammar_point_id" uuid,
	"type_key" text NOT NULL,
	"prompt" text NOT NULL,
	"context" text,
	"explanation" text,
	"question_order" integer NOT NULL,
	"status" text DEFAULT 'published' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "grammar_questions_type_check" CHECK ("type_key" IN ('CHOOSE_PATTERN','REORDER_SENTENCE','DIALOGUE_GAP','REWRITE_SENTENCE')),
	CONSTRAINT "grammar_questions_status_check" CHECK ("status" IN ('draft','published'))
);
--> statement-breakpoint
CREATE TABLE "grammar_reorder_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"question_id" uuid NOT NULL,
	"item_text" text NOT NULL,
	"correct_position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "grammar_rewrite_answers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"question_id" uuid NOT NULL,
	"expected_text" text NOT NULL,
	"match_mode" text DEFAULT 'normalized' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "grammar_stages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"topic_id" uuid NOT NULL,
	"stage_number" integer NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "grammar_stages_stage_number_check" CHECK ("stage_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "grammar_topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"jlpt_level" text NOT NULL,
	"order_index" integer NOT NULL,
	"status" text DEFAULT 'published' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "grammar_topics_level_check" CHECK ("jlpt_level" IN ('N1','N2','N3','N4','N5')),
	CONSTRAINT "grammar_topics_status_check" CHECK ("status" IN ('draft','published'))
);
--> statement-breakpoint
CREATE INDEX "grammar_choice_options_question_order_idx" ON "grammar_choice_options" ("question_id","option_order");--> statement-breakpoint
CREATE UNIQUE INDEX "grammar_choice_options_question_order_unique" ON "grammar_choice_options" ("question_id","option_order");--> statement-breakpoint
CREATE INDEX "grammar_points_stage_order_idx" ON "grammar_points" ("stage_id","order_index","id");--> statement-breakpoint
CREATE INDEX "grammar_questions_stage_order_idx" ON "grammar_questions" ("stage_id","question_order","id");--> statement-breakpoint
CREATE INDEX "grammar_reorder_question_position_idx" ON "grammar_reorder_items" ("question_id","correct_position");--> statement-breakpoint
CREATE INDEX "grammar_rewrite_answers_question_idx" ON "grammar_rewrite_answers" ("question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "grammar_stages_topic_stage_unique" ON "grammar_stages" ("topic_id","stage_number");--> statement-breakpoint
CREATE INDEX "grammar_stages_topic_order_idx" ON "grammar_stages" ("topic_id","stage_number","id");--> statement-breakpoint
CREATE UNIQUE INDEX "grammar_topics_slug_unique" ON "grammar_topics" ("slug");--> statement-breakpoint
CREATE INDEX "grammar_topics_level_order_idx" ON "grammar_topics" ("jlpt_level","order_index","id");--> statement-breakpoint
ALTER TABLE "grammar_choice_options" ADD CONSTRAINT "grammar_choice_options_question_id_grammar_questions_id_fkey" FOREIGN KEY ("question_id") REFERENCES "grammar_questions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "grammar_points" ADD CONSTRAINT "grammar_points_stage_id_grammar_stages_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "grammar_stages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "grammar_questions" ADD CONSTRAINT "grammar_questions_stage_id_grammar_stages_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "grammar_stages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "grammar_questions" ADD CONSTRAINT "grammar_questions_grammar_point_id_grammar_points_id_fkey" FOREIGN KEY ("grammar_point_id") REFERENCES "grammar_points"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "grammar_reorder_items" ADD CONSTRAINT "grammar_reorder_items_question_id_grammar_questions_id_fkey" FOREIGN KEY ("question_id") REFERENCES "grammar_questions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "grammar_rewrite_answers" ADD CONSTRAINT "grammar_rewrite_answers_question_id_grammar_questions_id_fkey" FOREIGN KEY ("question_id") REFERENCES "grammar_questions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "grammar_stages" ADD CONSTRAINT "grammar_stages_topic_id_grammar_topics_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "grammar_topics"("id") ON DELETE CASCADE;