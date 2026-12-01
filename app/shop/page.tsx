import type { Metadata } from "next";
import { ShopFilter } from "../_components/shop-filter";

export const metadata: Metadata = {
  title: "Shop",
  description: "All eight Vesper lighting pieces.",
};

export default function ShopPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-14">
      <header className="flex flex-col gap-4">
        <h1 className="display text-4xl sm:text-5xl">The collection</h1>
        <p className="max-w-[52ch] leading-7 text-ink-soft">
          Eight pieces, each made to solve one room. Open a piece to turn it
          over and read what it is made of.
        </p>
      </header>

      <ShopFilter />
    </div>
  );
}
