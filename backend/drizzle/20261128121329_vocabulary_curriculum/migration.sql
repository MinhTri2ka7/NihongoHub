DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM "vocabulary_sets" LIMIT 1)
		OR EXISTS (SELECT 1 FROM "vocabulary_words" LIMIT 1)
		OR EXISTS (SELECT 1 FROM "user_word_progress" LIMIT 1) THEN
		RAISE EXCEPTION 'Vocabulary tables contain data; migrate existing records before changing the model';
	END IF;
END $$;
--> statement-breakpoint
CREATE TABLE "lesson_words" (
	"lesson_id" uuid,
	"word_id" uuid,
	"order_index" integer NOT NULL,
	CONSTRAINT "lesson_words_pkey" PRIMARY KEY("lesson_id","word_id"),
	CONSTRAINT "lesson_words_order_check" CHECK ("order_index" BETWEEN 1 AND 10)
);
--> statement-breakpoint
CREATE TABLE "user_lesson_progress" (
	"user_id" uuid,
	"lesson_id" uuid,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_lesson_progress_pkey" PRIMARY KEY("user_id","lesson_id"),
	CONSTRAINT "user_lesson_progress_status_check" CHECK ("status" IN ('in_progress', 'completed')),
	CONSTRAINT "user_lesson_progress_completed_at_check" CHECK (("status" = 'completed' AND "completed_at" IS NOT NULL) OR ("status" = 'in_progress' AND "completed_at" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "vocabulary_lessons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"topic_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"level" text NOT NULL,
	"order_index" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vocabulary_lessons_level_check" CHECK ("level" IN ('N1', 'N2', 'N3', 'N4', 'N5'))
);
--> statement-breakpoint
CREATE TABLE "vocabulary_topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"order_index" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "vocabulary_words" DROP CONSTRAINT "vocabulary_words_set_id_vocabulary_sets_id_fkey";--> statement-breakpoint
DROP TABLE "vocabulary_sets";--> statement-breakpoint
DROP INDEX "vocabulary_words_set_created_idx";--> statement-breakpoint
ALTER TABLE "vocabulary_words" ADD COLUMN "level" text NOT NULL;--> statement-breakpoint
ALTER TABLE "vocabulary_words" DROP COLUMN "set_id";--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_words_lesson_order_unique" ON "lesson_words" ("lesson_id","order_index");--> statement-breakpoint
CREATE INDEX "user_lesson_progress_user_status_idx" ON "user_lesson_progress" ("user_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "vocabulary_lessons_topic_order_unique" ON "vocabulary_lessons" ("topic_id","order_index");--> statement-breakpoint
CREATE INDEX "vocabulary_lessons_topic_level_order_idx" ON "vocabulary_lessons" ("topic_id","level","order_index");--> statement-breakpoint
CREATE UNIQUE INDEX "vocabulary_topics_slug_unique" ON "vocabulary_topics" ("slug");--> statement-breakpoint
CREATE INDEX "vocabulary_topics_order_idx" ON "vocabulary_topics" ("order_index","id");--> statement-breakpoint
CREATE INDEX "vocabulary_words_level_idx" ON "vocabulary_words" ("level","id");--> statement-breakpoint
ALTER TABLE "lesson_words" ADD CONSTRAINT "lesson_words_lesson_id_vocabulary_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "vocabulary_lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_words" ADD CONSTRAINT "lesson_words_word_id_vocabulary_words_id_fkey" FOREIGN KEY ("word_id") REFERENCES "vocabulary_words"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_lesson_progress" ADD CONSTRAINT "user_lesson_progress_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_lesson_progress" ADD CONSTRAINT "user_lesson_progress_lesson_id_vocabulary_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "vocabulary_lessons"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "vocabulary_lessons" ADD CONSTRAINT "vocabulary_lessons_topic_id_vocabulary_topics_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "vocabulary_topics"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "vocabulary_words" ADD CONSTRAINT "vocabulary_words_level_check" CHECK ("level" IN ('N1', 'N2', 'N3', 'N4', 'N5'));
--> statement-breakpoint
INSERT INTO "vocabulary_topics" ("slug", "name", "description", "order_index") VALUES
	('greetings', 'Chào hỏi cơ bản', 'Những câu chào hỏi và làm quen thường gặp', 1),
	('family', 'Gia đình và quan hệ', 'Thành viên gia đình và cách xưng hô', 2),
	('food', 'Đồ ăn và nhà hàng', 'Món ăn và gọi món thường gặp', 3),
	('school', 'Trường học', 'Đồ dùng và hoạt động trong lớp', 4),
	('time', 'Thời gian và ngày tháng', 'Ngày, giờ và lịch hẹn', 5);
--> statement-breakpoint
INSERT INTO "vocabulary_lessons" ("topic_id", "title", "level", "order_index")
SELECT "id", lesson."title", lesson."level", lesson."order_index"
FROM "vocabulary_topics" AS topic
JOIN (VALUES
	('greetings', 'Chào hỏi đầu tiên', 'N5', 1),
	('greetings', 'Làm quen và giới thiệu', 'N5', 2),
	('family', 'Người thân trong nhà', 'N5', 1),
	('family', 'Nói về gia đình', 'N5', 2),
	('food', 'Món ăn quen thuộc', 'N5', 1),
	('food', 'Gọi món ở nhà hàng', 'N5', 2),
	('school', 'Đồ dùng học tập', 'N4', 1),
	('school', 'Hoạt động ở trường', 'N4', 2),
	('time', 'Giờ và buổi trong ngày', 'N5', 1),
	('time', 'Ngày tháng và lịch hẹn', 'N5', 2)
) AS lesson("topic_slug", "title", "level", "order_index")
	ON lesson."topic_slug" = topic."slug";
