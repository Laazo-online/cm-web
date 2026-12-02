"use client";
import { AccountModes } from "@/components/onboarding/AccountModes";
import { useFriendsViewer } from "@/components/friends/FriendsShell";
export default function FriendsAccountPage() {
  const viewer = useFriendsViewer();
  return <AccountModes mode="friends" initialSubject={viewer.id} />;
}
