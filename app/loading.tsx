export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-20" role="status">
      <div className="h-12 w-64 max-w-full animate-pulse bg-paper-deep" />
      <div className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((item) => <div key={item} className="aspect-[4/5] animate-pulse bg-paper-deep" />)}
      </div>
      <span className="sr-only">Loading the collection</span>
    </div>
  );
}
