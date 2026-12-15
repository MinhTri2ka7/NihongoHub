CREATE TABLE "market_order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"order_id" uuid NOT NULL,
	"product_id" text NOT NULL,
	"product_title" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price_vnd" integer NOT NULL,
	"line_total_vnd" integer NOT NULL,
	CONSTRAINT "market_order_items_quantity_check" CHECK ("quantity" BETWEEN 1 AND 99),
	CONSTRAINT "market_order_items_unit_price_check" CHECK ("unit_price_vnd" >= 0),
	CONSTRAINT "market_order_items_line_total_check" CHECK ("line_total_vnd" = "quantity" * "unit_price_vnd")
);
--> statement-breakpoint
CREATE TABLE "market_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"payment_code" text NOT NULL,
	"total_amount_vnd" integer NOT NULL,
	"status" text DEFAULT 'PENDING_PAYMENT' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	CONSTRAINT "market_orders_total_amount_check" CHECK ("total_amount_vnd" > 0),
	CONSTRAINT "market_orders_status_check" CHECK ("status" IN ('PENDING_PAYMENT', 'PAID', 'EXPIRED', 'CANCELLED')),
	CONSTRAINT "market_orders_paid_at_check" CHECK (("status" = 'PAID' AND "paid_at" IS NOT NULL) OR ("status" <> 'PAID' AND "paid_at" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "market_order_items_order_product_unique" ON "market_order_items" ("order_id","product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "market_orders_payment_code_unique" ON "market_orders" ("payment_code");--> statement-breakpoint
CREATE INDEX "market_orders_user_created_idx" ON "market_orders" ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "market_orders_pending_expiry_idx" ON "market_orders" ("expires_at") WHERE "status" = 'PENDING_PAYMENT';--> statement-breakpoint
ALTER TABLE "market_order_items" ADD CONSTRAINT "market_order_items_order_id_market_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "market_orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "market_order_items" ADD CONSTRAINT "market_order_items_product_id_market_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "market_products"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "market_orders" ADD CONSTRAINT "market_orders_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;