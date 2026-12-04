import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest, CmServerError } from "@/lib/server/cmServer";
import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import { validOnboardingStatus } from "@/lib/onboarding";
import { AccountError } from "@/components/onboarding/AccountError";
import { ActivityHints } from "@/components/ActivityHints";
export const metadata: Metadata = { title: "Updates | laazo." };
export default async function ActivityPage() {
  const token = await getValidAccessToken();
  if (!token) redirect("/login");
  let me, status;
  try {
    [me, status] = await Promise.all([
      cmServerAuthedRequest<{ id: string; status: string }>("/users/me", {
        method: "GET",
        accessToken: token,
      }),
      cmServerAuthedRequest<unknown>("/onboarding/status", {
        method: "GET",
        accessToken: token,
      }),
    ]);
  } catch (e) {
    if (e instanceof CmServerError && e.status !== 401)
      return <AccountError message={e.message} />;
    return await handleSsrFailure(e);
  }
  if (
    !me ||
    typeof me.id !== "string" ||
    !me.id ||
    !["active", "paused", "suspended", "deleted"].includes(me.status) ||
    !validOnboardingStatus(status)
  )
    return <AccountError message="Could not verify your updates account." />;
  const available = ["active", "paused"].includes(me.status),
    dating = status.onboardingStatus === "completed",
    friends = status.friends.completed;
  return (
    <div className="min-h-dvh bg-(--fern-900) text-(--paper-dim)">
      <nav
        aria-label="Updates navigation"
        className="mx-auto flex max-w-3xl flex-wrap gap-5 p-5"
      >
        <Link href="/welcome" className="underline">
          Open web app
        </Link>
        <Link href="/contact" className="underline">
          Feedback &amp; support
        </Link>
      </nav>
      <main className="mx-auto max-w-3xl space-y-6 p-5 [overflow-wrap:anywhere] sm:p-8">
        <h1 className="text-3xl text-(--sand-300)">Updates</h1>
        <p>
          Recent updates received in this tab appear here. Open the relevant
          page to verify its current state. Dismissing an update does not mark a
          message as read.
        </p>
        {available ? (
          <ActivityHints
            key={me.id}
            subject={me.id}
            available={dating || friends}
            full
          />
        ) : (
          <p role="alert">
            Your account is unavailable. Contact support or review your account.
          </p>
        )}
        <section aria-label="Check current activity" className="space-y-3">
          <h2 className="text-xl text-(--sand-300)">Check current activity</h2>
          {dating && (
            <>
              <p>
                <Link className="underline" href="/matches">
                  Dating matches and unread messages
                </Link>
              </p>
              <p>
                <Link className="underline" href="/weekly-event">
                  Weekly event
                </Link>
              </p>
            </>
          )}
          {friends && (
            <>
              <p>
                <Link className="underline" href="/friends">
                  Friends requests, chats and unread messages
                </Link>
              </p>
              <p>
                <Link className="underline" href="/explore">
                  Check Explore cards
                </Link>
              </p>
            </>
          )}
          {!dating && !friends && (
            <Link className="underline" href="/onboarding">
              Continue setup
            </Link>
          )}
        </section>
        <section className="space-y-3">
          <h2 className="text-xl text-(--sand-300)">Updates on web</h2>
          <p>
            In-page updates work while this tab is visible. System push
            notifications while the tab is hidden or closed are not enabled on
            web. Browser notification permission is not required.
          </p>
          <p>
            When you return, the app reconnects and refreshes your lists and
            conversations. Message updates cover chats loaded by the current
            view. Use the links above to check activity in another mode or
            refresh Explore cards.
          </p>
          <p>
            This is a temporary list for this tab, not a notification history.
            It clears when you sign out or reload.
          </p>
        </section>
      </main>
    </div>
  );
}
