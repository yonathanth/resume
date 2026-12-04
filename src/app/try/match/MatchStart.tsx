"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FileText, UploadCloud } from "lucide-react";
import { AccountGateProvider, useAccountGate } from "@/components/account-gate/AccountGate";
import { Moxie, MoxieLoader } from "@/components/moxie";
import { addMatchingResume } from "@/lib/jobs-api";
import { ApiError, hasSession } from "@/lib/api";
import { peekHeroHandoff, takeHeroHandoff } from "@/lib/hero-handoff";
import { forgetPreviousAccount } from "@/lib/browser-account";

const ACCEPT = ".pdf,.docx,.png,.jpg,.jpeg";
const ACCEPTED = /\.(pdf|docx|png|jpe?g)$/i;

/**
 * Upload a resume, see your matches. The file comes from Moxie's quick start
 * (or is picked here); signing up happens in a pop-up over the page, so the
 * file is still here afterwards. Then the resume is read, made the one job
 * matching uses (POST /jobs/resume), and they land on their matches, where
 * onboarding asks what they're looking for.
 *
 * With a file from the quick start, they never see the upload form: Moxie
 * holds their resume (with the sign-up over her when they need an account),
 * then reads it.
 */
export function MatchStart() {
  // If Google has to take over the whole tab (pop-up blocked), the file is
  // lost: they land on the Jobs page, and onboarding asks for the resume there.
  return (
    <AccountGateProvider fallbackIntent={{ kind: "open", path: "/dashboard/jobs" }}>
      <MatchStartInner />
    </AccountGateProvider>
  );
}

function MatchStartInner() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { requireAccount } = useAccountGate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(() => peekHeroHandoff()?.file ?? null);
  // "handoff": a file from the quick start, waiting on sign-up (or about to be read).
  const [state, setState] = useState<"handoff" | "pick" | "reading" | "done">(() => (peekHeroHandoff()?.file ? "handoff" : "pick"));
  const [error, setError] = useState<string | null>(null);

  const run = async (picked: File) => {
    setError(null);
    if (!ACCEPTED.test(picked.name)) {
      setError("Use a PDF, a Word file (.docx) or a photo of your resume.");
      return;
    }
    setFile(picked);
    if (!(await requireAccount())) {
      // Closed the sign-up: back to the form, their file still picked.
      setState("pick");
      return;
    }
    setState("reading");
    try {
      await addMatchingResume(picked, "try");
      // Their account, preferences and matches are all new.
      await queryClient.invalidateQueries();
      setState("done");
      window.setTimeout(() => router.replace("/dashboard/jobs"), 1400);
    } catch (err) {
      setState("pick");
      setError(err instanceof ApiError ? err.message : "We couldn't read your resume just now. Please try again.");
    }
  };

  // The file Moxie was handed, once, as the page opens. Signed out, whatever
  // an earlier account left in this browser isn't this visitor's.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!hasSession()) forgetPreviousAccount();
    const handed = takeHeroHandoff()?.file;
    // Next tick: the page draws first, then the sign-up (or reading) takes over.
    if (handed) window.setTimeout(() => void run(handed), 0);
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state === "handoff") {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center bg-[#fbfbfb] px-6 text-center">
        <Moxie animation="read" size={150} decorative />
        <p className="mt-4 text-lg font-bold tracking-tight text-neutral-950">Got your resume!</p>
        {file && (
          <p className="mt-1 inline-flex max-w-full items-center gap-1.5 text-[13.5px] text-neutral-500">
            <FileText className="h-4 w-4 shrink-0" />
            <span className="truncate">{file.name}</span>
          </p>
        )}
        <p className="mt-3 max-w-xs text-[14px] leading-relaxed text-neutral-500">Create your free account and Moxie finds the jobs that fit you.</p>
      </div>
    );
  }

  if (state !== "pick") {
    return (
      <MoxieLoader
        animation="read"
        messages={["Reading your resume…", "Picking out your experience and skills…", "Finding jobs that fit you…"]}
        done={state === "done"}
        doneMessage="Your matches are ready!"
      />
    );
  }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-[#fbfbfb] px-4 py-16">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 inline-flex items-center gap-1 text-[13px] font-semibold text-neutral-500 hover:text-neutral-900">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-950 sm:text-3xl">See jobs that fit you</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-neutral-500">
          Upload your resume. We read it and rank open jobs by how well you fit, with the reasons.
        </p>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void run(dropped);
          }}
          className="mt-6 flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-300 bg-white px-6 py-10 text-center transition-colors hover:border-accent-light hover:bg-accent-soft/30"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
            {file ? <FileText className="h-6 w-6" /> : <UploadCloud className="h-6 w-6" />}
          </span>
          <span className="text-[15px] font-semibold text-neutral-900">{file ? file.name : "Upload my resume"}</span>
          <span className="text-[13px] text-neutral-500">{file ? "Click to pick a different file" : "PDF, Word (.docx) or a photo"}</span>
        </button>
        {file && !error && (
          <button
            type="button"
            onClick={() => void run(file)}
            className="mt-3 w-full rounded-xl bg-neutral-950 py-3 text-[14.5px] font-semibold text-white transition-colors hover:bg-neutral-800 cursor-pointer"
          >
            See my matches
          </button>
        )}
        {error && <p className="mt-3 text-center text-[13px] font-medium text-red-600">{error}</p>}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = "";
            if (picked) void run(picked);
          }}
        />

        <p className="mt-6 text-center text-[13.5px] text-neutral-500">
          No resume yet?{" "}
          <Link href="/try/create" className="font-semibold text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-900">
            Build one with AI
          </Link>
        </p>
      </div>
    </div>
  );
}
