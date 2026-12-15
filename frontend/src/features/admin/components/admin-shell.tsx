"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LearningIcon } from "@/components/ui/learning-icon";
import { Mascot } from "@/components/shared/mascot";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { LogoutButton } from "@/features/auth/components/logout-controls";
import styles from "../admin.module.css";

const navigation = [
  { href: "/admin", label: "Tổng quan", icon: "overview" },
  { href: "/admin/quizzes", label: "Quiz", icon: "quizzes" },
  { href: "/admin/vocabulary", label: "Từ vựng", icon: "vocabulary" },
  { href: "/admin/grammar", label: "Ngữ pháp", icon: "grammar" },
  { href: "/admin/products", label: "Sản phẩm", icon: "lessons" },
  { href: "/admin/orders", label: "Đơn hàng", icon: "cart" },
  { href: "/admin/wallet", label: "Ví & giao dịch", icon: "wallet" },
  { href: "/admin/audit", label: "Nhật ký", icon: "vocabulary" },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (auth.status === "unauthenticated") router.replace("/login");
  }, [auth.status, router]);
  if (auth.status !== "authenticated")
    return (
      <main id="main-content" className={styles.access} aria-busy="true">
        <h1>Đang kiểm tra phiên đăng nhập…</h1>
        {auth.status === "profile-pending" && (
          <>
            <button type="button" onClick={() => void auth.retryProfile()}>
              Thử tải lại hồ sơ
            </button>
            <LogoutButton />
          </>
        )}
      </main>
    );
  if (auth.user?.role !== "admin")
    return (
      <main id="main-content" className={styles.access}>
        <h1>Bạn chưa có quyền quản trị</h1>
        <p>Trang này dành cho tài khoản admin.</p>
        <Link href="/">Về trang học</Link>
        <LogoutButton />
      </main>
    );
  const active = navigation.find((item) => item.href === path);
  return (
    <div className={styles.app}>
      <aside className={styles.sidebar}>
        <Link href="/admin" className={styles.brand}>
          <Mascot size={44} />
          <span>
            NihongoHub<small>QUẢN TRỊ</small>
          </span>
        </Link>
        <nav aria-label="Quản trị NihongoHub" className={styles.nav}>
          {navigation.map((item) => (
            <Link
              href={item.href}
              key={item.href}
              aria-current={path === item.href ? "page" : undefined}
            >
              <LearningIcon name={item.icon} />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className={styles.account}>
          <Link href="/">↗ Về trang học</Link>
          <strong title={auth.user.email}>{auth.user.email}</strong>
          <span>Quản trị viên</span>
          <LogoutButton showAdminLink={false} />
        </div>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <span>
            <LearningIcon name="overview" /> NihongoHub{" "}
            <span aria-hidden="true">/</span>{" "}
            <strong>{active?.label ?? "Quản trị"}</strong>
          </span>
          <div className={styles.topbarActions}>
            <Link href="/market" className={styles.outline}>
              ↗ Xem cửa hàng
            </Link>
            <span className={styles.mobileLogout}>
              <LogoutButton showAdminLink={false} />
            </span>
          </div>
        </header>
        <main id="main-content" className={styles.content}>
          {children}
        </main>
      </div>
    </div>
  );
}
