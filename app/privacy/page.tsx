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

        <h3>Third Party Services</h3>
        <p>We rely on the following third-party infrastructure providers to operate Laazo:</p>
        <ul>
          <li><strong>Supabase</strong> — account authentication and identity verification.</li>
          <li><strong>Groq</strong> — AI inference for onboarding questions and your Pitch.</li>
          <li><strong>Amazon Web Services (S3)</strong> — secure storage of profile photos.</li>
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
          <li>Maintain and improve the reliability of the Service.</li>
        </ul>
      </section>

      <section>
        <h2>Security</h2>
        <p>
          We use industry-standard safeguards including encryption at rest for sensitive
          fields (email, chat messages), password hashing, and access controls that
          limit which systems and staff can view raw data. No method of transmission or
          storage is 100% secure, and we cannot guarantee absolute security.
        </p>
      </section>

      <section>
        <h2>User Rights</h2>
        <p>
          You may request access to, correction of, or deletion of your personal
          information by contacting us (see &ldquo;Contact&rdquo; below). Because
          self-service account deletion is not yet available in the app, deletion
          requests are currently handled manually by our team.
        </p>
      </section>

      <section>
        <h2>Data Retention</h2>
        <p>
          We retain account, profile, and onboarding data for as long as your account is
          active. Reports and blocks are retained indefinitely to help us prevent abuse
          and protect other users, even after an account is deleted. We do not currently
          run automated, scheduled deletion of inactive accounts; if you would like your
          data removed, contact us and we will process the request manually.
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
          <a href="mailto:support@laazo.online">support@laazo.online</a>.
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
