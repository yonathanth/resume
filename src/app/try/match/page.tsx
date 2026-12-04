import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { MatchStart } from "./MatchStart";

export const metadata: Metadata = pageMetadata({
  title: "See jobs that fit your resume",
  description: "Upload your resume and see open jobs ranked by how well you fit them, with the reasons. Free, no card needed.",
  path: "/try/match",
});

/** Moxie's quick start: upload a resume, sign up, see your matches. */
export default function TryMatchPage() {
  return <MatchStart />;
}
