import React from "react";

export default function Loading() {
  return (
    <div className="min-h-screen bg-[#FFF9F5] overflow-x-clip" role="status" aria-label="Đang tải trang">
      {/* Keep desktop sidebar footprint steady so shell never jumps between routes */}
      <aside
        aria-hidden="true"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[252px] lg:flex-col border-r border-[#ECE8F2] bg-white p-4 space-y-5"
      >
        <div className="flex items-center gap-2.5 h-9 px-1">
          <div className="skeleton-pulse h-9 w-9 rounded-xl" />
          <div className="skeleton-pulse h-5 w-28 rounded-lg" />
        </div>
        <div className="space-y-2 pt-2">
          <div className="skeleton-pulse h-9 w-full rounded-[14px]" />
          <div className="skeleton-pulse h-9 w-full rounded-[14px]" />
          <div className="skeleton-pulse h-9 w-full rounded-[14px]" />
        </div>
        <div className="space-y-2 pt-3 border-t border-[#ECE8F2]">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton-pulse h-8 w-full rounded-xl" />
          ))}
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-[252px]">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#ECE8F2] bg-[#FFF9F5]/90 px-4 sm:px-6 lg:px-8 backdrop-blur-md">
          <div className="space-y-1.5">
            <div className="skeleton-pulse h-4 w-40 rounded-md" />
            <div className="skeleton-pulse h-3 w-28 rounded-md" />
          </div>
          <div className="flex items-center gap-2.5">
            <div className="skeleton-pulse h-10 w-10 rounded-xl" />
            <div className="skeleton-pulse h-10 w-28 rounded-xl" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="space-y-6">
            <div className="skeleton-pulse h-44 w-full rounded-[22px]" />
            <div className="skeleton-pulse h-16 w-full rounded-2xl" />
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="skeleton-pulse h-44 rounded-[20px]" />
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
