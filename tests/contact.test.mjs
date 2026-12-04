import { expect, test } from "bun:test";
import {
  contactTopics,
  buildContactMailto,
  CONTACT_MESSAGE_LIMIT,
} from "../lib/contact";
test("contact drafts use fixed native recipients and subjects for each supported topic", () => {
  for (const topic of contactTopics) {
    const raw = buildContactMailto(topic.id, "  A useful note  ");
    const url = new URL(raw);
    expect(url.protocol).toBe("mailto:");
    expect(url.pathname).toBe(topic.email);
    expect(url.searchParams.get("subject")).toBe(topic.subject);
    expect(url.searchParams.get("body")).toContain("A useful note");
    expect([...url.searchParams.keys()]).toEqual(["subject", "body"]);
  }
  expect(contactTopics.map((t) => t.email)).toEqual([
    "review@laazo.online",
    "support@laazo.online",
    "support@laazo.online",
  ]);
});
test("contact URI encoding keeps Unicode/newlines and header-like text in the body", () => {
  const message =
    "Hello café 🌿\n&bcc=attacker@example.com\r\nSubject: ignore? # %";
  const url = new URL(buildContactMailto("feedback", message));
  expect(url.searchParams.get("body")).toBe(message);
  expect(url.searchParams.has("bcc")).toBe(false);
  expect(url.hash).toBe("");
  expect(url.searchParams.get("subject")).toBe("Laazo app feedback");
});
test("support drafts use native issue template and only an explicitly supplied reply address", () => {
  const url = new URL(
    buildContactMailto("dating", "Change my profile", "someone@example.com"),
  );
  expect(url.searchParams.get("body")).toBe(
    "Email: someone@example.com\nIssue: Dating profile change request\n\nDetails:\nChange my profile",
  );
  expect(
    new URL(buildContactMailto("issue", "Help")).searchParams.get("body"),
  ).toBe("Email: \nIssue: Issue or complaint\n\nDetails:\nHelp");
});
test("empty, oversized, unsupported topic and malformed reply address never launch drafts", () => {
  for (const [topic, message, email] of [
    ["feedback", "  ", ""],
    ["issue", "x".repeat(CONTACT_MESSAGE_LIMIT + 1), ""],
    ["unknown", "Note", ""],
    ["feedback", "Note", "a@example.com\r\nCc: victim@example.com"],
    ["dating", "Note", "not-an-email"],
  ])
    expect(buildContactMailto(topic, message, email)).toBeNull();
  expect(
    buildContactMailto("feedback", "x".repeat(CONTACT_MESSAGE_LIMIT)),
  ).not.toBeNull();
});
