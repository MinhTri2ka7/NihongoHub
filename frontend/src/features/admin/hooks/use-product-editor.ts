"use client";

import { useEffect, useRef, useState } from "react";
import { saveProductSchema } from "../schemas/admin.schema";
import type { AdminProduct, SaveProduct } from "../schemas/admin.schema";
import { adminError, saveProduct } from "../services/admin-api";
import { useAuthStore } from "@/stores/auth.store";

export function useProductEditor(
  product: AdminProduct | null,
  onSaved: () => void,
) {
  const [values, setValues] = useState<SaveProduct>(() =>
    product
      ? {
          slug: product.slug,
          title: product.title,
          japaneseTitle: product.japaneseTitle,
          category: product.category,
          level: product.level,
          pages: product.pages,
          priceVnd: product.priceVnd,
          stockQuantity: product.stockQuantity,
          description: product.description,
          contents: product.contents,
          bookUrl: product.bookUrl ?? "",
          bookSource: product.bookSource,
          bookFileId: product.bookFileId,
          status: product.status,
          expectedUpdatedAt: product.updatedAt,
        }
      : {
          slug: "",
          title: "",
          japaneseTitle: "",
          category: "ebook",
          level: "N5",
          pages: 1,
          priceVnd: 0,
          stockQuantity: 0,
          description: "",
          contents: [],
          bookUrl: "",
          bookSource: "url",
          bookFileId: null,
          status: "draft",
        },
  );
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function change<K extends keyof SaveProduct>(key: K, value: SaveProduct[K]) {
    setDirty(true);
    setValues((old) => ({ ...old, [key]: value }));
  }
  async function submit(coverImageId?: string) {
    const parsed = saveProductSchema.safeParse({
      ...values,
      ...(coverImageId ? { coverImageId } : {}),
    });
    if (!parsed.success) {
      setError(
        parsed.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join(" · "),
      );
      return;
    }
    if (pending) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    try {
      await saveProduct(product?.id, parsed.data, controller.signal);
      if (!controller.signal.aborted) {
        if (values.bookSource === "file") {
          const userId = useAuthStore.getState().user?.id;
          try {
            if (userId)
              localStorage.removeItem(
                `nihongo.book-upload:${userId}:${product?.id ?? "new"}`,
              );
          } catch {}
        }
        setDirty(false);
        onSaved();
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(adminError(cause));
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return { values, change, dirty, setDirty, pending, error, submit };
}
