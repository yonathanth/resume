"use client";

import React, { useState } from "react";
import { Check, Copy, Download, Loader2, PenLine, RotateCcw, Trash2, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import { downloadCoverLetterPdf, type CoverLetter } from "@/lib/jobs-api";
import { useCoverLetters, useCreateCoverLetter, useDeleteCoverLetter, useJobPreferences, useUpdateCoverLetter } from "@/hooks/use-jobs";
import { AiWaitLoader, useAiDone } from "@/components/dashboard/create-flow/FlowUI";

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Writing a cover letter for one job (Pro), then editing, copying or downloading it. */
export function CoverLetterModal({
  jobId,
  jobTitle,
  companyName,
  onClose,
  onUpgrade,
}: {
  jobId: string;
  jobTitle: string;
  companyName: string;
  onClose: () => void;
  onUpgrade: () => void;
}) {
  const letters = useCoverLetters(jobId);
  const prefs = useJobPreferences();
  const create = useCreateCoverLetter(jobId);
  const update = useUpdateCoverLetter(jobId);
  const remove = useDeleteCoverLetter(jobId);
  // Moxie writes it over the whole screen, as in the resume flows, and cheers when it's in.
  const { done: aiDone, celebrate } = useAiDone();

  // null until the user picks: the form shows when there's no letter yet.
  const [writingChoice, setWriting] = useState<boolean | null>(null);
  const [cvChoice, setCvId] = useState<string>("");
  const [notes, setNotes] = useState("");
  // The letter on screen (null: the newest), and unsaved edits per letter.
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const cvs = prefs.data?.cvs ?? [];
  const list = letters.data ?? [];
  const current: CoverLetter | null = list.find((l) => l.id === currentId) ?? list[0] ?? null;
  const draft = current ? (edits[current.id] ?? current.content) : "";
  const setDraft = (text: string) => current && setEdits((e) => ({ ...e, [current.id]: text }));
  const clearEdit = (id: string) =>
    setEdits((e) => {
      const next = { ...e };
      delete next[id];
      return next;
    });
  const writing = writingChoice ?? (letters.data !== undefined && list.length === 0);
  const cvId = cvChoice || prefs.data?.preferences.cvDocumentId || cvs[0]?.id || "";

  const onError = (err: unknown) => {
    if (err instanceof ApiError && err.code === "PRO_REQUIRED") {
      onUpgrade();
      return;
    }
    setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
  };

  const generate = () => {
    setError(null);
    create.mutate(
      { cvDocumentId: cvId || null, notes: notes.trim() || undefined },
      {
        onSuccess: (letter) => {
          setCurrentId(letter.id);
          setWriting(false);
          setNotes("");
          void celebrate("cover-letter");
        },
        onError,
      },
    );
  };

  const dirty = current !== null && draft !== current.content;
  const save = () => {
    if (!current) return;
    setError(null);
    update.mutate({ id: current.id, content: draft }, { onSuccess: (letter) => clearEdit(letter.id), onError });
  };
  const copy = async () => {
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const download = async () => {
    if (!current) return;
    setError(null);
    setDownloading(true);
    try {
      if (dirty) clearEdit((await update.mutateAsync({ id: current.id, content: draft })).id);
      saveBlob(await downloadCoverLetterPdf(current.id), `Cover letter - ${companyName}.pdf`);
    } catch (err) {
      onError(err);
    } finally {
      setDownloading(false);
    }
  };
  const del = () => {
    if (!current) return;
    remove.mutate(current.id, {
      onSuccess: () => setCurrentId(null),
      onError,
    });
  };

  const busy = create.isPending || update.isPending || remove.isPending || downloading || aiDone !== null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      {(create.isPending || aiDone !== null) && <AiWaitLoader wait="cover-letter" done={aiDone !== null} />}
      <div role="dialog" aria-modal="true" aria-labelledby="cover-letter-title" className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-neutral-100 px-6 py-4">
          <div className="min-w-0">
            <h2 id="cover-letter-title" className="text-[17px] font-bold text-neutral-950">
              Cover letter
            </h2>
            <p className="truncate text-[13px] text-neutral-500">
              {jobTitle} at {companyName}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer disabled:opacity-40">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {letters.isPending ? (
            <div className="flex items-center gap-2 text-sm text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading...
            </div>
          ) : writing || !current ? (
            create.isPending ? (
              <div className="flex flex-col items-center py-12 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-accent" />
                <p className="mt-3 text-sm font-semibold text-neutral-900">Writing your letter...</p>
                <p className="mt-1 text-[13px] text-neutral-500">From your resume and this job. It takes about 10 seconds.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-[13.5px] leading-relaxed text-neutral-600">
                  We&apos;ll write it from your resume, matched to what this job asks for, in plain words. Everything in it comes from your resume, and you can edit it after.
                </p>
                {cvs.length > 1 && (
                  <label className="block">
                    <span className="text-[13px] font-semibold text-neutral-800">Write it from</span>
                    <select value={cvId} onChange={(e) => setCvId(e.target.value)} className="mt-1.5 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-900 focus:border-neutral-400 focus:outline-none">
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
                    onChange={(e) => setNotes(e.target.value.slice(0, 1000))}
                    rows={3}
                    placeholder="e.g. I'm relocating to Berlin in March, or I led the payments migration"
                    className="mt-1.5 w-full resize-none rounded-lg border border-neutral-200 px-3 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
                  />
                </label>
              </div>
            )
          ) : (
            <div>
              {list.length > 1 && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {list.map((l, i) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setCurrentId(l.id);
                      }}
                      className={`rounded-full border px-2.5 py-1 text-[12px] font-semibold cursor-pointer ${l.id === current.id ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-200 text-neutral-600 hover:border-neutral-300"}`}
                    >
                      Version {list.length - i}
                    </button>
                  ))}
                </div>
              )}
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={18}
                aria-label="Cover letter text"
                className="w-full resize-y rounded-xl border border-neutral-200 px-4 py-3 font-serif text-[14.5px] leading-relaxed text-neutral-900 focus:border-neutral-400 focus:outline-none"
              />
            </div>
          )}
          {error && <p className="mt-3 text-[13px] font-medium text-red-600">{error}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 px-6 py-4">
          {writing || !current ? (
            <>
              {current && (
                <button type="button" onClick={() => setWriting(false)} disabled={busy} className="rounded-lg px-3 py-2 text-sm font-semibold text-neutral-600 hover:text-neutral-900 cursor-pointer disabled:opacity-50">
                  Back to letter
                </button>
              )}
              <button
                type="button"
                onClick={generate}
                disabled={busy}
                className="ml-auto inline-flex items-center gap-2 rounded-lg bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer disabled:opacity-60"
              >
                {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PenLine className="h-4 w-4" />}
                Write my letter
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={del} disabled={busy} title="Delete this version" className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-red-600 cursor-pointer disabled:opacity-50">
                <Trash2 className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setWriting(true)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-700 hover:border-neutral-300 cursor-pointer disabled:opacity-50">
                <RotateCcw className="h-4 w-4" /> Write another
              </button>
              <div className="ml-auto flex flex-wrap gap-2">
                {dirty && (
                  <button type="button" onClick={save} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-800 hover:border-neutral-300 cursor-pointer disabled:opacity-50">
                    {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Save changes
                  </button>
                )}
                <button type="button" onClick={copy} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-800 hover:border-neutral-300 cursor-pointer disabled:opacity-50">
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
                </button>
                <button type="button" onClick={download} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-950 px-3.5 py-2 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer disabled:opacity-60">
                  {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PDF
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
