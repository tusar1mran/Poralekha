import React from "react";

/** A pulsing placeholder block; size it with Tailwind classes. */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md ${className}`}
      style={{ backgroundColor: "var(--bg-surface-alt, rgba(128,128,128,0.15))" }}
    />
  );
}

const boxStyle = {
  backgroundColor: "var(--bg-surface)",
  borderColor: "var(--border-subtle)",
} as const;

function Card({ lines = 3 }: { lines?: number }) {
  return (
    <div className="rounded-lg border p-4 sm:p-5 space-y-3" style={boxStyle}>
      <Skeleton className="h-4 w-1/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={`h-3 ${i === lines - 1 ? "w-2/3" : "w-full"}`} />
      ))}
    </div>
  );
}

export type SkeletonVariant = "cards" | "list" | "article" | "form";

/**
 * Route-level loading UI (used by `loading.tsx`). It fills only the page content: the
 * header and bottom navigation live in the root layout and stay put while data loads.
 */
export function PageSkeleton({ variant = "cards" }: { variant?: SkeletonVariant }) {
  return (
    <div className="space-y-5" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">লোড হচ্ছে...</span>
      <div className="space-y-2">
        <Skeleton className="h-7 w-2/5 max-w-sm" />
        <Skeleton className="h-3 w-3/5 max-w-md" />
      </div>

      {variant === "cards" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} />
          ))}
        </div>
      )}

      {variant === "list" && (
        <>
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-9 w-28" />
            ))}
          </div>
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Card key={i} lines={4} />
            ))}
          </div>
        </>
      )}

      {variant === "article" && (
        <>
          <div className="flex gap-2 overflow-hidden">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-9 w-24 shrink-0" />
            ))}
          </div>
          <div className="rounded-lg border p-5 sm:p-7 space-y-4" style={boxStyle}>
            <Skeleton className="h-6 w-1/2" />
            {Array.from({ length: 9 }).map((_, i) => (
              <Skeleton key={i} className={`h-3 ${i % 4 === 3 ? "w-3/5" : "w-full"}`} />
            ))}
            <Skeleton className="h-32 w-full" />
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-3 w-full" />
            ))}
          </div>
        </>
      )}

      {variant === "form" && (
        <div className="rounded-lg border p-5 space-y-4 max-w-2xl" style={boxStyle}>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
