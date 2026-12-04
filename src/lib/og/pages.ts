import type { OgCardInput } from "./card";

// The share card for each public page: what a link shows on Telegram,
// WhatsApp, LinkedIn, X and the rest. `alt` describes the image for screen
// readers (and the platforms that show it).

/** `title` and `description` are text only (never drawn): what a shared /go link says beside the image. */
type PageCard = OgCardInput & { alt: string; title: string; description: string };

export const PAGE_CARDS = {
  home: {
    title: "Jobs that fit you, and a resume made for each",
    description: "See open jobs ranked by how well you fit. Apply with a tailored resume and cover letter.",
    lines: ["Jobs that fit you.", "A resume for each."],
    accent: "fit you.",
    pose: "magnifier",
    visual: "matches",
    alt: "gomoxie: jobs that fit you, and a resume made for each. Moxie the hermit crab with a magnifying glass.",
  },
  jobs: {
    title: "Jobs in the US, Canada, the UK and Europe",
    description: "Thousands of open jobs from employers' own career pages. See which ones fit your resume.",
    lines: ["Find jobs that", "fit your resume."],
    accent: "fit",
    pose: "magnifier",
    visual: "matches",
    alt: "Search open jobs on gomoxie and see which ones fit your resume.",
  },
  match: {
    title: "See jobs that fit your resume",
    description: "Upload your resume and see open jobs ranked by how well you fit. Free.",
    lines: ["Upload your resume.", "See jobs that fit."],
    accent: "fit.",
    pose: "folder",
    visual: "matches",
    alt: "Upload your resume to gomoxie and see the jobs that fit it.",
  },
  pricing: {
    title: "Start free. Upgrade when you need more.",
    description: "Find jobs that fit you for free. Pro adds every match, tailored resumes and cover letters.",
    lines: ["Start free.", "Upgrade anytime."],
    accent: "free.",
    pose: "crown",
    visual: "matches",
    alt: "gomoxie pricing: start free, upgrade anytime.",
  },
  templates: {
    title: "Templates recruiters can actually read",
    description: "ATS-friendly layouts, from one-pagers to academic CVs.",
    lines: ["Templates built to", "pass the scan."],
    accent: "pass the scan.",
    pose: "pencil",
    alt: "gomoxie resume templates, built to pass applicant tracking systems.",
  },
  howItWorks: {
    title: "From your resume to the right jobs",
    description: "Add your resume, see the jobs that fit, and apply with a tailored resume and cover letter.",
    lines: ["From your resume", "to the right jobs."],
    accent: "right jobs.",
    pose: "editor",
    visual: "matches",
    alt: "How gomoxie works: from your resume to the right jobs.",
  },
  help: {
    title: "Answers about job matching, resumes and plans",
    description: "Guides and answers for gomoxie.",
    lines: ["Questions?", "We've got answers."],
    accent: "answers.",
    pose: "glasses",
    visual: "matches",
    alt: "gomoxie help center.",
  },
  signup: {
    title: "Find jobs that fit you, free",
    description: "Sign up free to see your matches. No credit card.",
    lines: ["Your next job is", "a few clicks away."],
    accent: "next job",
    pose: "folder",
    visual: "matches",
    alt: "Create a free gomoxie account and see the jobs that fit you.",
  },
  create: {
    title: "Build a resume from scratch, with AI",
    description: "Answer a few questions. Get a finished, ATS-friendly resume.",
    lines: ["Build your resume", "from scratch."],
    accent: "scratch.",
    pose: "pencil",
    alt: "Build a resume from scratch with gomoxie's AI.",
  },
  tailor: {
    title: "Tailor your resume to any job posting",
    description: "Paste the job. We match the keywords and lead with your best.",
    lines: ["Tailor your resume", "to any job."],
    accent: "any job.",
    pose: "magnifier",
    alt: "Tailor your resume to a job posting with gomoxie.",
  },
  improve: {
    title: "Make the resume you have stronger",
    description: "Upload it. Get clearer bullets and stronger wording.",
    lines: ["Make your resume", "stronger."],
    accent: "stronger.",
    pose: "editor",
    alt: "Improve your existing resume with gomoxie.",
  },
} satisfies Record<string, PageCard>;

export type PageCardKey = keyof typeof PAGE_CARDS;
