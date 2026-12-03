import React from "react";

export default function Loading() {
  return (
    <div className="min-h-screen bg-[#FFF9F5]" role="status" aria-label="Đang tải trang">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="skeleton-pulse h-10 w-64 rounded-xl" />
        <div className="skeleton-pulse h-36 w-full rounded-2xl" />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton-pulse h-44 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
