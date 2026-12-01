import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-14 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-2">
          <span className="display text-lg">Vesper</span>
          <p className="max-w-[24ch] text-ink-soft">
            Lighting objects, made in Porto since 2019.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Link href="/shop" className="hover:text-accent">
            The collection
          </Link>
          <Link href="/cart" className="hover:text-accent">
            Your cart
          </Link>
        </div>
        <div className="flex flex-col gap-2 text-ink-soft">
          <span>Rua do Sol 14</span>
          <span>4000-521 Porto, Portugal</span>
        </div>
        <div className="flex flex-col gap-2 text-ink-soft">
          <a href="mailto:hello@vesper.studio" className="hover:text-accent">
            hello@vesper.studio
          </a>
          <span>Tuesday to Saturday, 10–18</span>
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 pb-10 text-xs text-ink-soft">
        <span>© 2026 Vesper Studio</span>
        <Link href="/prompts/prisma-schema" className="hover:text-accent">
          Prisma schema prompt
        </Link>
      </div>
    </footer>
  );
}
