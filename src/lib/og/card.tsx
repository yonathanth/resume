import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import { SITE } from "@/lib/site";
import { MOXIE_SVG } from "./moxie-art.generated";

// Share images (Open Graph / Twitter cards), 1200 × 630: the page's message
// in big type on the left; on the right either the jobs that fit you (ranked
// matches, like the landing hero) or a real resume template, with Moxie
// beside it holding whatever fits the page. Each job has its own card too
// (jobOgCard). Built with next/og (Satori): flexbox and inline styles only.

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

const INK = "#0a0a0a";
const FAINT = "#a3a3a3";
/** The brand orange and its lighter tint (--accent and --accent-light in globals.css). */
const ACCENT = SITE.accent;
const ACCENT_LIGHT = "#ff9b60";

/** What Moxie holds. Each shows parts of her artwork that are hidden at rest. */
export type MoxiePose = "folder" | "pencil" | "magnifier" | "glasses" | "editor" | "crown" | "pdf" | "plain";

const POSE_PARTS: Record<MoxiePose, string[]> = {
  folder: ["hugFiles"],
  pencil: ["pencil"],
  magnifier: ["magnifier"],
  glasses: ["glassesL", "glassesR", "glassesBridge"],
  editor: ["glassesL", "glassesR", "glassesBridge", "pencil"],
  crown: ["crown"],
  pdf: ["pdfFile"],
  plain: [],
};

/**
 * Her eyes: each eye's centre. At rest her pupils (and their glints) look
 * down and to the side; on a share card she looks straight at whoever sees
 * it, so each pupil sits in the middle of its eye, with the glint up and to
 * its right as before.
 */
const EYES = [
  { pupil: "pupilL", glint: "glintL", cx: 264, cy: 172 },
  { pupil: "pupilR", glint: "glintR", cx: 346, cy: 164 },
];
function lookAtViewer(svg: string): string {
  return EYES.reduce(
    (out, eye) =>
      out
        .replace(new RegExp(`(data-part="${eye.pupil}"><circle )cx="[\\d.]+" cy="[\\d.]+"`), `$1cx="${eye.cx}" cy="${eye.cy}"`)
        .replace(new RegExp(`(data-part="${eye.glint}"><circle )cx="[\\d.]+" cy="[\\d.]+"`), `$1cx="${eye.cx + 8}" cy="${eye.cy - 9}"`),
    svg
  );
}

/** Moxie in a pose, looking at the viewer, as an image the card can draw. */
function moxieImage(pose: MoxiePose): string {
  const svg = POSE_PARTS[pose].reduce(
    (out, part) => out.replace(new RegExp(`(data-part="${part}"[^>]*?)style="opacity:0"`, "g"), "$1"),
    lookAtViewer(MOXIE_SVG)
  );
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/**
 * A template's first page (its sample resume) as a data URI, from the static
 * pictures in assets/og/templates/ — so cards never wait on the backend.
 * Null for a template without one. Re-render them (resume-back/scripts/
 * render-frontend-template-pictures.ts) when a template's look changes.
 */
const pictures = new Map<string, Promise<string | null>>();
export function templatePicture(id: string): Promise<string | null> {
  if (!/^[a-z0-9-]+$/.test(id)) return Promise.resolve(null);
  let picture = pictures.get(id);
  if (!picture) {
    picture = readFile(join(process.cwd(), "assets/og/templates", `${id}.png`)).then(
      (png) => `data:image/png;base64,${png.toString("base64")}`,
      () => null
    );
    pictures.set(id, picture);
  }
  return picture;
}

/** The template behind Moxie on cards that don't show a template of their own. */
const DEFAULT_TEMPLATE = "spark";

let fontsPromise: Promise<{ regular: Buffer; bold: Buffer }> | null = null;
function fonts() {
  fontsPromise ??= Promise.all([
    readFile(join(process.cwd(), "assets/og/Geist-Regular.ttf")),
    readFile(join(process.cwd(), "assets/og/Geist-Bold.ttf")),
  ]).then(([regular, bold]) => ({ regular, bold }));
  return fontsPromise;
}

/** A real template's first page, in a frame. */
function TemplateSheet({ src }: { src: string }) {
  return (
    <div
      style={{
        display: "flex",
        width: 346,
        height: 489,
        background: "white",
        borderRadius: 10,
        border: "1px solid #e5e5e5",
        overflow: "hidden",
        boxShadow: "0 24px 60px -24px rgba(10,10,10,0.35)",
        transform: "rotate(2deg)",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- next/og draws plain <img> */}
      <img src={src} width={346} height={489} alt="" style={{ width: 346, height: 489 }} />
    </div>
  );
}

/**
 * One line of the heading, never wrapping. The accent words (when they're on
 * this line) are drawn like the landing hero's: slanted, in the brand orange,
 * with a hand-drawn underline.
 */
function HeadingLine({ line, accent }: { line: string; accent?: string }) {
  const at = accent ? line.indexOf(accent) : -1;
  if (!accent || at === -1) return <div style={{ display: "flex", whiteSpace: "nowrap" }}>{line}</div>;

  const before = line.slice(0, at).trimEnd();
  const after = line.slice(at + accent.length).trimStart();
  const gap = "0.24em"; // a space's width, since Satori trims spaces at the ends of text
  return (
    <div style={{ display: "flex", whiteSpace: "nowrap", alignItems: "baseline" }}>
      {before && <span style={{ marginRight: gap }}>{before}</span>}
      <span style={{ display: "flex", position: "relative", color: ACCENT, transform: "skewX(-9deg)" }}>
        {accent}
        <svg
          viewBox="0 0 200 14"
          preserveAspectRatio="none"
          style={{ position: "absolute", left: 0, bottom: "-0.06em", width: "100%", height: "0.2em" }}
        >
          <path d="M3 10 C 45 4, 110 2, 197 7" fill="none" stroke={ACCENT_LIGHT} strokeWidth="5" strokeLinecap="round" />
        </svg>
      </span>
      {after && <span style={{ marginLeft: line[at + accent.length] === " " ? "0.2em" : 0 }}>{after}</span>}
    </div>
  );
}

/**
 * Lucide icons, drawn inline: lucide-react's components are client-only, so
 * a share image (rendered on the server) can't call them. Same paths, same strokes.
 */
const ICON_PATHS = {
  mapPin: ["M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0", "M15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0"],
  flame: ["M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"],
  fileCheck: ["M10.5 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v6", "M14 2v5a1 1 0 0 0 1 1h5", "m14 20 2 2 4-4"],
  penLine: ["M13 21h8", "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"],
  check: ["M20 6 9 17l-5-5"],
} as const;

function Icon({ name, size, color, strokeWidth = 2 }: { name: keyof typeof ICON_PATHS; size: number; color: string; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {ICON_PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Match score colors, as in the app (scoreTone in components/jobs/job-format.ts). */
function scoreColors(score: number) {
  return score >= 75 ? { text: "#047857", bg: "#ecfdf5", border: "#a7f3d0" } : { text: "#b45309", bg: "#fffbeb", border: "#fde68a" };
}

/** The employer's tile colors, picked the same way as the app's (getAvatarColor in lib/utils). */
const TILE_COLORS = ["#059669", "#0d9488", "#0e7490", "#4d7c0f", "#15803d", "#57534e", "#475569"];
function tileColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return TILE_COLORS[Math.abs(hash) % TILE_COLORS.length];
}

/** The employer's initial on a colored tile (job boards give no logos). */
function CompanyTile({ name, size }: { name: string; size: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: Math.round(size * 0.24),
        background: tileColor(name),
        color: "white",
        fontSize: Math.round(size * 0.46),
        fontWeight: 700,
      }}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );
}

// What matches look like in the app, as on the landing hero. Made-up employers: an illustration, not listings.
const SAMPLE_MATCHES = [
  { title: "Registered Nurse, Outpatient", company: "Northbridge Health", place: "Denver, CO", score: 91, isNew: true },
  { title: "Store Manager", company: "Harbor & Field", place: "London, UK", score: 84, isNew: false },
  { title: "Backend Engineer", company: "Lumen Logistics", place: "Berlin, DE", score: 78, isNew: true },
];

const PANEL_SHADOW = "0 30px 70px -35px rgba(15,17,21,0.45)";
const CHIP = { display: "flex", alignItems: "center", gap: 7, padding: "7px 14px", borderRadius: 999, border: "1px solid #e5e5e5", background: "white", fontSize: 20, color: "#404040" } as const;

/** Ranked matches, with what's ready to send for the top one pinned to the corner. */
function MatchesPanel() {
  return (
    <div style={{ display: "flex", position: "relative", width: 420, paddingTop: 64, marginRight: 40, marginBottom: 110 }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: 420,
          background: "white",
          borderRadius: 18,
          border: "1px solid #e5e5e5",
          overflow: "hidden",
          boxShadow: PANEL_SHADOW,
        }}
      >
        <div style={{ display: "flex", padding: "16px 22px", borderBottom: "1px solid #f5f5f5", fontSize: 18, fontWeight: 700 }}>Your matches</div>
        {SAMPLE_MATCHES.map((m, i) => {
          const tone = scoreColors(m.score);
          return (
            <div
              key={m.title}
              style={{
                display: "flex",
                flexDirection: "column",
                position: "relative",
                padding: "12px 22px",
                borderBottom: i < SAMPLE_MATCHES.length - 1 ? "1px solid #f5f5f5" : "none",
                background: i === 0 ? "#fff6f1" : "white",
              }}
            >
              {i === 0 && <div style={{ display: "flex", position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: ACCENT }} />}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 24 }}>
                {m.isNew ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 14, fontWeight: 700, color: "#e2470b" }}>
                    <Icon name="flame" size={14} color="#e2470b" strokeWidth={2.5} />
                    New
                  </div>
                ) : (
                  <div style={{ display: "flex" }} />
                )}
                <div style={{ display: "flex", padding: "2px 10px", borderRadius: 999, border: `1px solid ${tone.border}`, background: tone.bg, color: tone.text, fontSize: 14, fontWeight: 700 }}>
                  {`${m.score}% match`}
                </div>
              </div>
              <div style={{ display: "flex", marginTop: 4, fontSize: 19, fontWeight: 700, letterSpacing: "-0.01em" }}>{m.title}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 15, color: "#737373" }}>
                <CompanyTile name={m.company} size={26} />
                <span style={{ color: "#404040", fontWeight: 700 }}>{m.company}</span>
                <span>·</span>
                <Icon name="mapPin" size={14} color="#737373" />
                <span>{m.place}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Ready to send, for the top match */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          top: 0,
          right: -34,
          width: 214,
          padding: 12,
          background: "white",
          borderRadius: 16,
          border: "1px solid #e5e5e5",
          boxShadow: "0 24px 50px -20px rgba(15,17,21,0.35)",
          transform: "rotate(2.5deg)",
        }}
      >
        <div style={{ display: "flex", padding: "0 4px", fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", color: FAINT }}>READY TO SEND</div>
        {[
          { icon: "fileCheck" as const, label: "Resume", state: "Tailored" },
          { icon: "penLine" as const, label: "Cover letter", state: "Written" },
        ].map(({ icon, label, state }) => (
          <div key={label} style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 7, padding: "6px 8px", borderRadius: 12, background: "#fafafa" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 30, height: 30, borderRadius: 9, background: "#fff1ea" }}>
              <Icon name={icon} size={17} color={ACCENT} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.15 }}>{label}</span>
              <span style={{ fontSize: 12, color: "#737373", lineHeight: 1.15 }}>{state}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 18, height: 18, borderRadius: 999, background: "#10b981" }}>
              <Icon name="check" size={11} color="white" strokeWidth={3.5} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Brand at the top, the page's message in the middle, the address at the bottom; a picture on the right. */
async function frame({ left, right }: { left: ReactNode; right: ReactNode }) {
  const { regular, bold } = await fonts();
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          fontFamily: "Geist",
          color: INK,
          // One smooth wash, no shapes: white behind the words, warming to soft peach behind the picture.
          background: "linear-gradient(100deg, #ffffff 0%, #fffcfa 50%, #fff3ec 100%)",
          position: "relative",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 690, padding: "64px 0 56px 72px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- next/og draws plain <img> */}
            <img src={moxieImage("plain")} width={44} height={44} alt="" />
            <span style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.02em" }}>{SITE.name}</span>
          </div>
          {left}
          <div style={{ display: "flex", fontSize: 22, color: FAINT }}>{SITE.url.replace(/^https?:\/\//, "")}</div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", position: "relative" }}>{right}</div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Geist", data: regular, weight: 400, style: "normal" },
        { name: "Geist", data: bold, weight: 700, style: "normal" },
      ],
    }
  );
}

/** Moxie in the bottom-right corner, beside the picture. */
function CornerMoxie({ pose, size = 220 }: { pose: MoxiePose; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- next/og draws plain <img>
  return <img src={moxieImage(pose)} width={size} height={size} alt="" style={{ position: "absolute", right: -6, bottom: -6 }} />;
}

export interface OgCardInput {
  pose: MoxiePose;
  /** The heading, always two lines, like the landing page's hero. */
  lines: [string, string];
  /** The words in `lines` drawn like the hero's accent: slanted, orange, underlined. */
  accent?: string;
  /** What's on the right: ranked job matches, or a resume template (the default). */
  visual?: "matches" | "resume";
  /** For the resume visual, a template preview (data URI or URL); without one, the Spark template. */
  templateImage?: string | null;
  /** Hide Moxie (she still signs it, small, by the brand name). */
  quietMoxie?: boolean;
}

export async function ogCard({ lines, accent, pose, visual = "resume", templateImage, quietMoxie = false }: OgCardInput) {
  const sheet = visual === "resume" ? (templateImage ?? (await templatePicture(DEFAULT_TEMPLATE))) : null;
  // Sized so the longer line fits the left column on one line (Geist Bold, tightly tracked, averages about 0.48em a letter).
  const titleSize = Math.min(84, Math.floor(600 / (Math.max(...lines.map((l) => l.length)) * 0.48)));

  return frame({
    left: (
      <div style={{ display: "flex", flexDirection: "column", fontSize: titleSize, fontWeight: 700, lineHeight: 1.08, letterSpacing: "-0.035em" }}>
        {lines.map((line) => (
          <HeadingLine key={line} line={line} accent={accent} />
        ))}
      </div>
    ),
    right: (
      <>
        {visual === "matches" ? <MatchesPanel /> : sheet && <TemplateSheet src={sheet} />}
        {!quietMoxie && <CornerMoxie pose={pose} size={visual === "matches" ? 180 : 220} />}
      </>
    ),
  });
}

/** What a job's card shows (a subset of the API's job). */
export interface OgJob {
  title: string;
  companyName: string;
  /** Where, already shortened ("Berlin, Germany · Paris +3"). */
  location: string | null;
  /** "Remote", "Full-time", "$150K - $160K a year": the job's facts, as chips. */
  facts: string[];
  closed: boolean;
}

/** The fit panel's rows: what the app checks a resume against. */
const FIT_ROWS = [
  { label: "Skills", width: 72 },
  { label: "Experience", width: 58 },
  { label: "Seniority", width: 80 },
  { label: "Location", width: 46 },
];

/**
 * One job's share card: who's hiring, the role and its facts on the left; on
 * the right the question the site answers, how well your resume fits it,
 * with the score still to find out.
 */
export async function jobOgCard(job: OgJob) {
  const title = job.title.length > 80 ? `${job.title.slice(0, 78).trimEnd()}…` : job.title;
  // As big as fits the left column: two lines at the bigger sizes, three at the smaller (about 0.53em a letter, with slack for word wrap).
  const titleSize = [72, 64, 56, 50, 44].find((size) => Math.ceil((title.length * size * 0.53) / 600) <= (size >= 64 ? 2 : 3)) ?? 44;

  return frame({
    left: (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <CompanyTile name={job.companyName} size={44} />
          <span style={{ display: "flex", fontSize: 28, fontWeight: 700, color: "#404040", maxWidth: 440, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
            {job.companyName}
          </span>
          {job.closed && <span style={{ display: "flex", padding: "3px 12px", borderRadius: 999, background: "#f0f0f0", color: "#737373", fontSize: 18, fontWeight: 700 }}>Closed</span>}
        </div>
        <div style={{ display: "flex", marginTop: 18, fontSize: titleSize, fontWeight: 700, lineHeight: 1.08, letterSpacing: "-0.03em", maxWidth: 600 }}>{title}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 24, maxWidth: 600 }}>
          {job.location && (
            <div style={CHIP}>
              <Icon name="mapPin" size={18} color="#737373" />
              {job.location}
            </div>
          )}
          {job.facts.map((fact) => (
            <div key={fact} style={CHIP}>
              {fact}
            </div>
          ))}
        </div>
      </div>
    ),
    right: (
      <>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: 350,
            padding: "26px 28px 28px",
            marginRight: 60,
            marginBottom: 120,
            background: "white",
            borderRadius: 20,
            border: "1px solid #e5e5e5",
            boxShadow: PANEL_SHADOW,
            transform: "rotate(-1.5deg)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* The score ring, its number still to find out */}
            <div style={{ display: "flex", position: "relative", width: 84, height: 84, alignItems: "center", justifyContent: "center" }}>
              <svg width="84" height="84" viewBox="0 0 84 84" style={{ position: "absolute", left: 0, top: 0 }}>
                <circle cx="42" cy="42" r="36" fill="none" stroke="#f1f1f1" strokeWidth="9" />
                <circle cx="42" cy="42" r="36" fill="none" stroke={ACCENT} strokeWidth="9" strokeLinecap="round" strokeDasharray="170 400" transform="rotate(-90 42 42)" />
              </svg>
              <span style={{ fontSize: 34, fontWeight: 700, color: ACCENT }}>?</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em" }}>How you fit</span>
              <span style={{ fontSize: 16, color: "#737373", marginTop: 2 }}>Against your resume</span>
            </div>
          </div>
          {FIT_ROWS.map(({ label, width }, i) => (
            <div key={label} style={{ display: "flex", alignItems: "center", marginTop: i === 0 ? 24 : 14, gap: 14 }}>
              <span style={{ display: "flex", width: 104, fontSize: 17, color: "#525252" }}>{label}</span>
              <div style={{ display: "flex", flex: 1, height: 10, borderRadius: 999, background: "#f3f3f3" }}>
                <div style={{ display: "flex", width: `${width}%`, height: 10, borderRadius: 999, background: i === 0 ? ACCENT_LIGHT : "#e5e5e5" }} />
              </div>
            </div>
          ))}
          <div style={{ display: "flex", justifyContent: "center", marginTop: 26, padding: "13px 0", borderRadius: 12, background: ACCENT, color: "white", fontSize: 19, fontWeight: 700 }}>
            See if you fit
          </div>
        </div>
        <CornerMoxie pose="magnifier" size={190} />
      </>
    ),
  });
}
