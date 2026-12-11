export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse motion-reduce:animate-none rounded bg-gray-700 ${className}`}
    />
  );
}

// Each group announces "Loading ..." to screen readers instead of reading out empty boxes

export function ApplicationsSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading applications...</span>
      <div className="hidden md:block bg-gray-800 rounded-lg p-3 space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
      <div className="md:hidden space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="bg-gray-800 rounded-lg p-4 space-y-3">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

const CARDS_PER_COLUMN = [2, 2, 1, 1, 1];

export function BoardSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading board...</span>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {CARDS_PER_COLUMN.map((cards, column) => (
          <div
            key={column}
            className="bg-gray-800 rounded-lg p-3 w-64 shrink-0"
          >
            <Skeleton className="h-4 w-20 mb-3" />
            {Array.from({ length: cards }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full mb-2" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ListSkeleton({
  rows = 3,
  label = "Loading...",
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function AnalyticsSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading analytics...</span>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="bg-gray-800 rounded-lg p-4 space-y-3">
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-7 w-1/2" />
          </div>
        ))}
      </div>
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i} className="bg-gray-800 rounded-lg p-4 mb-8">
          <Skeleton className="h-4 w-40 mb-4" />
          <Skeleton className="h-62.5 w-full" />
        </div>
      ))}
    </div>
  );
}
