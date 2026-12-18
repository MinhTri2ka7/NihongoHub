export type WalletTransactionType = "CREDIT" | "DEBIT";

export interface WalletTransaction {
  id: string;
  type: WalletTransactionType;
  amountVnd: number;
  balanceAfterVnd: number;
  createdAt: string;
}

export interface WalletSummary {
  balanceVnd: number;
  transactions: WalletTransaction[];
}

export type WalletTopupStatus = "PENDING" | "PAID" | "REVIEW_REQUIRED";

export interface WalletTopup {
  id: string;
  amountVnd: number;
  paymentCode: string;
  status: WalletTopupStatus;
  qrImageUrl: string;
  createdAt: string;
}

export interface WalletTopupStatusResult {
  id: string;
  amountVnd: number;
  status: WalletTopupStatus;
  balanceVnd: number;
  paidAt: string | null;
}
