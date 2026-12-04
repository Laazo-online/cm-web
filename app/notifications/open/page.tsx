import { redirect } from "next/navigation";
import Link from "next/link";
import { notificationTarget } from "@/lib/activity";
import { getValidAccessToken } from "@/lib/server/session";
export default async function NotificationOpen({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const values = await searchParams,
    query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (Array.isArray(value)) for (const item of value) query.append(key, item);
    else if (value !== undefined) query.append(key, value);
  }
  const target = notificationTarget(query, true);
  if (!target)
    return (
      <main className="space-y-4 p-8">
        <h1>Update link unavailable</h1>
        <p>
          This update link is invalid. Open your app to check current activity.
        </p>
        <Link href="/welcome" className="underline">
          Open web app
        </Link>
      </main>
    );
  if (!(await getValidAccessToken()))
    redirect("/login?notification=" + encodeURIComponent(target.entry));
  redirect(target.path);
}
