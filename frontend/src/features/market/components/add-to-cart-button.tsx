"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LearningIcon } from "@/components/ui/learning-icon";
import { useMarketCart } from "../hooks/use-market-cart";
import { MAX_CART_QUANTITY } from "../services/market-cart";
import styles from "../market.module.css";

export function AddToCartButton({
  productId,
  stockQuantity,
}: {
  productId: string;
  stockQuantity: number;
}) {
  const cart = useMarketCart();
  const router = useRouter();
  const quantity =
    cart.items.find((item) => item.productId === productId)?.quantity ?? 0;

  const outOfStock = stockQuantity <= quantity;

  return (
    <Button
      type="button"
      disabled={!cart.hydrated || quantity >= MAX_CART_QUANTITY || outOfStock}
      onClick={() => {
        cart.add(productId);
        router.push("/market/cart");
      }}
    >
      <LearningIcon name="cart" />
      {outOfStock ? (
        "Hết hàng"
      ) : quantity >= MAX_CART_QUANTITY ? (
        "Tối đa 99"
      ) : (
        <>
          Thêm giỏ hàng <span className={styles.addOne}>+1</span>
        </>
      )}
    </Button>
  );
}
