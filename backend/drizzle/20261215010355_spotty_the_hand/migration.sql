CREATE TABLE "market_book_download_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "market_book_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"created_by" uuid NOT NULL,
	"attached_product_id" text,
	"file_name" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"fingerprint" text NOT NULL,
	"object_key" text NOT NULL,
	"multipart_id" text,
	"part_size" integer NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"operation_token" uuid,
	"lease_until" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_book_files_status_check" CHECK ("status" IN ('PENDING','COMPLETING','ABORTING','READY','ABORTED','REJECTED','EXPIRED')),
	CONSTRAINT "market_book_files_size_check" CHECK ("size_bytes" > 0 AND "size_bytes" <= 10737418240),
	CONSTRAINT "market_book_files_part_size_check" CHECK ("part_size" = 33554432),
	CONSTRAINT "market_book_files_type_check" CHECK ("content_type" IN ('application/pdf','application/epub+zip','application/zip'))
);
--> statement-breakpoint
ALTER TABLE "market_order_items" ADD COLUMN "book_file_id" uuid;--> statement-breakpoint
ALTER TABLE "market_products" ADD COLUMN "book_source" text DEFAULT 'url' NOT NULL;--> statement-breakpoint
ALTER TABLE "market_products" ADD COLUMN "book_file_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "market_book_download_token_unique" ON "market_book_download_sessions" ("token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "market_book_download_owner_file_unique" ON "market_book_download_sessions" ("user_id","file_id");--> statement-breakpoint
CREATE INDEX "market_book_download_expiry_idx" ON "market_book_download_sessions" ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "market_book_files_key_unique" ON "market_book_files" ("object_key");--> statement-breakpoint
CREATE INDEX "market_book_files_owner_status_idx" ON "market_book_files" ("created_by","status","created_at");--> statement-breakpoint
ALTER TABLE "market_book_download_sessions" ADD CONSTRAINT "market_book_download_sessions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "market_book_download_sessions" ADD CONSTRAINT "market_book_download_sessions_file_id_market_book_files_id_fkey" FOREIGN KEY ("file_id") REFERENCES "market_book_files"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "market_book_files" ADD CONSTRAINT "market_book_files_created_by_users_id_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "market_order_items" ADD CONSTRAINT "market_order_items_book_file_id_market_book_files_id_fkey" FOREIGN KEY ("book_file_id") REFERENCES "market_book_files"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "market_products" ADD CONSTRAINT "market_products_book_file_id_market_book_files_id_fkey" FOREIGN KEY ("book_file_id") REFERENCES "market_book_files"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "market_order_items" ADD CONSTRAINT "market_order_items_book_source_check" CHECK ("book_url" IS NULL OR "book_file_id" IS NULL);--> statement-breakpoint
ALTER TABLE "market_products" ADD CONSTRAINT "market_products_book_source_check" CHECK (("book_source" = 'url' AND "book_file_id" IS NULL) OR ("book_source" = 'file' AND "book_url" IS NULL AND "book_file_id" IS NOT NULL));