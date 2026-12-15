export type MarketCategory = "ebook" | "document" | "exam";

export interface MarketProduct {
  id: string;
  slug: string;
  title: string;
  japaneseTitle: string;
  category: MarketCategory;
  level: "N5" | "N4" | "N3" | "N2" | "N1";
  pages: number;
  priceVnd: number;
  stockQuantity: number;
  description: string;
  contents: readonly string[];
  coverImagePath: string | null;
}

export type MarketOrderStatus =
  "PENDING_PAYMENT" | "EXPIRED" | "PAID" | "CANCELLED";

export interface MarketOrderItem {
  productId: string;
  productTitle: string;
  bookUrl: string | null;
  bookFileId?: string | null;
  quantity: number;
  unitPriceVnd: number;
  lineTotalVnd: number;
}

export interface MarketPurchase {
  productId: string;
  productTitle: string;
  bookUrl: string | null;
  bookFileId?: string | null;
  purchasedAt: string | null;
}

export interface MarketOrder {
  id: string;
  items: MarketOrderItem[];
  totalAmountVnd: number;
  paymentCode: string | null;
  paymentMethod: "BANK_TRANSFER" | "WALLET";
  status: MarketOrderStatus;
  expiresAt: string | null;
  paidAt: string | null;
  balanceAfterVnd: number | null;
}
