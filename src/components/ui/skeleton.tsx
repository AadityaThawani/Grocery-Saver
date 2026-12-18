import { cn } from "@/lib/utils";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("warm-shimmer rounded-md", className)}
      aria-hidden="true"
      {...props}
    />
  );
}

function SearchDropdownSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-border/50" aria-label="Loading live supermarket matches">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="px-3.5 py-2.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
            <div className="space-y-1.5 flex-1 max-w-[260px]">
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="h-2.5 w-3/5" />
            </div>
          </div>
          <div className="space-y-1.5 shrink-0 flex flex-col items-end">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-2.5 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ComparisonTableSkeleton({
  storeCount = 6,
  rowCount = 3,
}: {
  storeCount?: number;
  rowCount?: number;
}) {
  return (
    <div className="divide-y divide-border/60" aria-label="Loading comparison prices">
      {Array.from({ length: rowCount }).map((_, rIdx) => (
        <div key={rIdx} className="p-4 flex flex-col lg:flex-row gap-4">
          <div className="lg:w-[200px] shrink-0 space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-7 w-20 rounded-lg" />
          </div>
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {Array.from({ length: Math.min(storeCount, 6) }).map((__, cIdx) => (
              <div key={cIdx} className="space-y-2 p-2.5 rounded-xl bg-linen/50">
                <Skeleton className="h-5 w-14" />
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function BasketSummarySkeleton({ storeCount = 6 }: { storeCount?: number }) {
  return (
    <div className="space-y-4" aria-label="Loading basket summary">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-card border border-border rounded-2xl p-5 space-y-3"
          >
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-3.5 w-44" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {Array.from({ length: storeCount }).map((_, idx) => (
          <div
            key={idx}
            className="bg-card border border-border rounded-xl p-3.5 space-y-2"
          >
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}

function ReceiptScanSkeleton({
  stage = "Reading receipt image",
  progress = 25,
}: {
  stage?: string;
  progress?: number;
}) {
  return (
    <div className="space-y-4 py-2" aria-live="polite">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-foreground">{stage}</span>
          <span className="font-price text-terracotta-deep">{Math.round(progress)}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-linen overflow-hidden">
          <div
            className="h-full rounded-full bg-terracotta transition-all duration-300 ease-out"
            style={{ width: `${Math.max(6, Math.min(100, progress))}%` }}
          />
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-border/60 bg-background/70"
          >
            <div className="flex items-center gap-2.5 flex-1">
              <Skeleton className="w-4 h-4 rounded" />
              <Skeleton className="h-4 w-3/4 max-w-[220px]" />
            </div>
            <Skeleton className="h-6 w-16 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

export {
  Skeleton,
  SearchDropdownSkeleton,
  ComparisonTableSkeleton,
  BasketSummarySkeleton,
  ReceiptScanSkeleton,
};
