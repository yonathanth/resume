import type { PricingCatalog } from "@/lib/api";
import { FREE_FULL_MATCHES, FREE_SAVED_JOBS, formatPrice } from "@/lib/plans";

// Help center content, shared by the dashboard Help page, the public /help
// page and the pricing page's FAQ. Answers describe how the app actually
// behaves — keep them in sync with the product. Prices and limits are never
// written in here: they come from the live price list (GET /api/v1/pricing,
// usePricing), so an admin's plan change shows up everywhere at once.

export const SUPPORT_EMAIL = "support@gomoxie.app";

export type Faq = { q: string; a: string };
export type FaqGroup = { topic: string; faqs: Faq[] };

/** The answers about plans and paying, shared by the help center and the pricing page. */
function planFaqs(p: PricingCatalog) {
  const pro = p.plans.pro;
  return {
    free: {
      q: "What do I get for free?",
      a: `Search every job, see your top ${FREE_FULL_MATCHES} matches with how you fit, and, if you like, get a weekly email of new ones. You also get one free AI resume of each kind: a new one, one tailored to a job and one improved, with every template, the full editor and your resume score. Editing by hand and switching templates never count, and if the AI fails to produce a resume, it doesn't count either.`,
    },
    pro: {
      q: "What does Pro add?",
      a: `Every job match scored and explained, the full fit analysis (strengths, gaps and the keywords your resume is missing), a tailored resume and a cover letter for each job, daily job alerts, unlimited saved jobs, career profiles and AI polish. Pro is ${formatPrice(pro.weekly.price)} a week, ${formatPrice(pro.monthly.price)} a month or ${formatPrice(pro.quarterly.price)} for 3 months, renewing until you cancel, all under our fair use policy.`,
    },
    matching: {
      q: "How does job matching work?",
      a: "We read your resume and what you're after (job titles, countries, remote or not, level, pay), compare it with every open job, and rank them by how well they fit. The best ones get a short reason from our AI, and opening a job shows the full picture: what you already have, what's missing, and what to add to your resume. Jobs come straight from employers' own career pages and are refreshed several times a day.",
    },
    lifetime: {
      q: "What is Pro Lifetime?",
      a: `One payment of ${formatPrice(p.lifetime.price)} for Pro for good, with no subscription to renew, under the same fair use as the monthly plan.`,
    },
    cancel: {
      q: "Can I cancel or switch plans anytime?",
      a: "Yes. Switch between plans and billing periods from Account settings; the change is prorated. If you cancel, you keep your plan until the end of the period you've paid for, and you can undo the cancellation before then. Within 7 days of your first payment you can ask for a full refund by emailing support@gomoxie.app; see the Refund and Cancellation Policy at gomoxie.app/refunds.",
    },
  };
}

/** Every help center topic, with prices and limits from `pricing`. */
export function faqGroups(pricing: PricingCatalog): FaqGroup[] {
  const plans = planFaqs(pricing);
  return [
    {
      topic: "Getting started",
      faqs: [
        {
          q: "What can I do with gomoxie?",
          a: "Find jobs that fit you and apply to them. Add your resume and what you're after, and we rank open jobs by how well you fit, with the reasons and what's missing. For any job, get a tailored resume and a cover letter, then track the application. You can also create a new resume from scratch, improve the one you have, or pick from our templates and download a PDF.",
        },
        {
          q: "How do I start finding jobs?",
          a: "Sign up and open Jobs in your dashboard. Upload your resume (or build one with AI), then set your job preferences: the roles you want, countries or cities, remote or on-site, level and pay. Your matches show up right away, best first.",
        },
        {
          q: "What's the fastest way to make a resume?",
          a: "On The Builder, choose Create a new resume. Upload your old resume (PDF, Word or a photo of it), write your career story in your own words, or start from a career profile, then pick a template. The AI drafts it and asks about anything important that's missing.",
        },
        {
          q: "Can I try it before signing up?",
          a: "Yes. Start creating, improving or tailoring a resume straight from the home page, no account needed. We ask you to sign up just before the AI writes your resume, then carry on where you left off.",
        },
        {
          q: "Can I tailor a resume to a specific job?",
          a: "Yes. Choose Tailor to a job on The Builder and paste the job posting. The AI rewrites your resume toward it, leads with your most relevant experience, works in the keywords the posting asks for, and lists any gaps between your experience and the role.",
        },
        {
          q: "How does Improve a resume work?",
          a: "Upload the resume you have. The AI rewrites it around results instead of duties, with clearer bullets and stronger wording, in the template you choose. You review the changes before anything is saved.",
        },
      ],
    },
    {
      topic: "Jobs & matching",
      faqs: [
        plans.matching,
        {
          q: "Where do the jobs come from?",
          a: "Straight from employers' own career sites and the systems they post on, such as Greenhouse, Lever, Ashby, SmartRecruiters, Workday and USAJOBS. We don't charge employers to be listed, so the ranking is only about how well you fit. You apply on the employer's site, and we keep checking so closed jobs drop off.",
        },
        {
          q: "Do I need a resume to see matches?",
          a: "No, your job preferences are enough to get started, but matches are much sharper with a resume. With one we can see your experience and skills, say why each job fits, and point out what's missing.",
        },
        {
          q: "How do job alerts work?",
          a: "We email you the new jobs that match you. On Free it's a weekly email with your top new matches; Pro can choose daily or weekly. Change how often, or turn alerts off, in your job preferences or with the unsubscribe link in any alert.",
        },
        {
          q: "How do I track my applications?",
          a: `Save a job and it goes on your tracker, a board with a column for each stage: Saved, Applied, Interviewing, Offer and Rejected. Move jobs along as you hear back. Free can save up to ${FREE_SAVED_JOBS} jobs; Pro saves as many as you like.`,
        },
        {
          q: "Can gomoxie write my cover letter?",
          a: "Yes. Open a job and ask for a cover letter, or paste the description of a job you found somewhere else: it's written from your resume for that specific job, in plain, natural language rather than a template. Read it over and edit anything before you send it. Your first cover letter is free; with Pro you can write one for every job.",
        },
      ],
    },
    {
      topic: "Editing & templates",
      faqs: [
        {
          q: "What is the resume score?",
          a: "Your resume's score shows how strong it is and lists what to fix next, from missing details to weak bullet points. Everyone sees what's missing; Pro adds the full breakdown and one-click AI polish, which you can always undo.",
        },
        {
          q: "Can I switch templates after I've started?",
          a: "Any time, from the editor. Your content is kept. The template only changes the layout and which sections are shown.",
        },
        {
          q: "Is the preview what employers will see?",
          a: "Yes. The preview is rendered with the same template as the PDF and split into pages where the PDF breaks them, so what you see in the editor is what gets downloaded.",
        },
        {
          q: "Why won't my resume download?",
          a: "A resume needs your full name, a valid email address, at least one experience entry and at least one skill before it can be downloaded. The editor lists anything that's missing, so fill those in and try again. If it's a resume you're paying for at download, you'll be asked to pay first.",
        },
        {
          q: "Which file formats are supported?",
          a: "You can start from an existing resume as a PDF, a Word (DOCX) file or an image (PNG or JPG). Finished resumes download as a PDF, the format applicant tracking systems read most reliably.",
        },
      ],
    },
    {
      topic: "Career profiles",
      faqs: [
        {
          q: "What is a career profile?",
          a: "A profile holds everything about you for one role you're going for, say \"Backend Engineer\" or \"Product Manager\": your experience, skills, education and projects. Fill it in yourself or save a resume to it, then every new resume for that role starts from all of it, with no retyping. Career profiles come with Pro; if you downgrade, they stay saved and readable.",
        },
        {
          q: "Will a new resume overwrite my profile?",
          a: "No. New resumes only add what's new, and details you edited by hand are never overwritten. A resume tailored to a job adds facts (roles, skills, education), never its job-specific wording, and Improve a resume shows you the before and after before saving any reworded text to a profile.",
        },
      ],
    },
    {
      topic: "AI & free resumes",
      faqs: [
        plans.free,
        {
          q: "Does the AI make things up?",
          a: "It's instructed to only use facts from what you give it: your uploaded resume, your own description or your profile. It rewrites and structures; it shouldn't invent employers, dates or numbers. Always read the draft before sending it.",
        },
      ],
    },
    {
      topic: "Plan & billing",
      faqs: [plans.free, plans.pro, plans.lifetime, plans.cancel],
    },
    {
      topic: "Account & privacy",
      faqs: [
        {
          q: "Do you keep the files I upload?",
          a: "No. Uploaded resumes are read in memory and the file itself is never stored. We keep the text read from it, along with the resume content you save.",
        },
        {
          q: "How do I change my password or delete my account?",
          a: "Both are in Account settings. If you signed up with Google you can also set a password there. Deleting your account permanently removes your resumes, cover letters, profiles, saved jobs and payment history.",
        },
      ],
    },
  ];
}

/** The pricing page's FAQ: plans and paying, plus the formats question people ask before buying. */
export function pricingFaqs(pricing: PricingCatalog): Faq[] {
  const plans = planFaqs(pricing);
  const formats = faqGroups(pricing)
    .flatMap((g) => g.faqs)
    .find((f) => f.q === "Which file formats are supported?");
  return [plans.free, plans.pro, plans.matching, plans.lifetime, plans.cancel, ...(formats ? [formats] : [])];
}

export const WRITING_TIPS = [
  {
    title: "Use standard headings",
    body: "\"Experience\", \"Education\", \"Skills\". Screening software looks for these names, not creative ones.",
  },
  {
    title: "Show results, not duties",
    body: "Lead bullets with what changed because of you: numbers, time saved, people reached. Improve a resume does this for you.",
  },
  {
    title: "Mirror the job's wording",
    body: "If the posting says \"Kubernetes\", write Kubernetes, not just \"K8s\". Tailor to a job does this for you.",
  },
  {
    title: "Keep one resume per role",
    body: "A focused resume beats one that tries to fit everything. Career profiles make this easy to manage.",
  },
];

/** The FAQ groups whose questions or answers mention `query` (all of them when it's empty). */
export function filterFaqGroups(groups: FaqGroup[], query: string): FaqGroup[] {
  const q = query.trim().toLowerCase();
  if (!q) return groups;
  return groups
    .map((g) => ({ ...g, faqs: g.faqs.filter((f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)) }))
    .filter((g) => g.faqs.length > 0);
}
