"use client";

import { useRef, useState } from "react";
import { useCart } from "../_lib/cart";
import { formatPrice } from "../_lib/catalog";

export function AddToCart({
  slug,
  priceCents,
}: {
  slug: string;
  priceCents: number;
}) {
  const add = useCart((state) => state.add);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  return (
    <button
      type="button"
      onClick={() => {
        add(slug);
        setAdded(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setAdded(false), 1800);
      }}
      className="numeric w-full bg-ink px-7 py-4 text-base font-medium text-paper transition-colors hover:bg-accent"
      aria-live="polite"
    >
      {added ? "Added to your cart" : `Add to cart — ${formatPrice(priceCents)}`}
    </button>
  );
}
