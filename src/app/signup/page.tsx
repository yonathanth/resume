import { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { AuthLayout } from "@/components/AuthLayout";

export const metadata: Metadata = pageMetadata({
  title: "Create your free account",
  description:
    "Sign up free to see open jobs ranked by how well you fit, and apply with a resume and cover letter tailored to each. No credit card.",
  path: "/signup",
});

export default function SignupPage() {
  return <AuthLayout mode="signup" />;
}
