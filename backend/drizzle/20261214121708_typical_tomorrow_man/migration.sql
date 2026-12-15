DROP INDEX "market_orders_user_idempotency_unique";--> statement-breakpoint
ALTER TABLE "market_orders" DROP COLUMN "idempotency_key";