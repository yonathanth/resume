"use client";

import React, { useState } from "react";
import { Mail } from "lucide-react";
import { letterTarget, type CoverLetterWithJob } from "@/lib/jobs-api";
import { ProUpgradeModal } from "@/components/dashboard/ProUpgradeModal";
import { CoverLetterModal, PastedCoverLetterModal } from "./CoverLetterModal";

// The user's cover letters as cards (the Builder's documents, All documents).
// A card opens the letter in the same writer as on its job's page (or, for a
// job they pasted, the pasted-job writer), where it can be edited, copied,
// downloaded or rewritten.

function edited(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "Edited today";
  if (days === 1) return "Edited yesterday";
  if (days < 30) return `Edited ${days} days ago`;
  return `Edited ${new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
}

/** The letter's opening, for the card: past the greeting, one short line. */
function opening(content: string): string {
  const paragraphs = content.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const body = paragraphs.find((p) => !/^(dear|hi|hello|to whom)\b/i.test(p)) ?? paragraphs[0] ?? "";
  return body.replace(/\s+/g, " ");
}

export function CoverLetterCards({ letters }: { letters: CoverLetterWithJob[] }) {
  const [open, setOpen] = useState<CoverLetterWithJob | null>(null);
  const [paywall, setPaywall] = useState(false);
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {letters.map((letter) => {
          const target = letterTarget(letter);
          return (
          <button
            key={letter.id}
            type="button"
            onClick={() => setOpen(letter)}
            className="group flex h-full flex-col rounded-lg border border-neutral-200 bg-white p-5 text-left shadow-[0_1px_2px_rgba(15,17,21,0.04),0_8px_20px_-14px_rgba(15,17,21,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-[0_1px_2px_rgba(15,17,21,0.04),0_14px_28px_-16px_rgba(15,17,21,0.25)] cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-600 bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]">
                <Mail className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold tracking-tight text-neutral-950 group-hover:text-accent-strong">{target.title}</span>
                <span className="block truncate text-[13px] text-neutral-500">{target.company || "Pasted job"}</span>
              </span>
            </div>
            <p className="mt-3 line-clamp-3 text-[13px] leading-relaxed text-neutral-600">{opening(letter.content)}</p>
            <p className="mt-auto pt-3 text-[12px] font-medium text-neutral-400">{edited(letter.updatedAt)}</p>
          </button>
          );
        })}
      </div>

      {open && !open.job && (
        <PastedCoverLetterModal
          letter={open}
          onClose={() => setOpen(null)}
          onUpgrade={() => {
            setOpen(null);
            setPaywall(true);
          }}
        />
      )}
      {open?.job && (
        <CoverLetterModal
          jobId={open.job.id}
          jobTitle={open.job.title}
          companyName={open.job.companyName}
          onClose={() => setOpen(null)}
          onUpgrade={() => {
            setOpen(null);
            setPaywall(true);
          }}
        />
      )}
      <ProUpgradeModal isOpen={paywall} onClose={() => setPaywall(false)} reason="Cover letters come with Pro." title="Write cover letters with Pro" />
    </>
  );
}

export type DocumentsTab = "resumes" | "letters";

/** "Resumes (n) · Cover letters (n)": which documents a list shows. */
export function DocumentTabs({
  value,
  onChange,
  resumes,
  letters,
}: {
  value: DocumentsTab;
  onChange: (tab: DocumentsTab) => void;
  resumes: number;
  letters: number | undefined;
}) {
  const tabs: { id: DocumentsTab; label: string; count: number | undefined }[] = [
    { id: "resumes", label: "Resumes", count: resumes },
    { id: "letters", label: "Cover letters", count: letters },
  ];
  return (
    <div role="tablist" aria-label="Documents" className="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
            value === t.id ? "bg-neutral-950 text-white" : "text-neutral-600 hover:text-neutral-950"
          }`}
        >
          {t.label}
          {t.count !== undefined && (
            <span className={`rounded-full px-1.5 text-[11px] font-semibold ${value === t.id ? "bg-white/20 text-white" : "bg-neutral-100 text-neutral-500"}`}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
