"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { AdminProduct } from "../schemas/admin.schema";
import { readAdminImage } from "../services/admin-api";
import styles from "../admin.module.css";

export function AdminProductCover({ product }: { product: AdminProduct }) {
  const [image, setImage] = useState<{ key: string; src: string } | null>(null);
  const key = `${product.id}:${product.coverImageId}:${product.updatedAt}`;
  useEffect(() => {
    if (!product.coverImageId) return;
    const controller = new AbortController();
    let url = "";
    void readAdminImage(
      `/admin/market/products/${encodeURIComponent(product.id)}/cover`,
      controller.signal,
    )
      .then((blob) => {
        if (!controller.signal.aborted) {
          url = URL.createObjectURL(blob);
          setImage({ key, src: url });
        }
      })
      .catch(() => {});
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [product.id, product.coverImageId, product.updatedAt, key]);
  return image?.key === key ? (
    <Image
      unoptimized
      width={52}
      height={70}
      className={styles.cover}
      src={image.src}
      alt=""
    />
  ) : (
    <span className={styles.coverFallback} aria-hidden="true">
      {product.level}
      <small>日本語</small>
    </span>
  );
}
