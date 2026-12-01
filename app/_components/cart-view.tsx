"use client";

import Link from "next/link";
import { formatPrice, getProduct } from "../_lib/catalog";
import { useCart } from "../_lib/cart";
import { LampGlyph } from "./lamp-glyph";

export function CartView() {
  const lines = useCart((state) => state.lines);
  const setQuantity = useCart((state) => state.setQuantity);
  const remove = useCart((state) => state.remove);

  if (lines.length === 0) {
    return (
      <div className="mt-10 border-t border-line pt-10">
        <p className="text-lg text-ink-soft">Your cart is empty.</p>
        <Link href="/shop" className="mt-6 inline-block bg-ink px-7 py-3.5 text-paper transition-colors hover:bg-accent">
          See the collection
        </Link>
      </div>
    );
  }

  const subtotal = lines.reduce((total, line) => {
    const product = getProduct(line.slug);
    return product ? total + product.priceCents * line.quantity : total;
  }, 0);

  return (
    <div className="mt-10">
      <ul className="border-t border-line">
        {lines.map((line) => {
          const product = getProduct(line.slug);
          if (!product) return null;
          return (
            <li
              key={line.slug}
              className="flex gap-5 border-b border-line py-6"
            >
              <Link
                href={`/product/${product.slug}`}
                className="relative h-24 w-20 shrink-0 overflow-hidden border border-line"
                style={{ background: `radial-gradient(circle at 50% 58%, ${product.color}2e, transparent 62%), var(--paper-deep)` }}
              >
                <LampGlyph
                  variant={product.glyph}
                  stem={product.stem}
                  color={product.color}
                  className="h-full w-full p-2"
                />
              </Link>

              <div className="flex flex-1 flex-col gap-1">
                <div className="flex items-baseline justify-between gap-4">
                  <Link href={`/product/${product.slug}`} className="hover:text-accent">
                    {product.name}
                  </Link>
                  <span className="numeric text-sm">
                    {formatPrice(product.priceCents * line.quantity)}
                  </span>
                </div>
                <p className="text-sm text-ink-soft">{product.finish}</p>

                <div className="mt-3 flex items-center gap-4 text-sm">
                  <div className="flex items-center border border-line">
                    <button
                      type="button"
                      onClick={() => setQuantity(line.slug, line.quantity - 1)}
                      className="numeric px-3 py-1.5 text-ink-soft transition-colors hover:text-ink"
                      aria-label={`Fewer ${product.name}`}
                    >
                      –
                    </button>
                    <span className="numeric w-8 text-center">{line.quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity(line.slug, line.quantity + 1)}
                      className="numeric px-3 py-1.5 text-ink-soft transition-colors hover:text-ink"
                      aria-label={`More ${product.name}`}
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(line.slug)}
                    className="text-ink-soft transition-colors hover:text-ink"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-8 flex items-baseline justify-between border-b border-line pb-6 text-lg">
        <span>Subtotal</span>
        <span className="numeric">{formatPrice(subtotal)}</span>
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        Shipping and tax are calculated at checkout. Every piece is packed by
        hand and leaves Porto within three working days.
      </p>

      <button
        type="button"
        disabled
        className="mt-8 w-full cursor-not-allowed bg-paper-deep px-7 py-4 text-base font-medium text-ink-soft"
      >
        Checkout
      </button>
      <p className="mt-3 text-sm text-ink-soft">
        Checkout is not connected to a payment provider yet, so orders cannot be
        placed from this build. The cart is kept in this tab only.
      </p>
    </div>
  );
}
