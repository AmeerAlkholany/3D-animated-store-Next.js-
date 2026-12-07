"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-3xl flex-col justify-center px-6 py-20">
      <h1 className="display text-4xl">Something interrupted the page.</h1>
      <p className="mt-5 text-lg leading-8 text-ink-soft">
        Please try again. If the problem continues, come back a little later.
      </p>
      <div className="mt-8 flex flex-wrap gap-5">
        <button type="button" onClick={reset} className="bg-ink px-7 py-3.5 text-paper transition-colors hover:bg-accent">Try again</button>
        <Link href="/shop" className="px-1 py-3.5 text-ink-soft transition-colors hover:text-ink">Back to the collection</Link>
      </div>
    </div>
  );
}
