UPDATE "market_products" SET "stock_quantity" = 100
WHERE "stock_quantity" IS NULL
  AND "id" IN ('vocabulary-n5', 'grammar-n4', 'jlpt-n3', 'reading-n5', 'kanji-n4', 'jlpt-n2');--> statement-breakpoint
UPDATE "market_products" SET "stock_quantity" = 0 WHERE "stock_quantity" IS NULL;--> statement-breakpoint
ALTER TABLE "market_products" ALTER COLUMN "stock_quantity" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "market_products" ALTER COLUMN "stock_quantity" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "market_products" DROP CONSTRAINT "market_products_stock_quantity_check", ADD CONSTRAINT "market_products_stock_quantity_check" CHECK ("stock_quantity" >= 0);
