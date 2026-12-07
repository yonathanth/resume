"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, Crown, FilePlus2, Loader2, MapPin, Upload, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import { dashboardFlowHref } from "@/lib/flow-url";
import {
  addMatchingResume,
  type AlertFrequency,
  type EmploymentType,
  type JobPreferences,
  type Metro,
  type PreferencesResponse,
  type Seniority,
  type WorkplaceType,
} from "@/lib/jobs-api";
import { JOB_MATCHES_KEY, JOB_PREFERENCES_KEY, useMetros, useSaveJobPreferences } from "@/hooks/use-jobs";
import { ProfessionsInput, addProfession } from "@/components/dashboard/ProfessionsInput";
import { EMPLOYMENT_LABEL, MARKET_COUNTRIES, SENIORITY_LABEL, WORKPLACE_LABEL, countryName } from "./job-format";

const WORKPLACES: Exclude<WorkplaceType, "unknown">[] = ["remote", "hybrid", "onsite"];
const EMPLOYMENT: EmploymentType[] = ["full_time", "part_time", "contract", "internship", "temporary"];
const LEVELS: Seniority[] = ["entry", "mid", "senior", "lead", "executive"];
const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "CHF"];
const RESUME_ACCEPT = ".pdf,.docx,.png,.jpg,.jpeg";

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
        on ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"
      }`}
    >
      {children}
    </button>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[13.5px] font-semibold text-neutral-900">{label}</p>
      {hint && <p className="mt-0.5 text-[12.5px] text-neutral-500">{hint}</p>}
      <div className="mt-2">{children}</div>
    </div>
  );
}

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

const MAX_METROS = 10;

/**
 * Cities to narrow matches to, grouped by country (their chosen countries
 * first), and whether remote jobs still count.
 */
function CitiesField({
  prefs,
  set,
}: {
  prefs: JobPreferences;
  set: <K extends keyof JobPreferences>(key: K, value: JobPreferences[K]) => void;
}) {
  const metros = useMetros();
  const all = metros.data?.items ?? [];
  const byKey = new Map(all.map((m) => [m.key, m]));
  const chosen = new Set(prefs.countries);
  const groups = new Map<string, Metro[]>();
  for (const m of all) {
    if (prefs.metros.includes(m.key)) continue;
    groups.set(m.country, [...(groups.get(m.country) ?? []), m]);
  }
  const countries = [...groups.keys()].sort((a, b) => Number(chosen.has(b)) - Number(chosen.has(a)));

  return (
    <Field label="Cities" hint="Optional. Only jobs in or near these cities. Leave empty for anywhere in the countries above.">
      <div className="flex flex-wrap gap-1.5">
        {prefs.metros.map((key) => {
          const name = byKey.get(key)?.name ?? key;
          return (
            <span key={key} className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 py-1 pl-2.5 pr-1 text-[13px] font-medium text-neutral-800">
              <MapPin className="h-3 w-3 text-neutral-400" />
              {name}
              <button type="button" aria-label={`Remove ${name}`} onClick={() => set("metros", prefs.metros.filter((k) => k !== key))} className="rounded-full p-0.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-800 cursor-pointer">
                <X className="h-3 w-3" />
              </button>
            </span>
          );
        })}
        {prefs.metros.length < MAX_METROS && (
          <select
            aria-label="Add a city"
            value=""
            disabled={metros.isPending}
            onChange={(e) => e.target.value && set("metros", [...prefs.metros, e.target.value])}
            className="rounded-full border border-dashed border-neutral-300 bg-white px-3 py-1 text-[13px] font-medium text-neutral-600 focus:outline-none cursor-pointer"
          >
            <option value="">{metros.isPending ? "Loading cities..." : "+ Add a city"}</option>
            {countries.map((code) => (
              <optgroup key={code} label={countryName(code)}>
                {(groups.get(code) ?? []).map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        )}
      </div>
      {prefs.metros.length > 0 && (
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13px] text-neutral-700">
          <input
            type="checkbox"
            checked={prefs.includeRemote}
            onChange={(e) => set("includeRemote", e.target.checked)}
            className="mt-0.5 h-4 w-4 cursor-pointer rounded border-neutral-300 accent-neutral-950"
          />
          <span>
            <span className="font-semibold text-neutral-900">Also show remote jobs</span>
            <span className="block text-[12.5px] text-neutral-500">Remote jobs you can do from {prefs.countries.length ? "the countries above" : "these cities' countries"}.</span>
          </span>
        </label>
      )}
    </Field>
  );
}

export type PreferenceField = "titles" | "where" | "workplace" | "employment" | "level" | "pay";
const ALL_FIELDS: PreferenceField[] = ["titles", "where", "workplace", "employment", "level", "pay"];

/**
 * What they're looking for: titles, where, workplace, job type, level and pay
 * (or the `show` subset). Shared by the Job preferences window and
 * onboarding's "What are you looking for?" step, so the two never drift.
 */
export function JobPreferencesFields({
  prefs,
  set,
  titleDraft,
  onTitleDraftChange,
  show = ALL_FIELDS,
  titlesId = "job-titles",
}: {
  prefs: JobPreferences;
  set: <K extends keyof JobPreferences>(key: K, value: JobPreferences[K]) => void;
  /** Typed in the titles box but not added yet (counts as added when saved). */
  titleDraft: string;
  onTitleDraftChange: (v: string) => void;
  show?: PreferenceField[];
  titlesId?: string;
}) {
  return (
    <>
      {show.includes("titles") && (
        <Field label="Jobs you're after" hint="Up to 5 titles.">
          <ProfessionsInput id={titlesId} value={prefs.targetTitles} onChange={(v) => set("targetTitles", v)} draft={titleDraft} onDraftChange={onTitleDraftChange} />
        </Field>
      )}

      {show.includes("where") && (
        <Field label="Countries" hint="Leave empty for anywhere in the US, Canada, the UK and Europe.">
          <div className="flex flex-wrap gap-1.5">
            {prefs.countries.map((code) => (
              <span key={code} className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 py-1 pl-2.5 pr-1 text-[13px] font-medium text-neutral-800">
                {countryName(code)}
                <button type="button" aria-label={`Remove ${countryName(code)}`} onClick={() => set("countries", prefs.countries.filter((c) => c !== code))} className="rounded-full p-0.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-800 cursor-pointer">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <select
              aria-label="Add a country"
              value=""
              onChange={(e) => e.target.value && set("countries", [...prefs.countries, e.target.value].slice(0, 15))}
              className="rounded-full border border-dashed border-neutral-300 bg-white px-3 py-1 text-[13px] font-medium text-neutral-600 focus:outline-none cursor-pointer"
            >
              <option value="">+ Add a country</option>
              {MARKET_COUNTRIES.filter((c) => !prefs.countries.includes(c.code)).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </Field>
      )}

      {show.includes("where") && <CitiesField prefs={prefs} set={set} />}

      {show.includes("workplace") && (
        <Field label="Workplace" hint="None picked means any.">
          <div className="flex flex-wrap gap-2">
            {WORKPLACES.map((w) => (
              <Toggle key={w} on={prefs.workplaceTypes.includes(w)} onClick={() => set("workplaceTypes", toggle(prefs.workplaceTypes, w))}>
                {WORKPLACE_LABEL[w]}
              </Toggle>
            ))}
          </div>
        </Field>
      )}

      {show.includes("employment") && (
        <Field label="Job type" hint="None picked means any.">
          <div className="flex flex-wrap gap-2">
            {EMPLOYMENT.map((t) => (
              <Toggle key={t} on={prefs.employmentTypes.includes(t)} onClick={() => set("employmentTypes", toggle(prefs.employmentTypes, t))}>
                {EMPLOYMENT_LABEL[t]}
              </Toggle>
            ))}
          </div>
        </Field>
      )}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {show.includes("level") && (
          <Field label="Level">
            <select
              value={prefs.seniority ?? ""}
              onChange={(e) => set("seniority", (e.target.value || null) as Seniority | null)}
              className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-900 focus:border-neutral-400 focus:outline-none"
            >
              <option value="">From my resume</option>
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {SENIORITY_LABEL[l]}
                </option>
              ))}
            </select>
          </Field>
        )}
        {show.includes("pay") && (
          <Field label="Lowest yearly pay">
            <div className="flex">
              <select
                aria-label="Currency"
                value={prefs.salaryCurrency ?? "USD"}
                onChange={(e) => set("salaryCurrency", e.target.value)}
                className="rounded-l-lg border border-r-0 border-neutral-200 bg-neutral-50 px-2 text-sm text-neutral-700 focus:outline-none"
              >
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                placeholder="Any"
                value={prefs.salaryMin ?? ""}
                onChange={(e) => set("salaryMin", e.target.value ? Math.max(0, Math.round(Number(e.target.value))) : null)}
                className="w-full min-w-0 rounded-r-lg border border-neutral-200 px-3 py-2.5 text-sm text-neutral-900 focus:border-neutral-400 focus:outline-none"
              />
            </div>
          </Field>
        )}
      </div>
    </>
  );
}

/**
 * The resume the window starts on: the one they chose (while it exists),
 * else the one matching uses now, else their newest general (not
 * job-tailored) resume.
 */
function defaultResumeId(data: PreferencesResponse): string | null {
  const exists = (id: string | null | undefined) => (id && data.cvs.some((cv) => cv.id === id) ? id : null);
  return (
    exists(data.preferences.cvDocumentId) ??
    exists(data.matches.source?.kind === "resume" ? data.matches.source.id : null) ??
    data.cvs.find((cv) => !cv.tailored)?.id ??
    data.cvs[0]?.id ??
    null
  );
}

/**
 * What the user wants and what to match on: one of their resumes, or on Pro
 * a career profile. A resume can be uploaded right here (it's read and made
 * the one matching uses). Saving works the matches out again (the caller
 * refreshes them).
 */
export function JobPreferencesModal({
  data,
  isPro,
  onClose,
  onSaved,
  onUpgrade,
  firstTime = false,
}: {
  data: PreferencesResponse;
  isPro: boolean;
  onClose: () => void;
  onSaved: () => void;
  onUpgrade: (reason: string) => void;
  /** The first setup: worded as getting started. */
  firstTime?: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const save = useSaveJobPreferences();
  const start = data.preferences;
  const [prefs, setPrefs] = useState<JobPreferences>({
    ...start,
    targetTitles: start.targetTitles.length ? start.targetTitles : data.suggestedTitles.slice(0, 5),
    cvDocumentId: defaultResumeId(data),
    // A profile chosen while on Pro is kept only while they're on Pro.
    careerProfileId: isPro ? (start.careerProfileId ?? null) : null,
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof JobPreferences>(key: K, value: JobPreferences[K]) => setPrefs((p) => ({ ...p, [key]: value }));

  const hasCv = data.cvs.length > 0;
  const profiles = data.careerProfiles ?? [];

  /** Upload a resume here: read, saved, and made the one matching uses. */
  const upload = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const added = await addMatchingResume(file, "dashboard");
      setPrefs((p) => ({
        ...p,
        cvDocumentId: added.cvDocumentId,
        careerProfileId: null,
        targetTitles: p.targetTitles.length ? p.targetTitles : added.targetTitles.slice(0, 5),
      }));
      await Promise.all([queryClient.invalidateQueries({ queryKey: JOB_PREFERENCES_KEY }), queryClient.invalidateQueries({ queryKey: JOB_MATCHES_KEY })]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't read that resume. Please try another file.");
    } finally {
      setUploading(false);
    }
  };

  // What matching reads, as one select value: "cv:<id>" or "profile:<id>".
  const source = prefs.careerProfileId ? `profile:${prefs.careerProfileId}` : prefs.cvDocumentId ? `cv:${prefs.cvDocumentId}` : "";
  const chooseSource = (value: string) => {
    const [kind, id] = value.split(":");
    if (kind === "profile") {
      if (!isPro) {
        onUpgrade("Match jobs on any of your career profiles with Pro.");
        return;
      }
      setPrefs((p) => ({ ...p, careerProfileId: id }));
    } else setPrefs((p) => ({ ...p, cvDocumentId: id || null, careerProfileId: null }));
  };
  const submit = () => {
    const titles = addProfession(prefs.targetTitles, titleDraft);
    if (!hasCv && !prefs.careerProfileId && titles.length === 0) {
      setError("Add a resume, or at least one job title you're after.");
      return;
    }
    setError(null);
    const body = { ...prefs, targetTitles: titles, salaryCurrency: prefs.salaryMin ? (prefs.salaryCurrency ?? "USD") : null };
    save.mutate(body, {
      onSuccess: onSaved,
      onError: (err) => setError(err instanceof ApiError ? err.message : "Couldn't save your preferences. Please try again."),
    });
  };
  const openFlow = (kind: "create") => router.push(dashboardFlowHref(kind, { from: "/dashboard/jobs" }));

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div role="dialog" aria-modal="true" aria-labelledby="job-prefs-title" className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-neutral-100 px-6 py-4">
          <div>
            <h2 id="job-prefs-title" className="text-[17px] font-bold text-neutral-950">
              {firstTime ? "Find jobs that fit you" : "Job preferences"}
            </h2>
            <p className="text-[13px] text-neutral-500">We match jobs to your resume and what you tell us here.</p>
          </div>
          <button type="button" onClick={onClose} disabled={save.isPending} aria-label="Close" className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <Field
            label="Match jobs to"
            hint={
              hasCv || profiles.length
                ? isPro
                  ? "One of your resumes, or a career profile."
                  : "The resume we match jobs to."
                : "Matches are best with a resume: we compare your skills and experience to each job. Upload the one you have, or build one in a few minutes."
            }
          >
            {data.matches.chosenResumeMissing && !uploading && (
              <p className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] font-medium text-amber-800">
                The resume you chose for matching was deleted. Pick the one we should match jobs to.
              </p>
            )}
            {uploading ? (
              <div className="flex items-center gap-2.5 rounded-lg border border-accent-border bg-accent-soft/40 px-3 py-2.5 text-sm font-medium text-neutral-800">
                <Loader2 className="h-4 w-4 animate-spin text-accent" /> Reading your resume…
              </div>
            ) : hasCv || (isPro && profiles.length > 0) ? (
              <>
                <select
                  aria-label="Match jobs to"
                  value={source}
                  onChange={(e) => chooseSource(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-900 focus:border-neutral-400 focus:outline-none"
                >
                  {hasCv && (
                    <optgroup label="Resumes">
                      {data.cvs.map((cv) => (
                        <option key={cv.id} value={`cv:${cv.id}`}>
                          {cv.title || cv.headline || "Untitled resume"}
                          {cv.headline && cv.title ? ` (${cv.headline})` : ""}
                          {cv.tailored ? " · tailored for one job" : ""}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {profiles.length > 0 && (
                    <optgroup label={isPro ? "Career profiles" : "Career profiles (Pro)"}>
                      {profiles.map((p) => (
                        <option key={p.id} value={`profile:${p.id}`}>
                          {p.title}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <button type="button" onClick={() => fileRef.current?.click()} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-neutral-600 hover:text-neutral-950 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> Upload a different resume
                </button>
              </>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-neutral-950 px-3 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer">
                  <Upload className="h-4 w-4" /> Upload my resume
                </button>
                <button type="button" onClick={() => openFlow("create")} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-neutral-200 px-3 py-2.5 text-sm font-semibold text-neutral-800 hover:border-neutral-300 cursor-pointer">
                  <FilePlus2 className="h-4 w-4" /> Build a resume
                </button>
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept={RESUME_ACCEPT}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void upload(file);
              }}
            />
            {!isPro && profiles.length > 0 && hasCv && (
              <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-neutral-500">
                <Crown className="h-3.5 w-3.5 text-accent-strong" /> With Pro, match jobs to any of your {profiles.length} career profile{profiles.length === 1 ? "" : "s"}.
              </p>
            )}
          </Field>

          <JobPreferencesFields prefs={prefs} set={set} titleDraft={titleDraft} onTitleDraftChange={setTitleDraft} />

          <Field label="Job alerts" hint="An email when new jobs match you.">
            <div className="flex flex-wrap items-center gap-2">
              {(["weekly", "daily", "off"] as AlertFrequency[]).map((f) => (
                <Toggle
                  key={f}
                  on={prefs.alertFrequency === f}
                  onClick={() => (f === "daily" && !isPro ? onUpgrade("Daily job alerts come with Pro.") : set("alertFrequency", f))}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {f === "off" ? "Off" : f === "weekly" ? (
                      <>
                        <Bell className="h-3.5 w-3.5" /> Weekly
                      </>
                    ) : (
                      <>
                        Daily {!isPro && <Crown className="h-3.5 w-3.5" />}
                      </>
                    )}
                  </span>
                </Toggle>
              ))}
            </div>
          </Field>
          {error && <p className="text-[13px] font-medium text-red-600">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-neutral-100 px-6 py-4">
          <button type="button" onClick={onClose} disabled={save.isPending} className="rounded-lg px-4 py-2.5 text-sm font-semibold text-neutral-600 hover:text-neutral-900 cursor-pointer">
            Cancel
          </button>
          <button type="button" onClick={submit} disabled={save.isPending || uploading} className="inline-flex items-center gap-2 rounded-lg bg-neutral-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer disabled:opacity-60">
            {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {firstTime ? "Find my matches" : "Save and update matches"}
          </button>
        </div>
      </div>
    </div>
  );
}
