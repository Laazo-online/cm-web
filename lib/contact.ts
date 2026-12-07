export const CONTACT_MESSAGE_LIMIT = 4000;
export const contactTopics = [
  {
    id: "feedback",
    label: "Share feedback",
    email: "review@laazo.online",
    subject: "Laazo app feedback",
    issue: null,
  },
  {
    id: "dating",
    label: "Dating profile help",
    email: "support@laazo.online",
    subject: "Dating profile change request",
    issue: "Dating profile change request",
  },
  {
    id: "issue",
    label: "Issue or complaint",
    email: "support@laazo.online",
    subject: "Laazo issue or complaint",
    issue: "Issue or complaint",
  },
] as const;
export type ContactTopic = (typeof contactTopics)[number]["id"];
export function buildContactMailto(
  topicId: string,
  message: string,
  replyEmail = "",
) {
  const topic = contactTopics.find((t) => t.id === topicId),
    body = message.trim(),
    email = replyEmail.trim();
  if (
    !topic ||
    !body ||
    message.length > CONTACT_MESSAGE_LIMIT ||
    (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)))
  )
    return null;
  const content = topic.issue
    ? `Email: ${email}\nIssue: ${topic.issue}\n\nDetails:\n${body}`
    : `${email ? `Reply email: ${email}\n\n` : ""}${body}`;
  return `mailto:${topic.email}?subject=${encodeURIComponent(topic.subject)}&body=${encodeURIComponent(content)}`;
}

export function feedbackGmailDraft(message = "", replyEmail = "") {
  const feedback = contactTopics[0];
  const body = replyEmail.trim()
    ? `Reply email: ${replyEmail.trim()}\n\n${message.trim()}`
    : message.trim();
  const params = new URLSearchParams({
    view: "cm", fs: "1", to: feedback.email, su: feedback.subject, body,
  });
  return `https://mail.google.com/mail/?${params}`;
}
