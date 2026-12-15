CREATE TABLE "market_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"actor_id" uuid NOT NULL,
	"action" text NOT NULL,
	"product_id" text NOT NULL,
	"product_title" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "market_image_uploads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"created_by" uuid NOT NULL,
	"product_id" text,
	"object_key" text NOT NULL,
	"final_object_key" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_image_uploads_status_check" CHECK ("status" IN ('PENDING','READY','REJECTED','EXPIRED')),
	CONSTRAINT "market_image_uploads_size_check" CHECK ("size_bytes" > 0 AND "size_bytes" <= 5242880),
	CONSTRAINT "market_image_uploads_type_check" CHECK ("content_type" IN ('image/jpeg','image/png','image/webp'))
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "role" text DEFAULT 'user' NOT NULL;--> statement-breakpoint
CREATE INDEX "market_audit_logs_created_idx" ON "market_audit_logs" ("created_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "market_image_uploads_key_unique" ON "market_image_uploads" ("object_key");--> statement-breakpoint
CREATE UNIQUE INDEX "market_image_uploads_final_key_unique" ON "market_image_uploads" ("final_object_key");--> statement-breakpoint
CREATE INDEX "market_image_uploads_cleanup_idx" ON "market_image_uploads" ("status","expires_at");--> statement-breakpoint
CREATE INDEX "market_orders_admin_created_idx" ON "market_orders" ("created_at","id");--> statement-breakpoint
CREATE INDEX "market_products_admin_created_idx" ON "market_products" ("created_at","id");--> statement-breakpoint
ALTER TABLE "market_audit_logs" ADD CONSTRAINT "market_audit_logs_actor_id_users_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "market_image_uploads" ADD CONSTRAINT "market_image_uploads_created_by_users_id_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "market_image_uploads" ADD CONSTRAINT "market_image_uploads_product_id_market_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "market_products"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_check" CHECK ("role" IN ('user', 'admin'));