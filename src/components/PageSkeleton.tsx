import React from "react";

/**
 * Shimmering placeholder block. Size it with Tailwind classes; shape defaults to a rounded
 * rectangle. The animation lives in globals.css (.skeleton) and honours reduced motion.
 */
export function Skeleton({
  className = "",
  circle = false,
}: {
  className?: string;
  circle?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton ${circle ? "rounded-full" : "rounded-md"} ${className}`}
    />
  );
}

const surface = {
  backgroundColor: "var(--bg-surface)",
  borderColor: "var(--border-subtle)",
} as const;

function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-lg border p-4 sm:p-5 ${className}`} style={surface}>
      {children}
    </div>
  );
}

function PageTitle({ withAction = false }: { withAction?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-2.5 flex-1">
        <Skeleton className="h-7 w-2/3 max-w-md" />
        <Skeleton className="h-3.5 w-full max-w-lg" />
      </div>
      {withAction && <Skeleton className="h-9 w-28 hidden sm:block" />}
    </div>
  );
}

function StatTiles({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <Panel key={i} className="!p-4 space-y-3">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-16" />
            <Skeleton circle className="h-7 w-7" />
          </div>
          <Skeleton className="h-7 w-14" />
        </Panel>
      ))}
    </div>
  );
}

function TabsRow({ count = 4 }: { count?: number }) {
  return (
    <div className="flex gap-2 overflow-hidden">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className={`h-9 shrink-0 ${i === 0 ? "w-28" : "w-24"}`} />
      ))}
    </div>
  );
}

function QuestionPanel() {
  return (
    <Panel className="space-y-4">
      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-14" />
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-5 w-24" />
        <div className="ml-auto flex gap-1.5">
          <Skeleton className="h-8 w-8" />
          <Skeleton className="h-8 w-8" />
        </div>
      </div>
      <div className="space-y-2.5">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    </Panel>
  );
}

function ListRow() {
  return (
    <Panel className="!py-3.5 flex items-center gap-3.5">
      <Skeleton circle className="h-10 w-10 shrink-0" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-3 w-3/4" />
      </div>
      <Skeleton className="h-6 w-16 shrink-0 hidden sm:block" />
    </Panel>
  );
}

export type SkeletonVariant =
  | "dashboard"
  | "bank"
  | "questions"
  | "article"
  | "analysis"
  | "form"
  | "list";

/**
 * Route-level loading UI (used by `loading.tsx`). It fills only the page content: the header
 * and bottom navigation live in the root layout and stay put while data loads. Each variant
 * mirrors the layout of the page it stands in for, so the swap does not jump.
 */
export function PageSkeleton({ variant = "list" }: { variant?: SkeletonVariant }) {
  return (
    <div className="skeleton-enter space-y-6" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">লোড হচ্ছে...</span>

      {variant === "dashboard" && (
        <>
          <PageTitle />
          <StatTiles />
          <Panel className="space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-12" />
            </div>
            <Skeleton className="h-2.5 w-full" />
          </Panel>
          {[0, 1].map((group) => (
            <section key={group} className="space-y-3">
              <Skeleton className="h-5 w-44" />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <Panel key={i} className="space-y-3.5">
                    <div className="flex items-center gap-3">
                      <Skeleton circle className="h-9 w-9 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-3 w-1/3" />
                      </div>
                    </div>
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-5/6" />
                    <div className="flex gap-2 pt-1">
                      <Skeleton className="h-6 w-16" />
                      <Skeleton className="h-6 w-20" />
                    </div>
                  </Panel>
                ))}
              </div>
            </section>
          ))}
        </>
      )}

      {variant === "bank" && (
        <>
          <PageTitle />
          <TabsRow count={4} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Panel key={i} className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-11 w-11 shrink-0 !rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
                <div className="flex gap-2 pt-1">
                  <Skeleton className="h-6 w-20" />
                  <Skeleton className="h-6 w-16" />
                </div>
              </Panel>
            ))}
          </div>
        </>
      )}

      {variant === "questions" && (
        <>
          <PageTitle withAction />
          <Panel className="space-y-4">
            <Skeleton className="h-11 w-full" />
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-7 w-20" />
              ))}
            </div>
          </Panel>
          <Skeleton className="h-4 w-40" />
          {[0, 1, 2].map((i) => (
            <QuestionPanel key={i} />
          ))}
        </>
      )}

      {variant === "article" && (
        <>
          <div className="space-y-3">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-8 w-3/5 max-w-lg" />
            <div className="flex gap-2">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-20" />
            </div>
          </div>
          <TabsRow count={5} />
          <Panel className="space-y-5 !p-5 sm:!p-7">
            <Skeleton className="h-6 w-1/2" />
            <div className="space-y-2.5">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className={`h-3.5 ${i === 3 ? "w-11/12" : i === 5 ? "w-3/5" : "w-full"}`} />
              ))}
            </div>
            <Skeleton className="h-28 w-full" />
            <div className="space-y-2.5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className={`h-3.5 ${i === 3 ? "w-2/3" : "w-full"}`} />
              ))}
            </div>
          </Panel>
          <QuestionPanel />
        </>
      )}

      {variant === "analysis" && (
        <>
          <PageTitle />
          <StatTiles />
          <Panel className="space-y-1 !p-2 sm:!p-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-3 px-2 py-3">
                <Skeleton circle className="h-8 w-8 shrink-0" />
                <Skeleton className="h-4 flex-1 max-w-xs" />
                <Skeleton className="h-6 w-16 ml-auto" />
              </div>
            ))}
          </Panel>
        </>
      )}

      {variant === "form" && (
        <>
          <PageTitle />
          {[0, 1].map((g) => (
            <Panel key={g} className="space-y-5 max-w-3xl">
              <Skeleton className="h-5 w-40" />
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ))}
              <Skeleton className="h-10 w-32" />
            </Panel>
          ))}
        </>
      )}

      {variant === "list" && (
        <>
          <PageTitle withAction />
          <TabsRow count={3} />
          <div className="space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <ListRow key={i} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
