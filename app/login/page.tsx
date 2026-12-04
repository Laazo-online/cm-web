import { notificationEntry } from "@/lib/activity";
import type { Metadata } from "next";
import { AuthFlow } from "@/components/auth/AuthFlow";

export const metadata: Metadata = {
  title: "Log in or sign up — laazo.",
  description: "Verify your university email to join laazo.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ notification?: string | string[] }>;
}) {
  const { notification } = await searchParams;
  return <AuthFlow notificationTarget={notificationEntry(notification)} />;
}
