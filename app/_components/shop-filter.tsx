"use client";

import { useState } from "react";
import { categories, products } from "../_lib/catalog";
import { ProductCard } from "./product-card";

export function ShopFilter() {
  const [active, setActive] = useState<string>("all");
  const list =
    active === "all"
      ? products
      : products.filter((product) => product.category === active);

  return (
    <>
      <nav
        aria-label="Filter by piece type"
        className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-b border-line pb-5 text-sm"
      >
        {categories.map((item) => {
          const isActive = item.id === active;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActive(item.id)}
              aria-pressed={isActive}
              className={`transition-colors hover:text-ink ${
                isActive
                  ? "text-ink underline decoration-1 underline-offset-4"
                  : "text-ink-soft"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {list.length === 0 ? (
        <p className="mt-16 text-lg text-ink-soft">
          Nothing in this category yet.
        </p>
      ) : (
        <div className="mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      )}
    </>
  );
}
