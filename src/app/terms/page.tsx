import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = pageMetadata({
  title: "Terms of Service",
  description:
    "The terms that apply when you use gomoxie.",
  path: "/terms",
});

const linkClass = "font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-2";

const sections: LegalSection[] = [
  {
    title: "Using gomoxie",
    body: (
      <>
        <p>
          gomoxie helps you find jobs that fit you and apply to them. It ranks open jobs against your resume, and uses
          AI to write, improve and tailor resumes and cover letters, which you can export as PDFs. You may use it for
          your own job search and career documents.
        </p>
        <p>
          You must be old enough to enter a binding agreement where you live. Don&apos;t use gomoxie to break the law,
          to impersonate someone else, to scrape or resell job listings, or to disrupt or probe the service.
        </p>
      </>
    ),
  },
  {
    title: "Your account",
    body: (
      <>
        <p>
          You can sign up with an email and password or with Google. Keep your login details safe: you&apos;re
          responsible for what happens under your account. Tell us through the Help center if you think someone else has
          access to it.
        </p>
        <p>
          You can delete your account at any time from Settings. Deleting it permanently removes your resumes, cover
          letters, career profiles, job preferences, saved jobs and imported resume text.
        </p>
      </>
    ),
  },
  {
    title: "Job listings",
    body: (
      <>
        <p>
          The jobs on gomoxie come from employers&apos; public career sites and job boards, such as Greenhouse, Lever,
          Ashby, SmartRecruiters, Workday and USAJOBS. We aren&apos;t the employer and aren&apos;t part of the hiring
          process: you apply on the employer&apos;s own site, and their terms apply there.
        </p>
        <p>
          We refresh listings regularly, but we can&apos;t guarantee that a job is still open or that its details (pay,
          location, requirements) are complete or accurate. Check the posting on the employer&apos;s site before you
          apply.
        </p>
        <p>
          Match scores, the reasons we give for a match, and the gaps we point out are estimates to help you decide
          where to apply. They don&apos;t predict whether an employer will interview or hire you.
        </p>
      </>
    ),
  },
  {
    title: "Your content",
    body: (
      <>
        <p>
          The resumes, cover letters, career profiles, job preferences, saved jobs and files you add stay yours. You give
          us permission to store and process them only so we can run gomoxie for you, for example to match you with
          jobs and to generate, preview and export your documents.
        </p>
        <p>
          You&apos;re responsible for what you put in your resume and cover letters. Make sure the information is
          truthful and that you have the right to use anything you upload.
        </p>
      </>
    ),
  },
  {
    title: "AI-generated content",
    body: (
      <>
        <p>
          gomoxie uses AI to write and rewrite resumes and cover letters from the information you provide, and to
          explain job matches. AI can make mistakes: always review a document before sending it, and correct anything
          that isn&apos;t accurate.
        </p>
        <p>
          We don&apos;t guarantee that a resume will pass a particular applicant tracking system or lead to an interview
          or job offer.
        </p>
      </>
    ),
  },
  {
    title: "Emails",
    body: (
      <p>
        We send emails you need to use your account, such as sign-in codes and receipts. If you turn on job alerts, we
        also email you new matches. You can change how often or turn alerts off in your job preferences, or with the unsubscribe
        link in any alert.
      </p>
    ),
  },
  {
    title: "Plans and payments",
    body: (
      <>
        <p>
          The free plan lets you search every job, see your top matches with how you fit, get a weekly email of new
          matches, and make one free AI resume of each kind (new, tailored and improved). If an AI generation fails and
          gives you nothing usable, it isn&apos;t counted. Current prices and what each plan includes are on the{" "}
          <Link href="/pricing" className={linkClass}>
            pricing page
          </Link>
          .
        </p>
        <ul>
          <li>
            <strong className="font-semibold text-neutral-800">Pro</strong>: a weekly, monthly or 3-month
            subscription that renews automatically until you cancel it in Settings. You keep Pro until the end of
            the period you&apos;ve paid for.
          </li>
          <li>
            <strong className="font-semibold text-neutral-800">Pro Lifetime</strong>: a one-time payment for Pro
            for as long as gomoxie runs, under the same fair use as the subscription.
          </li>
          <li>
            Plans sold before December 2026 (Plus, Plus Lifetime and Pay per resume) keep working as they were bought.
          </li>
        </ul>
        <p id="fair-use" className="scroll-mt-28">
          <strong className="font-semibold text-neutral-800">Fair use.</strong> Pro&apos;s tailorings, cover letters,
          enhancements and new resumes are unlimited for personal job searching. To keep the service fast and fair for
          everyone, we may pause AI generation on an account whose use within a billing period goes far beyond any
          personal job search, for example automated or bulk use, or making documents for other people. Your plan stays
          active, and generation resumes with your next billing period.
        </p>
        <p>
          Card payments are processed by Dodo Payments, our merchant of record, which handles checkout, billing and
          sales tax and appears on your statement. Local payments in Ethiopia are processed by Chapa.
        </p>
        <p>
          You can get a full refund within 7 days of your first payment for a plan. How to cancel, what&apos;s covered
          and how to ask for a refund are set out in our{" "}
          <Link href="/refunds" className={linkClass}>
            Refund and Cancellation Policy
          </Link>
          .
        </p>
      </>
    ),
  },
  {
    title: "Availability and changes",
    body: (
      <p>
        We work to keep gomoxie running smoothly, but it may sometimes be unavailable, and features may change over
        time. If we make important changes to these terms, we&apos;ll update the date at the top of this page.
      </p>
    ),
  },
  {
    title: "Ending your use",
    body: (
      <p>
        You can stop using gomoxie and delete your account whenever you like. We may suspend or close accounts that
        break these terms or put the service or other people at risk.
      </p>
    ),
  },
  {
    title: "Liability",
    body: (
      <p>
        gomoxie is provided &quot;as is&quot;. To the extent the law allows, we aren&apos;t liable for indirect or
        consequential losses arising from your use of the service, such as missed job opportunities, or for the
        content of job listings or the conduct of employers.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="December 4, 2026"
      intro={
        <p>
          These terms explain what you can expect from gomoxie and what we expect from you. By creating an account or
          using gomoxie, you agree to them. Please also read our{" "}
          <Link href="/privacy" className={linkClass}>
            Privacy Policy
          </Link>
          .
        </p>
      }
      sections={sections}
    />
  );
}
