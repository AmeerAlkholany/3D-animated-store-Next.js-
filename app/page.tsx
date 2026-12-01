import Link from "next/link";
import { products, productsInCategory } from "./_lib/catalog";
import { ProductCard } from "./_components/product-card";
import { ProductStage } from "./_components/product-stage";

const hero = products[2];
const featured = productsInCategory("all").slice(0, 4);

export default function Home() {
  return (
    <div className="flex flex-col">
      <section className="mx-auto grid w-full max-w-6xl gap-12 px-6 pt-12 pb-16 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:gap-16 lg:pt-16 lg:pb-24">
        <div className="flex flex-col gap-7">
          <h1 className="display max-w-[18ch] text-[2.6rem] leading-[1.06] sm:text-[3.4rem]">
            A lamp should change the room it stands in.
          </h1>
          <p className="max-w-[44ch] text-lg leading-8 text-ink-soft">
            Vesper is a small lighting studio in Porto. Eight pieces in brass,
            oak and opal glass, made to be looked at as much as switched on.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href="/shop"
              className="bg-ink px-7 py-3.5 text-paper transition-colors hover:bg-accent"
            >
              See the collection
            </Link>
            <span className="text-sm text-ink-soft">
              Ships in three to five days
            </span>
          </div>
        </div>

        <figure className="flex flex-col gap-3">
          <ProductStage
            color={hero.color}
            glyph={hero.glyph}
            stem={hero.stem}
            className="aspect-[4/5] w-full border border-line"
          />
          <figcaption className="flex items-baseline justify-between gap-4 text-sm text-ink-soft">
            <Link href={`/product/${hero.slug}`} className="hover:text-ink">
              {hero.name}, {hero.finish}
            </Link>
            <span className="numeric">{hero.height}</span>
          </figcaption>
        </figure>
      </section>

      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-6 py-16">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="display text-3xl">The collection</h2>
            <Link
              href="/shop"
              className="text-sm text-ink-soft transition-colors hover:text-ink"
            >
              All eight pieces
            </Link>
          </div>
          <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-line">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-20 lg:grid-cols-[1.2fr_0.8fr] lg:gap-20">
          <p className="display max-w-[32ch] text-2xl leading-[1.45] sm:text-[1.7rem]">
            Every piece is turned, wired and tested by hand three streets from
            the river. If one fails within five years, we repair it and send it
            back.
          </p>
          <dl className="flex flex-col gap-6 text-sm">
            <div className="border-t border-line pt-4">
              <dt className="text-ink-soft">Materials</dt>
              <dd className="mt-1">
                Brushed brass, hand-turned oak, opal glass, stoneware
              </dd>
            </div>
            <div className="border-t border-line pt-4">
              <dt className="text-ink-soft">Where it is made</dt>
              <dd className="mt-1">
                Porto, with glass from Murano and pottery from Caldas da Rainha
              </dd>
            </div>
            <div className="border-t border-line pt-4">
              <dt className="text-ink-soft">When it breaks</dt>
              <dd className="mt-1">
                Repaired in the same workshop, not replaced
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}
