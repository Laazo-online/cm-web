import { contactTopics, feedbackGmailDraft } from "@/lib/contact";

export function ProfileContact() {
  return (
    <>
      <section className="you-section">
        <a className="you-pill" href={feedbackGmailDraft()} target="_blank" rel="noopener noreferrer">
          Share feedback<span className="sr-only"> (opens Gmail in a new tab)</span>
        </a>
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
