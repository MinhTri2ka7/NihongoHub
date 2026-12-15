CREATE TABLE "market_product_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"product_id" text NOT NULL,
	"object_key" text NOT NULL,
	"alt_text" text NOT NULL,
	"display_order" integer NOT NULL,
	"is_cover" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_product_images_key_check" CHECK (length(trim("object_key")) > 0),
	CONSTRAINT "market_product_images_order_check" CHECK ("display_order" > 0)
);
--> statement-breakpoint
CREATE TABLE "market_products" (
	"id" text PRIMARY KEY,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"japanese_title" text NOT NULL,
	"category" text NOT NULL,
	"level" text NOT NULL,
	"pages" integer NOT NULL,
	"price_vnd" integer NOT NULL,
	"description" text NOT NULL,
	"contents" jsonb DEFAULT '[]' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_products_category_check" CHECK ("category" IN ('ebook', 'document', 'exam')),
	CONSTRAINT "market_products_level_check" CHECK ("level" IN ('N1', 'N2', 'N3', 'N4', 'N5')),
	CONSTRAINT "market_products_pages_check" CHECK ("pages" > 0),
	CONSTRAINT "market_products_price_check" CHECK ("price_vnd" >= 0),
	CONSTRAINT "market_products_status_check" CHECK ("status" IN ('draft', 'published', 'archived')),
	CONSTRAINT "market_products_contents_array_check" CHECK (jsonb_typeof("contents") = 'array')
);
--> statement-breakpoint
CREATE UNIQUE INDEX "market_product_images_product_order_unique" ON "market_product_images" ("product_id","display_order");--> statement-breakpoint
CREATE UNIQUE INDEX "market_product_images_one_cover_unique" ON "market_product_images" ("product_id") WHERE "is_cover" = true;--> statement-breakpoint
CREATE INDEX "market_product_images_product_idx" ON "market_product_images" ("product_id","display_order");--> statement-breakpoint
CREATE UNIQUE INDEX "market_products_slug_unique" ON "market_products" ("slug");--> statement-breakpoint
CREATE INDEX "market_products_published_category_idx" ON "market_products" ("status","category","id");--> statement-breakpoint
ALTER TABLE "market_product_images" ADD CONSTRAINT "market_product_images_product_id_market_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "market_products"("id") ON DELETE RESTRICT;