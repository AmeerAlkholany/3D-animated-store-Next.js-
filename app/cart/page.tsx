import type { Metadata } from "next";
import { CartView } from "../_components/cart-view";

export const metadata: Metadata = { title: "Your cart" };

export default function CartPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-16 lg:py-24">
      <h1 className="display text-4xl sm:text-5xl">Your cart</h1>
      <CartView />
    </div>
  );
}
