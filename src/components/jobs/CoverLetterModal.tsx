"use client";

import React, { useState } from "react";
import { Check, Copy, Download, Loader2, PenLine, RotateCcw, Trash2, X } from "lucide-react";
import { ApiError, isPaidPlan } from "@/lib/api";
import { useSubscriptionStatus } from "@/hooks/use-subscription";
import { downloadCoverLetterPdf, letterTarget, type CoverLetter } from "@/lib/jobs-api";
import {
  useCoverLetters,
  useCreateCoverLetter,
  useCreatePastedCoverLetter,
  useDeleteCoverLetter,
  useJobPreferences,
  useUpdateCoverLetter,
} from "@/hooks/use-jobs";
import { AiWaitLoader, useAiDone } from "@/components/dashboard/create-flow/FlowUI";

// Cover letters (Pro): written for a listed job (CoverLetterModal, from the
// job's page or the tool's job picker) or for one pasted from elsewhere
// (PastedCoverLetterModal). Moxie writes over the whole screen; the letter
// then shows as it reads, with Done, and Edit for anyone who wants to change it.

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const FIELD = "mt-1.5 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none";

function ModalFrame({
  title,
  subtitle,
  busy,
  onClose,
  footer,
  loader,
  children,
}: {
  title: string;
  subtitle?: string;
  busy: boolean;
  onClose: () => void;
  footer: React.ReactNode;
  loader?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      {loader}
      <div role="dialog" aria-modal="true" aria-labelledby="cover-letter-title" className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-neutral-100 px-6 py-4">
          <div className="min-w-0">
            <h2 id="cover-letter-title" className="text-[17px] font-bold text-neutral-950">
              {title}
            </h2>
            {subtitle && <p className="truncate text-[13px] text-neutral-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer disabled:opacity-40">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 px-6 py-4">{footer}</div>
      </div>
    </div>
  );
}

/** Which resume to write from (when there's a choice), and anything to stress. */
function WriteFields({ cvId, onCvId, notes, onNotes }: { cvId: string; onCvId: (id: string) => void; notes: string; onNotes: (v: string) => void }) {
  const prefs = useJobPreferences();
  const cvs = prefs.data?.cvs ?? [];
  const { data: subscription } = useSubscriptionStatus();
  const freeLetter = !isPaidPlan(subscription) && Boolean(subscription?.freeCoverLetterLeft);
  return (
    <>
      {freeLetter && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12.5px] leading-snug text-emerald-800">
          This one&apos;s free: your first cover letter is on us. With Pro, Moxie writes one for every job.
        </p>
      )}
      {cvs.length > 1 && (
        <label className="block">
          <span className="text-[13px] font-semibold text-neutral-800">Write it from</span>
          <select value={cvId} onChange={(e) => onCvId(e.target.value)} className={FIELD}>
            {cvs.map((cv) => (
              <option key={cv.id} value={cv.id}>
                {cv.title || cv.headline || "Untitled resume"}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="block">
        <span className="text-[13px] font-semibold text-neutral-800">Anything to stress? (optional)</span>
        <textarea
          value={notes}
          onChange={(e) => onNotes(e.target.value.slice(0, 1000))}
          rows={3}
          placeholder="e.g. I'm relocating to Berlin in March, or I led the payments migration"
          className={`${FIELD} resize-none`}
        />
      </label>
    </>
  );
}

/** The resume a new letter is written from: the one picked, else the one matching uses, else the newest. */
function useDefaultCvId(choice: string): string {
  const prefs = useJobPreferences();
  return choice || prefs.data?.preferences.cvDocumentId || prefs.data?.cvs[0]?.id || "";
}

/**
 * A finished letter: shown as it reads, with Done. Edit opens it for changes
 * (Save / Cancel); Copy and PDF work from what's on screen.
 */
function useLetterView({
  letter,
  jobId,
  company,
  versions,
  onPickVersion,
  onDone,
  onWriteAnother,
  onDeleted,
  onError,
}: {
  letter: CoverLetter;
  /** The listed job, for its queries; "" for a pasted job. */
  jobId: string;
  company: string;
  versions?: CoverLetter[];
  onPickVersion?: (id: string) => void;
  onDone: () => void;
  onWriteAnother: () => void;
  onDeleted: () => void;
  onError: (err: unknown) => void;
}) {
  const update = useUpdateCoverLetter(jobId);
  const remove = useDeleteCoverLetter(jobId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(letter.content);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const busy = update.isPending || remove.isPending || downloading;

  const save = () =>
    update.mutate(
      { id: letter.id, content: draft },
      {
        onSuccess: () => setEditing(false),
        onError,
      },
    );
  const copy = async () => {
    await navigator.clipboard.writeText(editing ? draft : letter.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const download = async () => {
    setDownloading(true);
    try {
      if (editing && draft !== letter.content) {
        await update.mutateAsync({ id: letter.id, content: draft });
        setEditing(false);
      }
      saveBlob(await downloadCoverLetterPdf(letter.id), company ? `Cover letter - ${company}.pdf` : "Cover letter.pdf");
    } catch (err) {
      onError(err);
    } finally {
      setDownloading(false);
    }
  };

  return {
    body: (
      <div>
        {versions && versions.length > 1 && !editing && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {versions.map((l, i) => (
              <button
                key={l.id}
                type="button"
                onClick={() => onPickVersion?.(l.id)}
                className={`rounded-full border px-2.5 py-1 text-[12px] font-semibold cursor-pointer ${l.id === letter.id ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-200 text-neutral-600 hover:border-neutral-300"}`}
              >
                Version {versions.length - i}
              </button>
            ))}
          </div>
        )}
        {editing ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={18}
            autoFocus
            aria-label="Cover letter text"
            className="w-full resize-y rounded-xl border border-neutral-300 px-4 py-3 font-serif text-[14.5px] leading-relaxed text-neutral-900 focus:border-neutral-500 focus:outline-none"
          />
        ) : (
          <article className="rounded-xl border border-neutral-100 bg-neutral-50/60 px-5 py-4 font-serif text-[14.5px] leading-relaxed text-neutral-900">
            {letter.content
              .split(/\n{2,}/)
              .filter((p) => p.trim())
              .map((p, i) => (
                <p key={i} className="mb-3 whitespace-pre-line last:mb-0">
                  {p.trim()}
                </p>
              ))}
          </article>
        )}
      </div>
    ),
    footer: editing ? (
      <>
        <button
          type="button"
          onClick={() => {
            setDraft(letter.content);
            setEditing(false);
          }}
          disabled={busy}
          className="rounded-lg px-3 py-2 text-sm font-semibold text-neutral-600 hover:text-neutral-900 cursor-pointer disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          disabled={busy || draft.trim() === ""}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
        >
          {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Save
        </button>
      </>
    ) : (
      <>
        <button
          type="button"
          onClick={() => remove.mutate(letter.id, { onSuccess: onDeleted, onError })}
          disabled={busy}
          title="Delete this letter"
          className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-red-600 cursor-pointer disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" />
        </button>
        <button type="button" onClick={onWriteAnother} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-neutral-600 hover:text-neutral-900 cursor-pointer disabled:opacity-50">
          <RotateCcw className="h-4 w-4" /> Rewrite
        </button>
        <div className="ml-auto flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setDraft(letter.content);
              setEditing(true);
            }}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-800 hover:border-neutral-300 cursor-pointer disabled:opacity-50"
          >
            <PenLine className="h-4 w-4" /> Edit
          </button>
          <button type="button" onClick={copy} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-800 hover:border-neutral-300 cursor-pointer disabled:opacity-50">
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
          </button>
          <button type="button" onClick={download} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-800 hover:border-neutral-300 cursor-pointer disabled:opacity-50">
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PDF
          </button>
          <button type="button" onClick={onDone} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-950 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer disabled:opacity-60">
            <Check className="h-4 w-4" /> Done
          </button>
        </div>
      </>
    ),
  };
}

/** useLetterView as a component: its body and footer go in the modal's two slots. */
function LetterSlots(props: Parameters<typeof useLetterView>[0] & { title: string; subtitle?: string; onClose: () => void; error: string | null }) {
  const { title, subtitle, onClose, error, ...viewProps } = props;
  const view = useLetterView(viewProps);
  return (
    <ModalFrame title={title} subtitle={subtitle} busy={false} onClose={onClose} footer={view.footer}>
      {view.body}
      {error && <p className="mt-3 text-[13px] font-medium text-red-600">{error}</p>}
    </ModalFrame>
  );
}

/** A cover letter for a listed job (Pro): written from their resume and the posting. */
export function CoverLetterModal({
  jobId,
  jobTitle,
  companyName,
  onClose,
  onUpgrade,
  startWriting = false,
}: {
  jobId: string;
  jobTitle: string;
  companyName: string;
  onClose: () => void;
  onUpgrade: () => void;
  /** Open on a new version ("Rewrite"), not the latest letter. */
  startWriting?: boolean;
}) {
  const letters = useCoverLetters(jobId);
  const create = useCreateCoverLetter(jobId);
  const { done: aiDone, celebrate } = useAiDone();
  // null until the user picks: the form shows when there's no letter yet.
  const [writingChoice, setWriting] = useState<boolean | null>(startWriting ? true : null);
  const [cvChoice, setCvId] = useState("");
  const cvId = useDefaultCvId(cvChoice);
  const [notes, setNotes] = useState("");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = letters.data ?? [];
  const current = list.find((l) => l.id === currentId) ?? list[0] ?? null;
  const writing = writingChoice ?? (letters.data !== undefined && list.length === 0);
  const subtitle = `${jobTitle} at ${companyName}`;

  const onError = (err: unknown) => {
    if (err instanceof ApiError && err.code === "PRO_REQUIRED") return onUpgrade();
    setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
  };
  const generate = () => {
    setError(null);
    create.mutate(
      { cvDocumentId: cvId || null, notes: notes.trim() || undefined },
      {
        onSuccess: async (letter) => {
          setCurrentId(letter.id);
          setNotes("");
          await celebrate("cover-letter");
          setWriting(false);
        },
        onError,
      },
    );
  };

  const busy = create.isPending || aiDone !== null;
  if (!letters.isPending && !writing && current) {
    return (
      <LetterSlots
        key={current.id}
        title="Cover letter"
        subtitle={subtitle}
        onClose={onClose}
        error={error}
        letter={current}
        jobId={jobId}
        company={companyName}
        versions={list}
        onPickVersion={setCurrentId}
        onDone={onClose}
        onWriteAnother={() => setWriting(true)}
        onDeleted={() => setCurrentId(null)}
        onError={onError}
      />
    );
  }

  return (
    <ModalFrame
      title="Cover letter"
      subtitle={subtitle}
      busy={busy}
      onClose={onClose}
      loader={busy && <AiWaitLoader wait="cover-letter" done={aiDone !== null} />}
      footer={
        <>
          {current && (
            <button type="button" onClick={() => setWriting(false)} disabled={busy} className="rounded-lg px-3 py-2 text-sm font-semibold text-neutral-600 hover:text-neutral-900 cursor-pointer disabled:opacity-50">
              Back to letter
            </button>
          )}
          <button
            type="button"
            onClick={generate}
            disabled={busy || letters.isPending}
            className="ml-auto inline-flex items-center gap-2 rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
          >
            <PenLine className="h-4 w-4" /> {current ? "Write a new version" : "Write my letter"}
          </button>
        </>
      }
    >
      {letters.isPending ? (
        <div className="flex items-center gap-2 text-sm text-neutral-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading...
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-[13.5px] leading-relaxed text-neutral-600">
            Moxie writes it from your resume, matched to what this job asks for, in plain words. Everything in it comes from your resume, and you can edit it after.
          </p>
          <WriteFields cvId={cvId} onCvId={setCvId} notes={notes} onNotes={setNotes} />
        </div>
      )}
      {error && <p className="mt-3 text-[13px] font-medium text-red-600">{error}</p>}
    </ModalFrame>
  );
}

/**
 * A cover letter for a job found elsewhere (Pro): they paste the posting
 * (title and company optional; the letter reads them from it). With
 * `letter`, opens one written that way before.
 */
export function PastedCoverLetterModal({ letter: opened, onClose, onUpgrade }: { letter?: CoverLetter; onClose: () => void; onUpgrade: () => void }) {
  const create = useCreatePastedCoverLetter();
  const { done: aiDone, celebrate } = useAiDone();
  const [letter, setLetter] = useState<CoverLetter | null>(opened ?? null);
  const [jobDescription, setJobDescription] = useState("");
  const [jobTitle, setJobTitle] = useState(opened?.jobTitle ?? "");
  const [companyName, setCompanyName] = useState(opened?.companyName ?? "");
  const [cvChoice, setCvId] = useState("");
  const cvId = useDefaultCvId(cvChoice);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const onError = (err: unknown) => {
    if (err instanceof ApiError && err.code === "PRO_REQUIRED") return onUpgrade();
    setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
  };
  const tooShort = jobDescription.trim().length < 80;
  const generate = () => {
    setError(null);
    create.mutate(
      {
        jobDescription: jobDescription.trim(),
        jobTitle: jobTitle.trim() || undefined,
        companyName: companyName.trim() || undefined,
        cvDocumentId: cvId || null,
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: async (written) => {
          await celebrate("cover-letter");
          setLetter(written);
        },
        onError,
      },
    );
  };

  if (letter) {
    const target = letterTarget(letter);
    return (
      <LetterSlots
        key={letter.id}
        title="Cover letter"
        subtitle={target.company ? `${target.title} at ${target.company}` : target.title}
        onClose={onClose}
        error={error}
        letter={letter}
        jobId=""
        company={target.company}
        onDone={onClose}
        // Rewriting needs the posting again: a pasted job's text is kept on the server, not sent back.
        onWriteAnother={() => setLetter(null)}
        onDeleted={onClose}
        onError={onError}
      />
    );
  }

  const busy = create.isPending || aiDone !== null;
  return (
    <ModalFrame
      title="Cover letter for any job"
      subtitle="For a job you found somewhere else"
      busy={busy}
      onClose={onClose}
      loader={busy && <AiWaitLoader wait="cover-letter" done={aiDone !== null} />}
      footer={
        <button
          type="button"
          onClick={generate}
          disabled={busy || tooShort}
          className="ml-auto inline-flex items-center gap-2 rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
        >
          <PenLine className="h-4 w-4" /> Write my letter
        </button>
      }
    >
      <div className="space-y-4">
        <label className="block">
          <span className="text-[13px] font-semibold text-neutral-800">The job posting</span>
          <textarea
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value.slice(0, 20_000))}
            rows={8}
            autoFocus
            placeholder="Paste the whole job description: what the role is, what they're looking for, and about the company."
            className={`${FIELD} resize-y`}
          />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[13px] font-semibold text-neutral-800">Job title (optional)</span>
            <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={200} placeholder="e.g. Product Designer" className={FIELD} />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold text-neutral-800">Company (optional)</span>
            <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} maxLength={200} placeholder="e.g. Acme" className={FIELD} />
          </label>
        </div>
        <WriteFields cvId={cvId} onCvId={setCvId} notes={notes} onNotes={setNotes} />
      </div>
      {error && <p className="mt-3 text-[13px] font-medium text-red-600">{error}</p>}
    </ModalFrame>
  );
}
