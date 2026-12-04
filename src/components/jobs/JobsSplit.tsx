"use client";

import React from "react";
import { MousePointerClick } from "lucide-react";

/**
 * The jobs layout: the list on the left, the selected job on the right, each
 * scrolling on its own. On small screens one shows at a time — the job, when
 * one is picked (with its own back button), otherwise the list.
 *
 * `page` (the public /jobs page): two cards side by side inside the site's
 * page width, so they line up under the navbar like the rest of the site.
 * The default fills its space edge to edge (the dashboard, beside its sidebar).
 */
export function JobsSplit({
  list,
  detail,
  hasSelection,
  variant = "fill",
}: {
  list: React.ReactNode;
  detail: React.ReactNode;
  hasSelection: boolean;
  variant?: "fill" | "page";
}) {
  if (variant === "page") {
    const card = "md:rounded-2xl md:border md:border-neutral-200 md:bg-white md:shadow-[0_1px_2px_rgba(15,17,21,0.03)]";
    return (
      <div className="mx-auto flex min-h-0 w-full max-w-page flex-1 gap-4 md:px-6 md:pb-6 lg:px-8">
        <div className={`min-h-0 w-full shrink-0 overflow-y-auto bg-white md:w-[360px] lg:w-[400px] ${card} ${hasSelection ? "hidden md:block" : "block"}`}>{list}</div>
        <div className={`min-h-0 min-w-0 flex-1 overflow-y-auto ${card} ${hasSelection ? "block" : "hidden md:block"}`}>
          {hasSelection ? (
            detail
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-8 text-center text-neutral-400">
              <MousePointerClick className="h-8 w-8" />
              <p className="mt-3 text-sm font-medium">Pick a job to see the details</p>
            </div>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1">
      <div className={`min-h-0 w-full shrink-0 overflow-y-auto border-r border-neutral-200 bg-white md:w-[380px] lg:w-[420px] ${hasSelection ? "hidden md:block" : "block"}`}>{list}</div>
      <div className={`min-h-0 flex-1 overflow-y-auto bg-[#fbfbfb] ${hasSelection ? "block" : "hidden md:block"}`}>
        {hasSelection ? (
          <div className="mx-auto max-w-5xl md:my-4 md:mr-4 md:ml-4 md:rounded-2xl md:border md:border-neutral-200 md:bg-white">{detail}</div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center px-8 text-center text-neutral-400">
            <MousePointerClick className="h-8 w-8" />
            <p className="mt-3 text-sm font-medium">Pick a job to see the details</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Previous / next pages under a list. */
export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-2 px-5 py-4 text-[13px]">
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-lg border border-neutral-200 px-3 py-1.5 font-semibold text-neutral-700 hover:border-neutral-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">
        Previous
      </button>
      <span className="text-neutral-500">
        Page {page} of {pages.toLocaleString()}
      </span>
      <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className="rounded-lg border border-neutral-200 px-3 py-1.5 font-semibold text-neutral-700 hover:border-neutral-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">
        Next
      </button>
    </div>
  );
}
