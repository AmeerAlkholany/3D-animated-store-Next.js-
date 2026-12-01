import Link from "next/link";
import { formatPrice, type Product } from "../_lib/catalog";
import { LampGlyph } from "./lamp-glyph";

export function ProductCard({ product }: { product: Product }) {
  return (
    <Link href={`/product/${product.slug}`} className="group flex flex-col gap-4">
      <div
        className="relative aspect-[4/5] overflow-hidden border border-line"
        style={{
          background: `radial-gradient(circle at 50% 58%, ${product.color}2e, transparent 62%), var(--paper-deep)`,
        }}
      >
        <LampGlyph
          variant={product.glyph}
          stem={product.stem}
          color={product.color}
          className="absolute inset-0 h-full w-full p-8 transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      </div>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-[0.95rem] tracking-tight">{product.name}</h3>
        <span className="numeric text-sm text-ink-soft">
          {formatPrice(product.priceCents)}
        </span>
      </div>
      <p className="-mt-2 text-sm text-ink-soft">{product.finish}</p>
    </Link>
  );
}
