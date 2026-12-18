import "server-only";
import { getBrowserApiUrl } from "@/config/api";
import type { MarketProduct } from "../types/market";

interface CatalogResponse {
  items: MarketProduct[];
}

function isProduct(value: unknown): value is MarketProduct {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.slug === "string" &&
    typeof item.title === "string" &&
    typeof item.japaneseTitle === "string" &&
    ["ebook", "document", "exam"].includes(String(item.category)) &&
    ["N1", "N2", "N3", "N4", "N5"].includes(String(item.level)) &&
    typeof item.pages === "number" &&
    typeof item.priceVnd === "number" &&
    Number.isInteger(item.stockQuantity) &&
    Number(item.stockQuantity) >= 0 &&
    typeof item.description === "string" &&
    Array.isArray(item.contents) &&
    item.contents.every((content) => typeof content === "string") &&
    (typeof item.coverImagePath === "string" || item.coverImagePath === null)
  );
}

function toAbsoluteCoverPath(product: MarketProduct, apiUrl: string) {
  return {
    ...product,
    coverImagePath: product.coverImagePath
      ? new URL(product.coverImagePath, apiUrl).toString()
      : null,
  };
}

export async function getMarketProducts(): Promise<MarketProduct[]> {
  const apiUrl = getBrowserApiUrl();
  const response = await fetch(`${apiUrl}/market/products`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("MARKET_CATALOG_UNAVAILABLE");

  const body: unknown = await response.json();
  if (
    !body ||
    typeof body !== "object" ||
    !Array.isArray((body as CatalogResponse).items) ||
    !(body as CatalogResponse).items.every(isProduct)
  ) {
    throw new Error("MARKET_CATALOG_INVALID");
  }
  return (body as CatalogResponse).items.map((product) =>
    toAbsoluteCoverPath(product, apiUrl),
  );
}

export async function getMarketProduct(
  slug: string,
): Promise<MarketProduct | null> {
  const apiUrl = getBrowserApiUrl();
  const response = await fetch(
    `${apiUrl}/market/products/${encodeURIComponent(slug)}`,
    { cache: "no-store", headers: { Accept: "application/json" } },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("MARKET_PRODUCT_UNAVAILABLE");

  const product: unknown = await response.json();
  if (!isProduct(product)) throw new Error("MARKET_PRODUCT_INVALID");
  return toAbsoluteCoverPath(product, apiUrl);
}
