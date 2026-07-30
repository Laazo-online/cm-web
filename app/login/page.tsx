import type { Metadata } from "next";
import { AuthFlow } from "@/components/auth/AuthFlow";

export const metadata: Metadata = {
  title: "Log in or sign up — laazo.",
  description: "Verify your university email to join laazo.",
};

export default function LoginPage() {
  return <AuthFlow />;
}
