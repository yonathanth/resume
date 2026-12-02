import type { PricingCatalog } from "@/lib/api";
import { FREE_FULL_MATCHES, formatPrice } from "@/lib/plans";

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
      a: `Search every job, see your top ${FREE_FULL_MATCHES} matches with how you fit, and get a weekly email of new ones. You also get one free AI CV of each kind: a new one, one tailored to a job and one improved, with every template, the full editor and your CV score. Editing by hand and switching templates never count, and if the AI fails to produce a CV, it doesn't count either.`,
    },
    pro: {
      q: "What does Pro add?",
      a: `Every job match scored and explained, the full fit analysis (strengths, gaps and the keywords your CV is missing), a tailored CV and a cover letter for each job, daily job alerts, unlimited saved jobs, career profiles and AI polish. Pro is ${formatPrice(pro.weekly.price)} a week, ${formatPrice(pro.monthly.price)} a month or ${formatPrice(pro.quarterly.price)} for 3 months, renewing until you cancel, all under our fair use policy.`,
    },
    matching: {
      q: "How does job matching work?",
      a: "We read your CV and what you're after (job titles, countries, remote or not, level, pay), compare it with every open job, and rank them by how well they fit. The best ones get a short reason from our AI, and opening a job shows the full picture: what you already have, what's missing, and what to add to your CV. Jobs come straight from employers' own career pages and are refreshed several times a day.",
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
          a: "Create a new CV from scratch, improve the one you have, or tailor a CV to a specific job. Then check its score, fix what it flags, pick from our templates and download a PDF.",
        },
        {
          q: "What's the fastest way to make a CV?",
          a: "On The Builder, choose Create a new resume. Upload your old CV (PDF, Word or a photo of it), write your career story in your own words, or start from a career profile, then pick a template. The AI drafts it and asks about anything important that's missing.",
        },
        {
          q: "Can I try it before signing up?",
          a: "Yes. Start creating, improving or tailoring a CV straight from the home page, no account needed. We ask you to sign up just before the AI writes your CV, then carry on where you left off.",
        },
        {
          q: "Can I tailor a CV to a specific job?",
          a: "Yes. Choose Tailor to a job on The Builder and paste the job posting. The AI rewrites your CV toward it, leads with your most relevant experience, works in the keywords the posting asks for, and lists any gaps between your experience and the role.",
        },
        {
          q: "How does Improve a CV work?",
          a: "Upload the CV you have. The AI rewrites it around results instead of duties, with clearer bullets and stronger wording, in the template you choose. You review the changes before anything is saved.",
        },
      ],
    },
    {
      topic: "Editing & templates",
      faqs: [
        {
          q: "What is the CV score?",
          a: "Your CV's score shows how strong it is and lists what to fix next, from missing details to weak bullet points. Everyone sees what's missing; Pro adds the full breakdown and one-click AI polish, which you can always undo.",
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
          q: "Why won't my CV download?",
          a: "A CV needs your full name, a valid email address, at least one experience entry and at least one skill before it can be downloaded. The editor lists anything that's missing, so fill those in and try again. If it's a CV you're paying for at download, you'll be asked to pay first.",
        },
        {
          q: "Which file formats are supported?",
          a: "You can start from an existing CV as a PDF, a Word (DOCX) file or an image (PNG or JPG). Finished CVs download as a PDF, the format applicant tracking systems read most reliably.",
        },
      ],
    },
    {
      topic: "Career profiles",
      faqs: [
        {
          q: "What is a career profile?",
          a: "A profile holds everything about you for one role you're going for, say \"Backend Engineer\" or \"Product Manager\": your experience, skills, education and projects. Fill it in yourself or save a CV to it, then every new CV for that role starts from all of it, with no retyping. Career profiles come with Pro; if you downgrade, they stay saved and readable.",
        },
        {
          q: "Will a new CV overwrite my profile?",
          a: "No. New CVs only add what's new, and details you edited by hand are never overwritten. A CV tailored to a job adds facts (roles, skills, education), never its job-specific wording, and Improve a CV shows you the before and after before saving any reworded text to a profile.",
        },
      ],
    },
    {
      topic: "AI & free CVs",
      faqs: [
        plans.free,
        {
          q: "Does the AI make things up?",
          a: "It's instructed to only use facts from what you give it: your uploaded CV, your own description or your profile. It rewrites and structures; it shouldn't invent employers, dates or numbers. Always read the draft before sending it.",
        },
      ],
    },
    {
      topic: "Plan & billing",
      faqs: [plans.free, plans.pro, plans.matching, plans.lifetime, plans.cancel],
    },
    {
      topic: "Account & privacy",
      faqs: [
        {
          q: "Do you keep the files I upload?",
          a: "No. Uploaded CVs are read in memory and the file itself is never stored. We keep the text read from it, along with the CV content you save.",
        },
        {
          q: "How do I change my password or delete my account?",
          a: "Both are in Account settings. If you signed up with Google you can also set a password there. Deleting your account permanently removes your CVs, profiles and payment history.",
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
    body: "Lead bullets with what changed because of you: numbers, time saved, people reached. Improve a CV does this for you.",
  },
  {
    title: "Mirror the job's wording",
    body: "If the posting says \"Kubernetes\", write Kubernetes, not just \"K8s\". Tailor to a job does this for you.",
  },
  {
    title: "Keep one CV per role",
    body: "A focused CV beats one that tries to fit everything. Career profiles make this easy to manage.",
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
