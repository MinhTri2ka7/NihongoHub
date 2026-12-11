ALTER TABLE "grammar_topics" ADD COLUMN "category" text DEFAULT 'Chưa phân loại' NOT NULL;--> statement-breakpoint
UPDATE "grammar_topics" SET "category" = CASE "slug"
  WHEN 'ngu-phap-n5-cau-co-ban' THEN 'Câu cơ bản'
  WHEN 'ngu-phap-n5-dong-tu-the' THEN 'Động từ'
  ELSE "category"
END;--> statement-breakpoint
CREATE INDEX "grammar_topics_category_order_idx" ON "grammar_topics" ("category","order_index","id");
