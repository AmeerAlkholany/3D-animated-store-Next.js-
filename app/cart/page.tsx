import type { Metadata } from "next";
import { CartView } from "../_components/cart-view";

export const metadata: Metadata = {
  title: "Cart",
};

export default function CartPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-14">
      <h1 className="display text-4xl">Your cart</h1>
      <CartView />
    </div>
  );
}
