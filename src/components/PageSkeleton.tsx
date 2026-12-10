/** Shown the instant you tap a link, while the next page loads. Matches the usual page shape. */
export function PageSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading" className="px-4 pt-6">
      <div className="skel h-10 w-48" />
      <div className="mt-6 flex flex-col gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card flex items-center gap-3 p-4">
            <div className="skel h-11 w-11 shrink-0 rounded-full" />
            <div className="flex-1">
              <div className="skel h-4 w-2/5" />
              <div className="skel mt-2 h-3 w-3/5" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
