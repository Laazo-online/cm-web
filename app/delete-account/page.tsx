import type { Metadata } from 'next';
import { LegalLayout } from '@/components/LegalLayout';

export const metadata: Metadata = {
  title: 'Delete Your Account — Laazo',
  description: 'How to delete your Laazo account and what happens to your data.',
};

const EFFECTIVE_DATE = 'August 3, 2026';

export default function DeleteAccountPage() {
  return (
    <LegalLayout title="Delete Your Account" effectiveDate={EFFECTIVE_DATE}>
      <section>
        <p>
          This page describes how to delete your account and data in <strong>Laazo</strong>,
          developed and published by Sajal Chandra and Harshmeet Bath.
        </p>
      </section>

      <section>
        <h2>How to Delete Your Account</h2>
        <ol>
          <li>Open the Laazo app and sign in.</li>
          <li>Go to the &ldquo;You&rdquo; tab.</li>
          <li>Under &ldquo;Account,&rdquo; tap &ldquo;Delete profile.&rdquo;</li>
          <li>Confirm by tapping &ldquo;Delete everything.&rdquo;</li>
        </ol>
        <p>
          Your account and all associated data are deleted immediately.{' '}
          <strong>This cannot be undone.</strong>
        </p>
      </section>

      <section>
        <h2>If You No Longer Have the App or Can&rsquo;t Sign In</h2>
        <p>
          If you no longer have the app installed, or can&rsquo;t sign in to use the in-app
          option above, email{' '}
          <a href="mailto:privacy@laazo.online">privacy@laazo.online</a> from your registered
          university email address and request account deletion. We will manually verify and
          delete your account and all associated data within 7 days of your request.
        </p>
      </section>

      <section>
        <h2>What Gets Deleted</h2>
        <p>
          The following is deleted immediately and permanently (or within 7 days, for
          requests made by email):
        </p>
        <ul>
          <li>Your profile, onboarding answers, and AI-generated Pitch.</li>
          <li>Your photos, removed from storage.</li>
          <li>
            Your account and login identity (email, password) — you would need to sign up
            again to use Laazo afterward.
          </li>
          <li>
            All of your matches and the full message history in those matches — this also
            removes them from the other participant&rsquo;s side, since a conversation
            doesn&rsquo;t survive one person deleting their account.
          </li>
          <li>Any pending photo-reveal requests tied to your matches.</li>
        </ul>
      </section>

      <section>
        <h2>What&rsquo;s Retained</h2>
        <p>The following is retained, in de-identified form only:</p>
        <ul>
          <li>
            If you were ever reported by another user, or you reported someone, the
            report&rsquo;s reason and details stay on file for trust-and-safety
            record-keeping, but the record is de-identified — it is no longer linked to your
            account once it&rsquo;s deleted.
          </li>
          <li>
            If you were ever blocked by another user, that block stays in effect — it
            isn&rsquo;t reversed by deleting your account.
          </li>
        </ul>
        <p>
          There is no additional retention window beyond what&rsquo;s described above —
          in-app deletion is immediate, and email-requested deletion is completed within 7
          days.
        </p>
      </section>

      <section>
        <h2>Questions</h2>
        <p>
          Questions about account deletion can be sent to{' '}
          <a href="mailto:privacy@laazo.online">privacy@laazo.online</a>.
        </p>
      </section>
    </LegalLayout>
  );
}
