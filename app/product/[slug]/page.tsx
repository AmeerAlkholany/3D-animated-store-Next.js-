import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatPrice, getProduct, products } from "../../_lib/catalog";
import { AddToCart } from "../../_components/add-to-cart";
import { ProductCard } from "../../_components/product-card";
import { ProductStage } from "../../_components/product-stage";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return { title: "Piece not found" };
  return { title: product.name, description: product.summary };
}

export default function ProductPage({ params }: Params) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10">
      <Link href="/shop" className="text-sm text-ink-soft hover:text-ink">
        All pieces
      </Link>
      <Suspense
        fallback={
          <div className="mt-8 grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <div className="aspect-[4/5] w-full border border-line bg-paper-deep lg:aspect-auto lg:h-[34rem]" />
            <div />
          </div>
        }
      >
        <ProductDetail params={params} />
      </Suspense>
    </div>
  );
}

async function ProductDetail({ params }: Params) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();

  const others = products
    .filter((item) => item.slug !== product.slug)
    .slice(0, 3);

  return (
    <>
      <div className="mt-8 grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <ProductStage
          color={product.color}
          glyph={product.glyph}
          stem={product.stem}
          className="aspect-[4/5] w-full border border-line lg:sticky lg:top-24 lg:aspect-auto lg:h-[34rem]"
        />

        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <h1 className="display text-4xl leading-tight sm:text-5xl">
              {product.name}
            </h1>
            <p className="numeric text-xl text-ink-soft">
              {formatPrice(product.priceCents)}
            </p>
          </div>

          <p className="text-lg leading-8">{product.summary}</p>
          <p className="leading-7 text-ink-soft">{product.detail}</p>

          <dl className="flex flex-col text-sm">
            {[
              ["Finish", product.finish],
              ["Height", product.height],
              ["Light source", product.bulb],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex justify-between gap-6 border-t border-line py-3 last:border-b"
              >
                <dt className="text-ink-soft">{label}</dt>
                <dd className="text-right">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="flex flex-col gap-3">
            <AddToCart slug={product.slug} priceCents={product.priceCents} />
            <p className="text-sm text-ink-soft">
              Free shipping within the EU. Thirty days to send it back, and a
              five-year repair promise on every piece.
            </p>
          </div>
        </div>
      </div>

      <section className="mt-20 border-t border-line pt-12">
        <h2 className="display text-2xl">More from the collection</h2>
        <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((item) => (
            <ProductCard key={item.slug} product={item} />
          ))}
        </div>
      </section>
    </>
  );
}
