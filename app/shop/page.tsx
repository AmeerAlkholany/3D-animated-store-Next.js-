import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard } from "../_components/product-card";
import { getCatalogue } from "../_lib/storefront";

export const metadata: Metadata = {
  title: "The collection",
  description: "Eight lighting pieces, made in Porto in brass, oak and opal glass.",
};

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const query = await searchParams;
  const requestedCategory = typeof query.category === "string" ? query.category : undefined;
  const catalogue = await getCatalogue(requestedCategory);
  const currentCategory = catalogue.categories.find((item) => item.slug === requestedCategory);
  const active = currentCategory?.slug ?? "all";

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:py-24">
      <h1 className="display text-4xl sm:text-5xl">The collection</h1>
      <p className="mt-5 max-w-[46ch] text-lg leading-8 text-ink-soft">
        Lighting for a desk, a corner or the middle of a room. Choose a finish on
        the piece you would like to live with.
      </p>

      <nav aria-label="Filter by piece type" className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-b border-line pb-5 text-sm">
        {[{ slug: "all", name: "All pieces" }, ...catalogue.categories].map((item) => (
          <Link
            key={item.slug}
            href={item.slug === "all" ? "/shop" : `/shop?category=${encodeURIComponent(item.slug)}`}
            aria-current={active === item.slug ? "page" : undefined}
            className={`transition-colors hover:text-ink ${active === item.slug ? "text-ink underline decoration-1 underline-offset-4" : "text-ink-soft"}`}
          >
            {item.name}
          </Link>
        ))}
      </nav>

      {catalogue.pageError ? (
        <p role="alert" className="mt-16 text-lg text-ink-soft">
          The collection is temporarily unavailable. Please try again shortly.
        </p>
      ) : requestedCategory && !currentCategory ? (
        <p className="mt-16 text-lg text-ink-soft">Nothing in this category yet. <Link href="/shop" className="underline underline-offset-4">See every piece.</Link></p>
      ) : catalogue.products.length === 0 ? (
        <p className="mt-16 text-lg text-ink-soft">The collection is being prepared. Please check back soon.</p>
      ) : (
        <div className="mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {catalogue.products.map((product) => <ProductCard key={product.slug} product={product} />)}
        </div>
      )}
    </div>
  );
}
