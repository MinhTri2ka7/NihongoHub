CREATE TABLE "grammar_point_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"grammar_point_id" uuid NOT NULL,
	"title" text NOT NULL,
	"section_order" integer NOT NULL,
	"theory_content" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "grammar_point_sections_order_check" CHECK ("section_order" > 0),
	CONSTRAINT "grammar_point_sections_content_array_check" CHECK (jsonb_typeof("theory_content") = 'array')
);
--> statement-breakpoint
ALTER TABLE "grammar_questions" ADD COLUMN "section_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "grammar_point_sections_point_order_unique" ON "grammar_point_sections" ("grammar_point_id","section_order");--> statement-breakpoint
CREATE INDEX "grammar_point_sections_point_order_idx" ON "grammar_point_sections" ("grammar_point_id","section_order","id");--> statement-breakpoint
CREATE INDEX "grammar_questions_section_order_idx" ON "grammar_questions" ("section_id","question_order","id");--> statement-breakpoint
ALTER TABLE "grammar_point_sections" ADD CONSTRAINT "grammar_point_sections_grammar_point_id_grammar_points_id_fkey" FOREIGN KEY ("grammar_point_id") REFERENCES "grammar_points"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "grammar_questions" ADD CONSTRAINT "grammar_questions_section_id_grammar_point_sections_id_fkey" FOREIGN KEY ("section_id") REFERENCES "grammar_point_sections"("id") ON DELETE SET NULL;