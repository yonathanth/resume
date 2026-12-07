"use client";

import { canAutoFocus } from "@/lib/autofocus";
import React, { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Bell, Briefcase, Check, FilePlus, Loader2, PenLine, Target, Upload, X } from "lucide-react";
import { ApiError, type AcquisitionSource, type ApiUser, type CareerStage, type SignupIntent, type UpdateMeInput } from "@/lib/api";
import { useUpdateProfile } from "@/hooks/use-auth";
import { JOB_MATCHES_KEY, JOB_PREFERENCES_KEY, useJobPreferences, useSaveJobPreferences } from "@/hooks/use-jobs";
import { addMatchingResume, type JobPreferences, type MatchingResumeResult, type PreferencesResponse } from "@/lib/jobs-api";
import { JobPreferencesFields } from "@/components/jobs/JobPreferencesModal";
import { firstTouch, track } from "@/lib/analytics";
import { peekQuickIntent, saveQuickIntent, type QuickIntent } from "@/lib/quick-links";
import { markFillDetailsFromCv } from "@/lib/finished-cv";
import { setPendingUpload } from "@/lib/pending-upload";
import { FlowModal, StepEyebrow } from "./create-flow/FlowUI";
import { ICON_TONES, type OptionTone } from "./create-flow/OptionCard";
import { ProfessionsInput, addProfession } from "./ProfessionsInput";

type Step = "intent" | "resume" | "looking" | "about" | "career" | "alerts" | "source";

const INPUT_CLASS =
  "w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-accent focus:ring-4 focus:ring-accent/10 transition";
const LABEL_CLASS = "block text-sm font-semibold text-neutral-900 mb-1.5";
const CHIP_CLASS =
  "px-3 py-1.5 rounded-full border text-sm font-medium transition-colors cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-accent/20";
const UPLOAD_ACCEPT = ".pdf,.docx,.png,.jpg,.jpeg";
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const INTENTS: { value: SignupIntent; title: string; description: string; icon: React.ComponentType<{ className?: string }>; tone: OptionTone }[] = [
  { value: "jobs", title: "Find jobs that fit me", description: "See open jobs ranked by how well you fit.", icon: Briefcase, tone: "accent" },
  { value: "improve", title: "I have a resume to improve", description: "Upload it and we'll make it stronger.", icon: PenLine, tone: "violet" },
  { value: "tailor", title: "I'm applying to a specific job", description: "Match your resume to the job posting.", icon: Target, tone: "sky" },
  { value: "create", title: "I want a new resume", description: "Answer a few questions, get a finished resume.", icon: FilePlus, tone: "emerald" },
];

export const CAREER_STAGES: { value: CareerStage; label: string }[] = [
  { value: "student", label: "Student or graduate" },
  { value: "entry", label: "Early career (0–2 yrs)" },
  { value: "mid", label: "Mid-level" },
  { value: "senior", label: "Senior or lead" },
  { value: "career_change", label: "Changing careers" },
];

const SOURCES: { value: AcquisitionSource; label: string }[] = [
  { value: "search", label: "Google or another search" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "reddit", label: "Reddit" },
  { value: "social", label: "Other social media" },
  { value: "friend", label: "A friend or colleague" },
  { value: "school", label: "School or university" },
  { value: "ad", label: "An ad" },
  { value: "other", label: "Somewhere else" },
];

/** Google sign-ups arrive with a full name only — split it as a starting point. */
function initialNames(me: ApiUser): { first: string; last: string } {
  if (me.firstName || me.lastName) return { first: me.firstName ?? "", last: me.lastName ?? "" };
  const parts = (me.fullName ?? "").trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

/** What a button they came in on already said they want (lib/quick-links), as an onboarding answer. */
function intentFromLink(intent: QuickIntent | null): SignupIntent | null {
  if (!intent) return null;
  switch (intent.kind) {
    case "create":
    case "template":
      return "create";
    case "tailor":
    case "improve":
      return intent.kind;
    default:
      // A job, their matches or tracker, a plan: they came for the jobs.
      return "jobs";
  }
}

const EMPTY_PREFERENCES: JobPreferences = {
  targetTitles: [],
  countries: [],
  metros: [],
  includeRemote: true,
  workplaceTypes: [],
  employmentTypes: [],
  seniority: null,
  salaryMin: null,
  salaryCurrency: null,
  cvDocumentId: null,
  careerProfileId: null,
  alertFrequency: "off",
};

function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`${CHIP_CLASS} ${
        selected ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-300 bg-white text-neutral-700 hover:border-neutral-400"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * First-run questions for a new account. What they came to do decides the rest:
 *
 * Find jobs (the default for anyone who came in on a job, their matches or a plan):
 *   1. what brings you here   (skipped when the button they clicked said)
 *   2. your resume            (upload it, or "I don't have one yet"; skipped when
 *                              they added it on the way in, /try/match)
 *   3. what you're looking for (roles, where, workplace, level: the Job
 *                              preferences fields, filled in from the resume)
 *   4. your name              (only if the resume didn't give us one)
 *   5. job alerts             (weekly email, off unless they tick it)
 *   6. how they heard about us (optional)
 *   ...then their matches.
 *
 * A resume flow (improve / tailor / create): what brings you here, name,
 * profession (the headline on new resumes), how they heard about us; then
 * that flow opens. Someone who made a resume on a /try page already gave most
 * of this (completeOnboardingFromCv), so only what's missing is asked.
 *
 * The answers go to the account and the admin's Insights. `onFinished` gets
 * their first name when they complete it (not when they skip it): the
 * dashboard welcomes them with it, then opens where they were headed.
 */
export function OnboardingModal({ me, onFinished }: { me: ApiUser; onFinished?: (firstName: string) => void }) {
  // Which steps apply depends on whether matching already has their resume:
  // wait for that before showing anything (a moment, usually).
  const prefs = useJobPreferences();
  if (prefs.isPending) return null;
  return <OnboardingSteps me={me} prefsData={prefs.data ?? null} onFinished={onFinished} />;
}

function OnboardingSteps({
  me,
  prefsData,
  onFinished,
}: {
  me: ApiUser;
  prefsData: PreferencesResponse | null;
  onFinished?: (firstName: string) => void;
}) {
  const queryClient = useQueryClient();
  const updateProfile = useUpdateProfile();
  const savePreferences = useSaveJobPreferences();
  // Fixed for this run: what we knew as it opened.
  const [start] = useState(() => {
    const fromTry = me.signupSurface === "try";
    const linked = intentFromLink(peekQuickIntent());
    return {
      askIntent: !me.signupIntent && !linked,
      intent: me.signupIntent ?? linked,
      askName: !fromTry || !me.firstName || !me.lastName,
      askProfession: !fromTry || !me.occupationTitle,
      hadResume: Boolean(prefsData?.preferences.cvDocumentId),
    };
  });
  const { askName, askProfession } = start;
  const names = initialNames(me);
  const [intent, setIntent] = useState<SignupIntent | null>(start.intent);
  // "Your resume": added here (read and saved for matching), or skipped.
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState<MatchingResumeResult | null>(null);
  // "What you're looking for": set when they first reach that step, from the
  // preferences as they are then (with the resume's job title in).
  const [looking, setLooking] = useState<JobPreferences | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [alerts, setAlerts] = useState(false);
  const isJobs = intent === "jobs";
  const hasResume = start.hadResume || Boolean(uploaded);
  const namesKnown = Boolean(me.firstName && me.lastName) || Boolean(uploaded?.firstName && uploaded?.lastName);

  const steps: Step[] = [];
  if (start.askIntent) steps.push("intent");
  if (isJobs) {
    if (!start.hadResume) steps.push("resume");
    steps.push("looking");
    if (!namesKnown) steps.push("about");
    steps.push("alerts");
  } else {
    if (askName) steps.push("about");
    if (askProfession) steps.push("career");
  }
  if (!me.acquisitionSource) steps.push("source");
  if (steps.length === 0) steps.push("source");

  const [step, setStep] = useState<Step>(steps[0]);
  const [firstName, setFirstName] = useState(names.first);
  const [lastName, setLastName] = useState(names.last);
  const [professions, setProfessions] = useState<string[]>(me.professions?.length ? me.professions : me.occupationTitle ? [me.occupationTitle] : []);
  // Typed in the profession box but not added yet: counts as added on Continue.
  const [professionDraft, setProfessionDraft] = useState("");
  const allProfessions = addProfession(professions, professionDraft);
  const [source, setSource] = useState<AcquisitionSource | null>(me.acquisitionSource);
  const [sourceDetail, setSourceDetail] = useState(me.acquisitionDetail ?? "");
  // "I have a resume to improve": the file, handed to the Improve flow when they finish.
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const stepIndex = Math.max(0, steps.indexOf(step));
  const isLast = stepIndex === steps.length - 1;

  // Where people drop off, step by step (admin Insights).
  useEffect(() => {
    track("onboarding_step_viewed", { step });
  }, [step]);

  // With their resume uploaded (to improve), name and profession come from it; otherwise they're needed.
  const usingCv = Boolean(cvFile) && intent === "improve";
  const nameValid = usingCv || !askName || (firstName.trim().length > 0 && lastName.trim().length > 0);
  const professionValid = usingCv || !askProfession || allProfessions.length > 0;
  // Until they edit it, "What you're looking for" shows the preferences as they
  // are now: filled in even when it's the first step (after the quick start).
  const lookingNow = looking ?? initialLooking();
  const lookingTitles = addProfession(lookingNow.targetTitles, titleDraft);
  const canContinue =
    step === "intent"
      ? intent !== null
      : step === "resume"
        ? Boolean(uploaded) && !uploading
        : step === "looking"
          ? hasResume || lookingTitles.length > 0
          : step === "about"
            ? nameValid
            : step === "career"
              ? professionValid
              : true;

  /** The preferences to start "What you're looking for" from: as saved, with titles suggested if there are none. */
  function initialLooking(): JobPreferences {
    const saved = prefsData?.preferences ?? EMPTY_PREFERENCES;
    const suggested = prefsData?.suggestedTitles.length ? prefsData.suggestedTitles : (me.professions ?? []);
    return { ...saved, targetTitles: saved.targetTitles.length ? saved.targetTitles : suggested.slice(0, 5) };
  }
  const setLookingField = <K extends keyof JobPreferences>(key: K, value: JobPreferences[K]) =>
    setLooking((p) => ({ ...(p ?? initialLooking()), [key]: value }));

  // "Your resume": read and saved for matching right away (not charged as a free AI resume).
  const uploadResume = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("That file is over 10MB. Try a smaller PDF or Word file.");
      return;
    }
    setUploading(true);
    try {
      const result = await addMatchingResume(file, "dashboard");
      setUploaded(result);
      if (!firstName.trim() && result.firstName) setFirstName(result.firstName);
      if (!lastName.trim() && result.lastName) setLastName(result.lastName);
      await queryClient.invalidateQueries({ queryKey: JOB_PREFERENCES_KEY });
      queryClient.invalidateQueries({ queryKey: JOB_MATCHES_KEY });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't read your resume just now. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const pickFile = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("That file is over 10MB. Try a smaller PDF or Word file.");
      return;
    }
    setCvFile(file);
  };

  const submit = async (skipAll = false) => {
    setError(null);
    const attribution = firstTouch() as Record<string, string> | undefined;
    // Job seekers: what they're looking for, and alerts as they chose (off unless ticked).
    const jobTitles = isJobs ? lookingTitles : [];
    if (isJobs && !skipAll) {
      const base = looking ?? initialLooking();
      try {
        await savePreferences.mutateAsync({
          ...base,
          targetTitles: jobTitles,
          cvDocumentId: uploaded?.cvDocumentId ?? prefsData?.preferences.cvDocumentId ?? base.cvDocumentId,
          alertFrequency: alerts ? "weekly" : "off",
          salaryCurrency: base.salaryMin ? (base.salaryCurrency ?? "USD") : null,
        });
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Could not save your job preferences. Please try again.");
        return;
      }
    }
    // A job seeker's roles double as the professions on their resumes, if they have none yet.
    const professionsToSave = isJobs ? (me.professions?.length ? [] : jobTitles.slice(0, 3)) : askProfession ? allProfessions : [];
    const answers: UpdateMeInput = skipAll
      ? { completeOnboarding: true, signupSurface: "dashboard", signupAttribution: attribution }
      : {
          ...((askName || isJobs) && firstName.trim() && lastName.trim() ? { firstName: firstName.trim(), lastName: lastName.trim() } : {}),
          ...(professionsToSave.length ? { professions: professionsToSave } : {}),
          ...(intent ? { signupIntent: intent } : {}),
          acquisitionSource: source,
          acquisitionDetail: source === "other" && sourceDetail.trim() ? sourceDetail.trim() : null,
          signupSurface: "dashboard",
          signupAttribution: attribution,
          completeOnboarding: true,
        };
    try {
      await updateProfile.mutateAsync(answers);
      if (skipAll) {
        track("onboarding_skipped", { step });
        return;
      }
      // Where they go once the welcome is over (QuickLinkLauncher): their
      // matches, or the flow they picked, unless a link they came in on
      // already asked for something.
      if (intent && !peekQuickIntent()) saveQuickIntent(intent === "jobs" ? { kind: "open", path: "/dashboard/jobs" } : { kind: intent });
      if (cvFile && usingCv) {
        setPendingUpload(cvFile);
        markFillDetailsFromCv();
      }
      // The saved user no longer needs onboarding, so the dashboard stops rendering this.
      onFinished?.(firstName.trim() || names.first);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your answers. Please try again.");
    }
  };

  const next = () => {
    if (!canContinue) return;
    if (isLast) {
      void submit();
      return;
    }
    const upcoming = steps[stepIndex + 1];
    if (upcoming === "looking" && !looking) setLooking(initialLooking());
    setStep(upcoming);
  };
  const busy = updateProfile.isPending || savePreferences.isPending;

  const eyebrow = stepIndex === 0 ? "Welcome to gomoxie" : isLast ? "Last step" : `Step ${stepIndex + 1} of ${steps.length}`;

  return (
    <FlowModal stepKey={step}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        {/* Progress */}
        {steps.length > 1 && (
          <div className="flex items-center gap-1.5 mb-6" aria-hidden="true">
            {steps.map((s, i) => (
              <span
                key={s}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === stepIndex ? "w-8 bg-accent" : i < stepIndex ? "w-4 bg-accent-border" : "w-4 bg-neutral-200"
                }`}
              />
            ))}
          </div>
        )}

        {step === "intent" && (
          <>
            <StepEyebrow>{eyebrow}</StepEyebrow>
            <h2 className="text-2xl font-bold tracking-tight text-neutral-950">What brings you here?</h2>
            <p className="mt-1.5 text-sm text-neutral-500">We&apos;ll take you straight there when you&apos;re done.</p>
            <div role="radiogroup" aria-label="What brings you here?" className="mt-6 space-y-2.5">
              {INTENTS.map(({ value, title, description, icon: Icon, tone }) => {
                const selected = intent === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setIntent(value)}
                    className={`w-full p-4 rounded-xl border text-left flex items-center gap-4 transition-colors cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-accent/20 ${
                      selected ? "border-neutral-950 bg-neutral-50 ring-1 ring-neutral-950" : "border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50/60"
                    }`}
                  >
                    <span className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center bg-gradient-to-b border ${ICON_TONES[tone]}`}>
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-neutral-950">{title}</span>
                      <span className="block text-sm text-neutral-500 mt-0.5 leading-snug">{description}</span>
                    </span>
                    <span
                      className={`w-5 h-5 shrink-0 rounded-full border flex items-center justify-center ${
                        selected ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-300"
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {step === "about" && (
          <>
            <StepEyebrow>{eyebrow}</StepEyebrow>
            <h2 className="text-2xl font-bold tracking-tight text-neutral-950">{isJobs ? "What's your name?" : "Let's start with your name"}</h2>
            <p className="mt-1.5 text-sm text-neutral-500">It goes on your resumes and cover letters, so you won&apos;t have to type it each time.</p>

            {intent === "improve" && (
              <div className="mt-5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 p-4">
                <input
                  ref={fileInput}
                  type="file"
                  accept={UPLOAD_ACCEPT}
                  className="hidden"
                  onChange={(e) => {
                    pickFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                {cvFile ? (
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 shrink-0 rounded-lg flex items-center justify-center bg-emerald-50 border border-emerald-200 text-emerald-700">
                      <Check className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-neutral-900 truncate">{cvFile.name}</p>
                      <p className="text-xs text-neutral-500">We&apos;ll improve it next, and fill in your details from it.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCvFile(null)}
                      title="Remove file"
                      aria-label="Remove file"
                      className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    className="w-full flex items-center gap-3 text-left cursor-pointer group"
                  >
                    <span className="w-9 h-9 shrink-0 rounded-lg flex items-center justify-center bg-white border border-neutral-200 text-neutral-600 group-hover:border-neutral-400">
                      <Upload className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-neutral-900">Upload your resume instead</span>
                      <span className="block text-xs text-neutral-500">PDF, Word or a photo. We&apos;ll fill in your details from it.</span>
                    </span>
                  </button>
                )}
              </div>
            )}

            <div className={`mt-5 ${usingCv ? "opacity-60" : ""}`}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="onb-first" className={LABEL_CLASS}>
                    First name {usingCv && <span className="font-normal text-neutral-400">· optional</span>}
                  </label>
                  <input
                    id="onb-first"
                    autoFocus={!usingCv && canAutoFocus()}
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="onb-last" className={LABEL_CLASS}>
                    Last name {usingCv && <span className="font-normal text-neutral-400">· optional</span>}
                  </label>
                  <input
                    id="onb-last"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {step === "career" && (
          <>
            <StepEyebrow>{eyebrow}</StepEyebrow>
            <h2 className="text-2xl font-bold tracking-tight text-neutral-950">What do you do?</h2>
            <p className="mt-1.5 text-sm text-neutral-500">Your main profession becomes the headline on new resumes.</p>

            {/* Not faded as a whole when it's optional: opacity would also make the suggestions
                dropdown see-through over the text behind it. Only the label is muted. */}
            <div className="mt-5">
                <label htmlFor="onb-profession" className={`${LABEL_CLASS} ${usingCv ? "opacity-60" : ""}`}>
                  Your profession{" "}
                  <span className="font-normal text-neutral-400">
                    {usingCv ? "· optional, we'll take it from your resume" : "· add more than one if you work in several fields"}
                  </span>
                </label>
                <ProfessionsInput
                  id="onb-profession"
                  autoFocus={!usingCv && canAutoFocus()}
                  value={professions}
                  onChange={setProfessions}
                  draft={professionDraft}
                  onDraftChange={setProfessionDraft}
                />
            </div>
          </>
        )}

        {step === "resume" && (
          <>
            <StepEyebrow>{eyebrow}</StepEyebrow>
            <h2 className="text-2xl font-bold tracking-tight text-neutral-950">Add your resume</h2>
            <p className="mt-1.5 text-sm text-neutral-500">We match jobs to your experience and skills, and fill in your details from it.</p>
            <input
              ref={fileInput}
              type="file"
              accept={UPLOAD_ACCEPT}
              className="hidden"
              onChange={(e) => {
                void uploadResume(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {uploaded ? (
              <div className="mt-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-700">
                  <Check className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-neutral-900">{uploaded.title}</p>
                  <p className="text-xs text-neutral-600">Read and saved. We&apos;ll match jobs to it.</p>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
                className="mt-6 flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-neutral-300 bg-white px-6 py-8 text-center transition-colors hover:border-accent-light hover:bg-accent-soft/30 disabled:cursor-wait disabled:opacity-80"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
                  {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
                </span>
                <span className="text-sm font-semibold text-neutral-900">{uploading ? "Reading your resume..." : "Upload my resume"}</span>
                <span className="text-xs text-neutral-500">{uploading ? "This takes about 20 seconds." : "PDF, Word (.docx) or a photo"}</span>
              </button>
            )}
            {!uploaded && !uploading && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  if (!looking) setLooking(initialLooking());
                  setStep(steps[stepIndex + 1]);
                }}
                className="mt-3 w-full text-center text-sm font-medium text-neutral-500 underline decoration-neutral-300 underline-offset-2 hover:text-neutral-900 cursor-pointer"
              >
                I don&apos;t have one yet
              </button>
            )}
          </>
        )}

        {step === "looking" && (
          <>
            <StepEyebrow>{eyebrow}</StepEyebrow>
            <h2 className="text-2xl font-bold tracking-tight text-neutral-950">What are you looking for?</h2>
            <p className="mt-1.5 text-sm text-neutral-500">
              {hasResume ? "We rank jobs by these and your resume." : "Add the jobs you're after, and we'll find them."} You can change this anytime.
            </p>
            <div className="mt-6 space-y-5">
              <JobPreferencesFields
                prefs={lookingNow}
                set={setLookingField}
                titleDraft={titleDraft}
                onTitleDraftChange={setTitleDraft}
                show={["titles", "where", "workplace", "level"]}
                titlesId="onb-job-titles"
              />
            </div>
          </>
        )}

        {step === "alerts" && (
          <>
            <StepEyebrow>{eyebrow}</StepEyebrow>
            <h2 className="text-2xl font-bold tracking-tight text-neutral-950">Want new matches by email?</h2>
            <p className="mt-1.5 text-sm text-neutral-500">The best new jobs for you, once a week. Change it or turn it off anytime.</p>
            <button
              type="button"
              role="checkbox"
              aria-checked={alerts}
              onClick={() => setAlerts((a) => !a)}
              className={`mt-6 flex w-full items-center gap-4 rounded-xl border p-4 text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-accent/20 ${
                alerts ? "border-neutral-950 bg-neutral-50 ring-1 ring-neutral-950" : "border-neutral-200 bg-white hover:border-neutral-300"
              }`}
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-gradient-to-b ${ICON_TONES.accent}`}>
                <Bell className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-neutral-950">Email me new matches every week</span>
                <span className="mt-0.5 block text-sm leading-snug text-neutral-500">Every email has a one-click unsubscribe.</span>
              </span>
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${alerts ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-300"}`}>
                {alerts && <Check className="h-3 w-3" />}
              </span>
            </button>
          </>
        )}

        {step === "source" && (
          <>
            <StepEyebrow>{eyebrow}</StepEyebrow>
            <h2 className="text-2xl font-bold tracking-tight text-neutral-950">How did you hear about us?</h2>
            <p className="mt-1.5 text-sm text-neutral-500">Optional. It helps us reach more people like you.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {SOURCES.map(({ value, label }) => (
                <Chip key={value} selected={source === value} onClick={() => setSource(source === value ? null : value)}>
                  {label}
                </Chip>
              ))}
            </div>
            {source === "other" && (
              <div className="mt-4">
                <label htmlFor="onb-source-detail" className="sr-only">
                  Where did you hear about us?
                </label>
                <input
                  id="onb-source-detail"
                  autoFocus={canAutoFocus()}
                  maxLength={120}
                  value={sourceDetail}
                  onChange={(e) => setSourceDetail(e.target.value)}
                  placeholder="Where was it?"
                  className={INPUT_CLASS}
                />
              </div>
            )}
          </>
        )}

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        <div className="mt-8 flex items-center gap-3">
          {stepIndex > 0 && (
            <button
              type="button"
              onClick={() => setStep(steps[stepIndex - 1])}
              className="px-4 py-2.5 rounded-lg border border-neutral-300 bg-white text-sm font-semibold text-neutral-700 hover:border-neutral-400 transition-colors cursor-pointer"
            >
              Back
            </button>
          )}
          <button
            type="submit"
            disabled={!canContinue || busy}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-neutral-950 text-white text-sm font-semibold hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {isLast ? (busy ? "Saving..." : isJobs ? "See my matches" : step === "source" && !source ? "Skip and finish" : "Finish") : "Continue"}
            {!busy && <ArrowRight className="w-4 h-4" />}
          </button>
        </div>

        <button
          type="button"
          onClick={() => submit(true)}
          disabled={busy || uploading}
          className="mt-4 w-full text-center text-xs font-medium text-neutral-400 hover:text-neutral-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          Skip setup, I&apos;ll add these later in Account settings
        </button>
      </form>
    </FlowModal>
  );
}
