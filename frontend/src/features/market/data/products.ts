import type { MarketCategory } from '../types/market.ts';

export const categoryLabels: Record<MarketCategory, string> = {
  ebook: 'Sách điện tử',
  document: 'Tài liệu PDF',
  exam: 'Bộ đề JLPT',
};

export function formatMarketPrice(priceVnd: number) {
  return `${new Intl.NumberFormat('vi-VN').format(priceVnd)}đ`;
}
