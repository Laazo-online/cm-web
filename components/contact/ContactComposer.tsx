"use client";
import { useState, type MouseEvent } from "react";
import {
  buildContactMailto,
  feedbackGmailDraft,
  contactTopics,
  CONTACT_MESSAGE_LIMIT,
  type ContactTopic,
} from "@/lib/contact";

const input =
  "w-full rounded-xl border border-(--border-strong) bg-(--fern-800) p-3 text-(--sand-300) focus-visible:outline-2 focus-visible:outline-(--sand-400)";
const button =
  "rounded-full border border-(--border-strong) px-5 py-3 text-(--sand-300) focus-visible:outline-2 disabled:opacity-40";
export function ContactComposer() {
  const [topic, setTopic] = useState<ContactTopic>("feedback"),
    [message, setMessage] = useState(""),
    [email, setEmail] = useState(""),
    [notice, setNotice] = useState<string | null>(null);
  const selected = contactTopics.find((t) => t.id === topic)!,
    mailto = buildContactMailto(topic, message, email);
  const edit = () => setNotice(null);
  const launch = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!mailto || !event.currentTarget.closest("form")?.reportValidity()) {
      event.preventDefault();
      return;
    }
    setNotice(
      "Email draft requested. Finish sending in your email app. If it did not open, copy the address and message below into your email service.",
    );
  };
  const copy = async (kind: "address" | "message") => {
    try {
      await navigator.clipboard.writeText(
        kind === "address" ? selected.email : message,
      );
      setNotice(
        kind === "address" ? "Email address copied." : "Message copied.",
      );
    } catch {
      setNotice(
        "Copy is unavailable. Select the email address or message and copy it manually.",
      );
    }
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        event.currentTarget
          .querySelector<HTMLAnchorElement>("[data-email-draft]")
          ?.click();
      }}
      className="space-y-6"
    >
      <div className="space-y-2">
        <label htmlFor="contact-topic" className="block">
          What would you like help with?
        </label>
        <select
          id="contact-topic"
          className={input}
          value={topic}
          onChange={(e) => {
            setTopic(e.target.value as ContactTopic);
            edit();
          }}
        >
          {contactTopics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <label htmlFor="contact-email" className="block">
          Reply email (optional)
        </label>
        <input
          id="contact-email"
          type="email"
          autoComplete="email"
          maxLength={254}
          className={input}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            edit();
          }}
          aria-describedby="contact-email-note"
        />
        <p id="contact-email-note" className="text-sm">
          Include an address if you want a reply. You can also send from your
          email app without adding one here.
        </p>
      </div>
      <div className="space-y-2">
        <label htmlFor="contact-message" className="block">
          Your message
        </label>
        <textarea
          id="contact-message"
          rows={7}
          required
          maxLength={CONTACT_MESSAGE_LIMIT}
          className={input + " min-h-44 resize-y"}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            edit();
          }}
          aria-describedby="contact-count"
        />
        <p id="contact-count" className="text-sm">
          {message.length} / {CONTACT_MESSAGE_LIMIT} characters
        </p>
      </div>
      <p className="[overflow-wrap:anywhere]">
        To:{" "}
        <span className="select-text text-(--sand-300)">{selected.email}</span>
        <br />
        Subject: {selected.subject}
      </p>
      <div className="flex flex-wrap gap-3">
        <a
          role="link"
          data-email-draft
          href={mailto ? (topic === "feedback" ? feedbackGmailDraft(message, email) : mailto) : undefined}
          target={topic === "feedback" ? "_blank" : undefined}
          rel={topic === "feedback" ? "noopener noreferrer" : undefined}
          aria-disabled={!mailto}
          tabIndex={mailto ? 0 : -1}
          onClick={launch}
          className={
            button + " bg-(--fern-700)" + (!mailto ? " opacity-40" : "")
          }
        >
          {topic === "feedback" ? "Open Gmail draft" : "Open email draft"}
        </a>
        <button
          type="button"
          className={button}
          onClick={() => void copy("address")}
        >
          Copy email address
        </button>
        <button
          type="button"
          className={button}
          disabled={!message.trim()}
          onClick={() => void copy("message")}
        >
          Copy message
        </button>
      </div>
      <p role="status" className="min-h-6">
        {notice}
      </p>
      <p className="text-sm">
        This opens a draft {topic === "feedback" ? "in Gmail in a new tab" : "in your configured email app"}. You decide when to send
        it. This page cannot confirm delivery; your message stays here until you
        leave or reload.
      </p>
    </form>
  );
}
