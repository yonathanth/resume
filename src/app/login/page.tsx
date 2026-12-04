import { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { AuthLayout } from "@/components/AuthLayout";

export const metadata: Metadata = pageMetadata({
  title: "Log in",
  description:
    "Log in to gomoxie to see your job matches, track your applications and work on your resumes.",
  path: "/login",
});

export default function LoginPage() {
  return <AuthLayout mode="login" />;
}
