export function CardSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-3 animate-pulse"
        >
          <div className="aspect-square rounded-lg bg-zinc-200 dark:bg-[#1B2025] mb-3" />
          <div className="h-3.5 bg-zinc-200 dark:bg-[#1B2025] rounded w-3/4 mb-2" />
          <div className="h-3 bg-zinc-200 dark:bg-[#1B2025] rounded w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function TrackRowSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] divide-y divide-zinc-200 dark:divide-[#282E33]">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3 animate-pulse">
          <div className="w-10 h-10 rounded-lg bg-zinc-200 dark:bg-[#1B2025] shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 bg-zinc-200 dark:bg-[#1B2025] rounded w-1/3" />
            <div className="h-3 bg-zinc-200 dark:bg-[#1B2025] rounded w-1/5" />
          </div>
          <div className="w-10 h-3 bg-zinc-200 dark:bg-[#1B2025] rounded" />
        </div>
      ))}
    </div>
  );
}
