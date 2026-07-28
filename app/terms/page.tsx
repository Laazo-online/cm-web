import type { Metadata } from 'next';
import { LegalLayout } from '@/components/LegalLayout';

export const metadata: Metadata = {
  title: 'Terms & Conditions — Laazo',
  description: 'The rules that govern your use of Laazo.',
};

const EFFECTIVE_DATE = 'July 8, 2026';

export default function TermsPage() {
  return (
    <LegalLayout title="Terms & Conditions" effectiveDate={EFFECTIVE_DATE}>
      <section>
        <h2>Acceptance</h2>
        <p>
          By creating a Laazo account or using the Laazo app (the &ldquo;Service&rdquo;),
          you agree to these Terms &amp; Conditions and to our{' '}
          <a href="/privacy">Privacy Policy</a>. If you do not agree, do not use the
          Service.
        </p>
      </section>

      <section>
        <h2>Eligibility (18+)</h2>
        <p>
          You must be at least 18 years old to use Laazo. We verify your date of birth
          during onboarding and will not create a profile for anyone under 18.
        </p>
      </section>

      <section>
        <h2>University Email Requirement</h2>
        <p>
          Laazo is exclusive to verified students at participating universities. You
          must sign up with a university email address from an approved campus domain
          and verify it with a one-time passcode. Attempting to bypass this
          verification, or using an email address that does not belong to you, is a
          violation of these Terms.
        </p>
      </section>

      <section>
        <h2>Anonymous Platform Rules</h2>
        <p>
          Laazo&rsquo;s core design keeps you anonymous to your matches until you both
          choose to reveal photos. You agree not to attempt to identify, deanonymize, or
          circumvent the anonymity of another user before a mutual reveal, including by
          asking for or sharing identifying details such as full name, Instagram handle,
          phone number, hostel, or exact location.
        </p>
      </section>

      <section>
        <h2>Community Guidelines</h2>
        <p>You agree not to use Laazo to:</p>
        <ul>
          <li>Harass, threaten, demean, or abuse another user.</li>
          <li>Post or send hateful, sexually explicit, or illegal content.</li>
          <li>Impersonate another person or misrepresent your identity, age, or university.</li>
          <li>Solicit money, sell products or services, or run scams.</li>
          <li>Use bots, scripts, or automated tools to access the Service.</li>
          <li>
            Post, send, solicit, or request any content that depicts, sexualizes, or
            endangers a minor.
          </li>
        </ul>
        <p>
          Laazo has zero tolerance for child sexual abuse and exploitation (CSAE). Any
          account involved in this kind of content or behavior is removed immediately and
          reported to the National Center for Missing &amp; Exploited Children (NCMEC)
          and/or law enforcement, as required by law.
        </p>
      </section>

      <section>
        <h2>User Responsibilities</h2>
        <p>
          You are responsible for the content of your profile answers and messages, and
          for keeping your password confidential. You are responsible for anything that
          happens under your account.
        </p>
      </section>

      <section>
        <h2>Chat Rules</h2>
        <p>
          Chat with matches is intended for respectful, good-faith conversation. Messages
          are stored encrypted on our servers to operate the Service and may be reviewed
          by our team if a message is reported or required for a safety or legal
          investigation.
        </p>
      </section>

      <section>
        <h2>Photo Reveal Rules</h2>
        <p>
          Your profile photo is only shared with a match after both of you request and
          accept a reveal. You may decline or ignore a reveal request at any time. Do not
          pressure a match into revealing, and do not screenshot, save, or redistribute a
          revealed photo without that person&rsquo;s consent.
        </p>
      </section>

      <section>
        <h2>Reporting</h2>
        <p>
          If another user violates these Terms, you can report them from the chat or
          profile screen. Reports are reviewed by our team and are kept on file to help
          us identify repeat offenders, even if the reported account is later removed.
        </p>
      </section>

      <section>
        <h2>Blocking</h2>
        <p>
          You can block another user at any time. Blocking immediately ends any active
          match with that user and prevents you from being matched with them again.
        </p>
      </section>

      <section>
        <h2>Account Suspension</h2>
        <p>
          We may suspend or terminate your account, without notice, if you violate these
          Terms, abuse the Service, or if we believe your continued use poses a risk to
          other users or to Laazo.
        </p>
      </section>

      <section>
        <h2>Deleting Your Account</h2>
        <p>
          You can delete your own account at any time from within the app (You → Delete
          profile). This permanently removes your account and is not reversible. See our{' '}
          <a href="/privacy">Privacy Policy</a> for what happens to your data when you do
          this.
        </p>
      </section>

      <section>
        <h2>Intellectual Property</h2>
        <p>
          Laazo and its branding, design, and software are owned by Laazo. You retain
          ownership of the content you submit (such as your photos and messages), but you
          grant Laazo a license to store, process, and display that content as necessary
          to operate the Service, including generating your anonymous Pitch from your
          onboarding answers. We do not use your onboarding answers, Pitch, or chat
          messages to train AI models, and we do not permit our AI infrastructure
          provider to use this content for that purpose.
        </p>
      </section>

      <section>
        <h2>Limitation of Liability</h2>
        <p>
          Laazo is provided &ldquo;as is.&rdquo; We do not guarantee that you will be
          matched, that matches will meet your expectations, or that the Service will be
          uninterrupted or error-free. To the fullest extent permitted by law, Laazo is
          not liable for any indirect, incidental, or consequential damages arising from
          your use of the Service or your interactions with other users, on or off the
          platform.
        </p>
      </section>

      <section>
        <h2>Contact</h2>
        <p>
          Questions about these Terms can be sent to{' '}
          <a href="mailto:privacy@laazo.online">privacy@laazo.online</a>.
        </p>
      </section>

      <section>
        <h2>Changes to Terms</h2>
        <p>
          We may update these Terms as Laazo evolves. If we make material changes, we
          will update the effective date above and, where appropriate, notify you in the
          app. Continued use of the Service after changes take effect means you accept
          the updated Terms.
        </p>
      </section>
    </LegalLayout>
  );
}
