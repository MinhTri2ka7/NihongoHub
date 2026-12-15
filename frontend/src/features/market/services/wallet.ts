"use client";

import { getProtectedApiClient } from "@/features/auth/services/auth-client";
import type {
  WalletSummary,
  WalletTopup,
  WalletTopupStatusResult,
  WalletTransaction,
} from "../types/wallet";

function isTransaction(value: unknown): value is WalletTransaction {
  if (!value || typeof value !== "object") return false;
  const transaction = value as Record<string, unknown>;
  return (
    typeof transaction.id === "string" &&
    (transaction.type === "CREDIT" || transaction.type === "DEBIT") &&
    Number.isInteger(transaction.amountVnd) &&
    Number(transaction.amountVnd) > 0 &&
    Number.isInteger(transaction.balanceAfterVnd) &&
    Number(transaction.balanceAfterVnd) >= 0 &&
    typeof transaction.createdAt === "string"
  );
}

function isWalletSummary(value: unknown): value is WalletSummary {
  if (!value || typeof value !== "object") return false;
  const wallet = value as Record<string, unknown>;
  return (
    Number.isInteger(wallet.balanceVnd) &&
    Number(wallet.balanceVnd) >= 0 &&
    Array.isArray(wallet.transactions) &&
    wallet.transactions.every(isTransaction)
  );
}

function isVietQrUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "vietqr.app";
  } catch {
    return false;
  }
}

function isTopup(value: unknown): value is WalletTopup {
  if (!value || typeof value !== "object") return false;
  const topup = value as Record<string, unknown>;
  return (
    typeof topup.id === "string" &&
    Number.isInteger(topup.amountVnd) &&
    Number(topup.amountVnd) > 0 &&
    typeof topup.paymentCode === "string" &&
    ["PENDING", "PAID", "REVIEW_REQUIRED"].includes(String(topup.status)) &&
    isVietQrUrl(topup.qrImageUrl) &&
    typeof topup.createdAt === "string"
  );
}

function isTopupStatus(value: unknown): value is WalletTopupStatusResult {
  if (!value || typeof value !== "object") return false;
  const topup = value as Record<string, unknown>;
  return (
    typeof topup.id === "string" &&
    Number.isInteger(topup.amountVnd) &&
    Number(topup.amountVnd) > 0 &&
    ["PENDING", "PAID", "REVIEW_REQUIRED"].includes(String(topup.status)) &&
    Number.isInteger(topup.balanceVnd) &&
    Number(topup.balanceVnd) >= 0 &&
    (topup.paidAt === null || typeof topup.paidAt === "string")
  );
}

export async function getWallet(): Promise<WalletSummary> {
  const response = await getProtectedApiClient().get<unknown>("/wallet");
  if (!isWalletSummary(response.data)) throw new Error("WALLET_RESPONSE_INVALID");
  return response.data;
}

export async function createWalletTopup(amountVnd: number): Promise<WalletTopup> {
  const response = await getProtectedApiClient().post<unknown>("/wallet/top-ups", {
    amountVnd,
  });
  if (!isTopup(response.data)) throw new Error("WALLET_TOPUP_RESPONSE_INVALID");
  return response.data;
}

export async function getWalletTopupStatus(
  topupId: string,
): Promise<WalletTopupStatusResult> {
  const response = await getProtectedApiClient().get<unknown>(
    `/wallet/top-ups/${encodeURIComponent(topupId)}`,
  );
  if (!isTopupStatus(response.data)) {
    throw new Error("WALLET_TOPUP_STATUS_INVALID");
  }
  return response.data;
}
