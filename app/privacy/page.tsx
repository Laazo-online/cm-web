import type { Metadata } from 'next';
import { LegalLayout } from '@/components/LegalLayout';

export const metadata: Metadata = {
  title: 'Privacy Policy — Laazo',
  description: 'How Laazo collects, uses, and protects your information.',
};

const EFFECTIVE_DATE = 'July 8, 2026';

export default function PrivacyPolicyPage() {
  return (
    <LegalLayout title="Privacy Policy" effectiveDate={EFFECTIVE_DATE}>
      <section>
        <h2>Introduction</h2>
        <p>
          This Privacy Policy explains how Laazo (&ldquo;Laazo,&rdquo; &ldquo;we,&rdquo;
          &ldquo;us,&rdquo; or &ldquo;our&rdquo;) collects, uses, stores, and protects
          information when you use our mobile application and related services
          (together, the &ldquo;Service&rdquo;). By creating an account, you agree to the
          practices described here.
        </p>
      </section>

      <section>
        <h2>What Laazo Is</h2>
        <p>
          Laazo is a university-exclusive, anonymous social discovery app that helps
          verified students form meaningful conversations before appearance becomes the
          focus. New students match anonymously, chat behind an AI-generated
          introduction, and may later choose to mutually reveal photos with a match.
        </p>
      </section>

      <section>
        <h2>Information We Collect</h2>

        <h3>Account Information</h3>
        <p>
          When you sign up, we collect your university email address and verify it with
          a one-time passcode (OTP). Your email is never stored in plain text: it is
          encrypted at rest (AES-256-GCM) and a separate one-way hash is used only to
          check for duplicate accounts. You also create a password, which we store as a
          salted hash — we never store or have access to your plaintext password.
        </p>

        <h3>Profile Information</h3>
        <p>
          During onboarding we collect your date of birth (used only to confirm you are
          18 or older and to calculate your age), gender, gender preference, and your
          university and campus. Access to Laazo is currently limited to an allow‑listed
          set of university email domains.
        </p>

        <h3>Onboarding Responses</h3>
        <p>
          We collect your answers to a fixed set of tap-based personality questions, and
          your free-text answers to three follow-up questions that are personalized to
          you (see &ldquo;AI Generated Content&rdquo; below).
        </p>

        <h3>AI Generated Content</h3>
        <p>
          We use an AI provider (Groq, running Llama models) to (1) generate three
          personalized follow-up questions from your tap-based answers, and (2) generate
          a one-time anonymous &ldquo;Pitch,&rdquo; a few conversation starters, and an
          optional fun fact from all of your onboarding answers. This generated content
          is created once and reused for every match — it is not regenerated per match.
          AI does not decide who you are matched with, and generated content is designed
          to avoid exposing personally identifying details such as your name, department,
          clubs, or living location.
        </p>

        <h3>Photos</h3>
        <p>
          Your profile photo is uploaded directly to secure cloud storage (Amazon S3).
          Your photo is not shown to matches by default — it is withheld until you and a
          match mutually agree to a &ldquo;reveal.&rdquo; This is enforced through access
          control on our servers, not through blurring or other image processing.
        </p>

        <h3>Chat Messages</h3>
        <p>
          Messages you send to matches are encrypted at rest using AES-256-GCM with a
          key managed by Laazo. Delivery and read status are stored to support normal
          chat functionality (e.g. read receipts).
        </p>

        <h3>Chat Encryption</h3>
        <p>
          To be precise about what this means: messages are encrypted in transit and at
          rest with a key that Laazo controls. This is <strong>not</strong> end-to-end
          encryption — Laazo is technically able to decrypt message content, for example
          to investigate a report of abuse. We do not read messages other than for
          moderation, safety, or legal purposes.
        </p>

        <h3>Device &amp; Diagnostic Information</h3>
        <p>
          If you enable notifications, we register a push notification token for your
          device (via Apple&rsquo;s and Google&rsquo;s push services, through Expo) so we
          can deliver match and message alerts. We also use Sentry for crash and error
          reporting, which automatically collects technical diagnostic data — such as
          device model, OS version, IP address, and error stack traces — when the app
          crashes or encounters an error. This diagnostic data does not include your chat
          messages, onboarding answers, or email address.
        </p>

        <h3>Third Party Services</h3>
        <p>We rely on the following third-party infrastructure providers to operate Laazo:</p>
        <ul>
          <li><strong>Supabase</strong> — account authentication and identity verification.</li>
          <li><strong>Groq</strong> — AI inference for onboarding questions and your Pitch.</li>
          <li><strong>Amazon Web Services (S3)</strong> — secure storage of profile photos.</li>
          <li><strong>Sentry</strong> — crash and error diagnostics.</li>
          <li>
            <strong>Expo</strong> — delivers push notifications for matches and messages
            via Apple&rsquo;s and Google&rsquo;s push services.
          </li>
        </ul>
        <p>
          We do not currently use third-party advertising, analytics, or payment
          processors, and we do not sell your personal information to anyone.
        </p>
      </section>

      <section>
        <h2>How We Use Information</h2>
        <p>We use the information above to:</p>
        <ul>
          <li>Verify you are an eligible university student and are 18 or older.</li>
          <li>Operate matching, chat, and the mutual reveal flow.</li>
          <li>Generate your anonymous Pitch and conversation starters.</li>
          <li>Investigate reports, enforce blocks, and maintain platform safety.</li>
          <li>Send push notifications for new matches and messages, if you enable them.</li>
          <li>Diagnose and fix crashes and errors.</li>
          <li>Maintain and improve the reliability of the Service.</li>
        </ul>
      </section>

      <section>
        <h2>Security</h2>
        <p>
          All data sent between the app and our servers is encrypted in transit using
          HTTPS/TLS. We additionally use encryption at rest for sensitive fields (email,
          chat messages), password hashing, and access controls that limit which systems
          and staff can view raw data. No method of transmission or storage is 100%
          secure, and we cannot guarantee absolute security.
        </p>
      </section>

      <section>
        <h2>User Rights</h2>
        <p>
          You can permanently delete your account and its data at any time from within
          the app (You → Delete profile). This takes effect immediately and cannot be
          undone. For access to, correction of, or any other request about your personal
          information not covered by in-app self-service, contact us (see
          &ldquo;Contact&rdquo; below).
        </p>
      </section>

      <section>
        <h2>Data Retention</h2>
        <p>
          We retain account, profile, and onboarding data for as long as your account is
          active. Deleting your account from within the app permanently removes this
          data. Reports and blocks are retained indefinitely to help us prevent abuse and
          protect other users, even after an account is deleted. We do not currently run
          automated, scheduled deletion of accounts that haven&rsquo;t been explicitly
          deleted by their owner.
        </p>
      </section>

      <section>
        <h2>Children&rsquo;s Privacy</h2>
        <p>
          Laazo is intended only for university students who are at least 18 years old.
          We do not knowingly collect information from anyone under 18. If we learn that
          we have collected information from someone under 18, we will delete it.
        </p>
      </section>

      <section>
        <h2>Contact</h2>
        <p>
          Questions about this Privacy Policy or your data can be sent to{' '}
          <a href="mailto:privacy@laazo.online">privacy@laazo.online</a>.
        </p>
      </section>

      <section>
        <h2>Policy Updates</h2>
        <p>
          We may update this Privacy Policy as Laazo evolves. If we make material
          changes, we will update the effective date above and, where appropriate,
          notify you in the app.
        </p>
      </section>
    </LegalLayout>
  );
}
