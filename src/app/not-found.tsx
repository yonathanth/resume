import Link from "next/link";
import { Moxie } from "@/components/moxie";

/**
 * The 404 page: Moxie pacing, worried, claws behind her back, and ways on.
 * Often reached from an old job link, so the jobs come first; the home page
 * sends signed-in visitors on to their dashboard.
 */
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <Moxie animation="lost" size={150} decorative ticklish />
      <h1 className="mt-4 text-xl font-bold tracking-tight text-neutral-950">This page wandered off</h1>
      <p className="mt-1.5 text-sm text-neutral-500">We couldn&apos;t find what you were looking for. If it was a job, it may have been filled.</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <Link href="/jobs" className="inline-flex items-center rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800">
          Browse jobs
        </Link>
        <Link href="/" className="inline-flex items-center rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-800 hover:border-neutral-400">
          Go to gomoxie
        </Link>
      </div>
    </main>
  );
}
