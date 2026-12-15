CREATE TABLE "user_wallets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"balance_vnd" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_wallets_balance_check" CHECK ("balance_vnd" >= 0)
);
--> statement-breakpoint
CREATE TABLE "wallet_payment_events" (
	"sepay_transaction_id" text PRIMARY KEY,
	"topup_id" uuid,
	"outcome" text NOT NULL,
	"amount_vnd" integer NOT NULL,
	"payment_code" text,
	"reference_code" text,
	"transfer_type" text NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_payment_events_outcome_check" CHECK ("outcome" IN ('CREDITED', 'UNMATCHED', 'REVIEW_REQUIRED', 'IGNORED')),
	CONSTRAINT "wallet_payment_events_amount_check" CHECK ("amount_vnd" >= 0)
);
--> statement-breakpoint
CREATE TABLE "wallet_topups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"amount_vnd" integer NOT NULL,
	"payment_code" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	CONSTRAINT "wallet_topups_amount_check" CHECK ("amount_vnd" > 0),
	CONSTRAINT "wallet_topups_status_check" CHECK ("status" IN ('PENDING', 'PAID', 'REVIEW_REQUIRED')),
	CONSTRAINT "wallet_topups_paid_at_check" CHECK (("status" = 'PAID' AND "paid_at" IS NOT NULL) OR ("status" <> 'PAID' AND "paid_at" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "wallet_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"amount_vnd" integer NOT NULL,
	"balance_after_vnd" integer NOT NULL,
	"topup_id" uuid,
	"market_order_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_transactions_type_check" CHECK ("type" IN ('CREDIT', 'DEBIT')),
	CONSTRAINT "wallet_transactions_amount_check" CHECK ("amount_vnd" > 0),
	CONSTRAINT "wallet_transactions_balance_check" CHECK ("balance_after_vnd" >= 0),
	CONSTRAINT "wallet_transactions_reference_check" CHECK (("topup_id" IS NOT NULL AND "market_order_id" IS NULL AND "type" = 'CREDIT') OR ("topup_id" IS NULL AND "market_order_id" IS NOT NULL AND "type" = 'DEBIT'))
);
--> statement-breakpoint
ALTER TABLE "market_orders" ADD COLUMN "payment_method" text DEFAULT 'BANK_TRANSFER' NOT NULL;--> statement-breakpoint
ALTER TABLE "market_orders" ALTER COLUMN "payment_code" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "market_orders" ALTER COLUMN "expires_at" DROP NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "user_wallets_user_unique" ON "user_wallets" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "wallet_topups_payment_code_unique" ON "wallet_topups" ("payment_code");--> statement-breakpoint
CREATE INDEX "wallet_topups_user_created_idx" ON "wallet_topups" ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "wallet_transactions_user_created_idx" ON "wallet_transactions" ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "wallet_transactions_topup_unique" ON "wallet_transactions" ("topup_id") WHERE "topup_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "wallet_transactions_order_unique" ON "wallet_transactions" ("market_order_id") WHERE "market_order_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "user_wallets" ADD CONSTRAINT "user_wallets_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "wallet_payment_events" ADD CONSTRAINT "wallet_payment_events_topup_id_wallet_topups_id_fkey" FOREIGN KEY ("topup_id") REFERENCES "wallet_topups"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "wallet_topups" ADD CONSTRAINT "wallet_topups_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_topup_id_wallet_topups_id_fkey" FOREIGN KEY ("topup_id") REFERENCES "wallet_topups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_market_order_id_market_orders_id_fkey" FOREIGN KEY ("market_order_id") REFERENCES "market_orders"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "market_orders" ADD CONSTRAINT "market_orders_payment_method_check" CHECK ("payment_method" IN ('BANK_TRANSFER', 'WALLET'));--> statement-breakpoint
ALTER TABLE "market_orders" ADD CONSTRAINT "market_orders_payment_details_check" CHECK (("payment_method" = 'BANK_TRANSFER' AND "payment_code" IS NOT NULL) OR ("payment_method" = 'WALLET' AND "payment_code" IS NULL AND "expires_at" IS NULL));