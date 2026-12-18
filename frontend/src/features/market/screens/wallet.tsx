"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { formatMarketPrice } from "../data/products";
import {
  createWalletTopup,
  getWallet,
  getWalletTopupStatus,
} from "../services/wallet";
import type {
  WalletSummary,
  WalletTopup,
  WalletTopupStatusResult,
} from "../types/wallet";
import styles from "../market.module.css";

export function Wallet() {
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [topup, setTopup] = useState<WalletTopup | null>(null);
  const [topupStatus, setTopupStatus] =
    useState<WalletTopupStatusResult | null>(null);
  const [amount, setAmount] = useState("100000");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWallet = useCallback(async () => {
    setError(null);
    try {
      setWallet(await getWallet());
    } catch {
      setError("Chưa tải được số dư ví. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadWallet(), 0);
    return () => window.clearTimeout(timer);
  }, [loadWallet]);

  useEffect(() => {
    if (!topup || topupStatus?.status === "PAID" || topupStatus?.status === "REVIEW_REQUIRED") return;
    let active = true;
    const timer = window.setInterval(() => {
      void getWalletTopupStatus(topup.id).then((status) => {
        if (!active) return;
        setTopupStatus(status);
        if (status.status === "PAID") void loadWallet();
      }).catch(() => undefined);
    }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [loadWallet, topup, topupStatus?.status]);

  async function submitTopup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedAmount = Number(amount);
    if (!Number.isSafeInteger(parsedAmount) || parsedAmount <= 0) {
      setError("Nhập số tiền hợp lệ lớn hơn 0.");
      return;
    }
    setCreating(true);
    setError(null);
    setTopupStatus(null);
    try {
      setTopup(await createWalletTopup(parsedAmount));
    } catch {
      setError("Chưa tạo được yêu cầu nạp tiền. Vui lòng thử lại.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <section className={styles.walletPage} aria-labelledby="wallet-title">
      <div className={styles.walletHeading}>
        <div>
          <p className={styles.meta}>TÀI KHOẢN CỦA BẠN</p>
          <h2 id="wallet-title">Ví Nihongo</h2>
          <p>Số dư dùng để thanh toán tài liệu trong Chợ Nihongo.</p>
        </div>
      </div>

      {error && <p className={styles.checkoutError} role="alert">{error}</p>}
      <div className={styles.walletLayout}>
        <form className={styles.walletCard} onSubmit={submitTopup}>
          <h3>Nạp tiền vào ví</h3>
          <label htmlFor="wallet-topup-amount">Số tiền muốn nạp</label>
          <div className={styles.walletAmountField}>
            <input
              id="wallet-topup-amount"
              type="number"
              inputMode="numeric"
              min="1000"
              max="2147483647"
              step="1000"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              aria-describedby="wallet-topup-hint"
              required
            />
            <span aria-hidden="true">VND</span>
          </div>
          <p id="wallet-topup-hint" className={styles.walletAmountHint}>
            Số tiền tối thiểu 1.000đ, theo bội số 1.000đ.
          </p>
          <Button type="submit" pending={creating} disabled={loading || creating}>
            Tạo mã QR nạp tiền
          </Button>
          <p className={styles.walletNote}>
            Ví chỉ được cộng sau khi SePay xác nhận giao dịch khớp số tiền và mã chuyển khoản.
          </p>
          {topup && (
            <div className={styles.topupPanel} aria-live="polite">
              <div className={styles.qrFrame}>
                <Image src={topup.qrImageUrl} alt="QR chuyển khoản nạp ví" width={300} height={300} unoptimized />
              </div>
              <dl className={styles.paymentDetails}>
                <div><dt>Số tiền</dt><dd>{formatMarketPrice(topup.amountVnd)}</dd></div>
                <div><dt>Nội dung chuyển khoản</dt><dd className={styles.paymentCode}>{topup.paymentCode}</dd></div>
              </dl>
              <p className={styles.walletTopupState} data-status={topupStatus?.status ?? topup.status}>
                {topupStatus?.status === "PAID"
                  ? "Đã nhận tiền và cộng vào ví"
                  : topupStatus?.status === "REVIEW_REQUIRED"
                    ? "Giao dịch cần được đối soát"
                    : "Đang chờ ngân hàng xác nhận"}
              </p>
            </div>
          )}
        </form>

        <div className={styles.walletSide}>
          <section className={styles.walletBalanceCard} aria-labelledby="wallet-balance-title" aria-live="polite">
            <p>SỐ DƯ HIỆN TẠI</p>
            <h3 id="wallet-balance-title">Ví của tôi</h3>
            <strong>{loading ? "Đang tải…" : formatMarketPrice(wallet?.balanceVnd ?? 0)}</strong>
            <span>Số dư khả dụng để mua tài liệu.</span>
          </section>
          <section className={styles.walletCard} aria-labelledby="wallet-history-title">
            <h3 id="wallet-history-title">Giao dịch gần đây</h3>
            {loading ? (
              <p role="status">Đang tải giao dịch…</p>
            ) : wallet?.transactions.length ? (
              <ul className={styles.walletTransactions}>
                {wallet.transactions.map((transaction) => (
                  <li key={transaction.id}>
                    <div>
                      <strong>{transaction.type === "CREDIT" ? "Nạp tiền" : "Thanh toán đơn hàng"}</strong>
                      <time dateTime={transaction.createdAt}>{new Date(transaction.createdAt).toLocaleString("vi-VN")}</time>
                    </div>
                    <span data-type={transaction.type}>
                      {transaction.type === "CREDIT" ? "+" : "−"}{formatMarketPrice(transaction.amountVnd)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.walletNote}>Chưa có giao dịch nào.</p>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}
