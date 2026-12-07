import { useState } from "react";
import {
  buildContactMailto,
  contactTopics,
  CONTACT_MESSAGE_LIMIT,
} from "@/lib/contact";

export function ProfileContact() {
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const draft = buildContactMailto("feedback", message);
  return (
    <>
      <section className="you-section">
        <details>
          <summary className="you-pill">Share feedback</summary>
          {sent ? (
            <div className="mt-5 space-y-2" role="status">
              <h3>Off it goes.</h3>
              <p>Thanks for making Laazo better.</p>
              <button className="text-(--focus)" onClick={() => setSent(false)}>Write another</button>
            </div>
          ) : (
            <>
              <textarea
                className="mt-5 w-full rounded-xl border border-(--border-strong) p-4"
                aria-label="Share your feedback"
                placeholder="Share your feedback"
                rows={4}
                maxLength={CONTACT_MESSAGE_LIMIT}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              <a
                className="you-pill you-primary mt-4"
                onClick={() => {
                  if (!draft) return;
                  setSent(true);
                  setMessage("");
                }}
                href={draft ?? undefined}
                aria-disabled={!draft}
              >
                Send it over
              </a>
            </>
          )}
        </details>
      </section>
      <section className="you-section">
        <details>
          <summary className="you-pill">Contact support</summary>
          {contactTopics
            .filter((t) => t.issue)
            .map((t) => (
              <div className="mt-5" key={t.id}>
                <h3>{t.label}</h3>
                <p>
                  {t.id === "dating"
                    ? "Need help changing your dating identity or profile?"
                    : "Tell us about a problem, safety concern, or complaint."}
                </p>
                <a
                  className="text-(--accent) underline"
                  href={`mailto:${t.email}?subject=${encodeURIComponent(t.subject)}&body=${encodeURIComponent("Issue: " + t.issue + "\n\nDetails:\n")}`}
                >
                  {t.email}
                </a>
              </div>
            ))}
        </details>
      </section>
    </>
  );
}
