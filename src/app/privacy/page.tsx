import type { Metadata } from 'next';
import { APP_NAME } from '@/lib/config';
import { Contact, LegalShell, operator } from '@/components/legal';

export const metadata: Metadata = { title: 'Privacy Policy' };
export const dynamic = 'force-dynamic';

export default function PrivacyPage() {
  const o = operator();
  return (
    <LegalShell title="Privacy Policy">
      <p>{APP_NAME} helps families and event planners send personalised wedding invitations on WhatsApp and see who has replied. {APP_NAME} is run by {o.name} ("we", "us"). This page explains what information we handle, why, who we share it with, and how you can have it deleted.</p>

      <h2>Who this covers</h2>
      <ul>
        <li><b>Hosts</b>: families and planners who create an account and send invitations.</li>
        <li><b>Guests</b>: people who receive an invitation and open their invitation page or reply on WhatsApp.</li>
      </ul>
      <p>For guest information, the host decides what to collect and why, and we process it for them to run their invitations. If you are a guest and have a question about your invitation, you can also ask the host.</p>

      <h2>What we collect</h2>
      <p><b>From hosts:</b> name, email address, mobile number, a password (stored only as a one-way hash, never in readable form), event details (names, date, venue, programme, photos and video link they add), and the guest list they enter.</p>
      <p><b>About guests (entered by the host or given by the guest):</b></p>
      <ul>
        <li>Name, WhatsApp number, group and number of people invited.</li>
        <li>Their reply (coming, maybe, not coming), the number of people, and any note they write.</li>
        <li>If the host switches it on and the guest chooses to send them: a photo, an ID card, travel ticket details. These are optional and the guest is asked to agree first.</li>
        <li>Whether and when the invitation page was opened, and whether the video was played, with the type of phone or browser used. We do not use advertising or tracking cookies on invitation pages.</li>
        <li>Messages the guest sends to the host's WhatsApp number about their invitation (for example "YES" or a photo).</li>
      </ul>

      <h2>Why we use it</h2>
      <ul>
        <li>To make each guest's personal invitation card and page.</li>
        <li>To send invitations and replies on WhatsApp, and to show the host who has replied.</li>
        <li>To run the service: accounts, security, support and preventing misuse.</li>
        <li>To tell hosts (by email, if they have not turned it off) when guests reply, and to tell us about new sign-ups.</li>
      </ul>
      <p>We do not sell personal information, and we do not use guest information for advertising.</p>

      <h2>Who we share it with</h2>
      <ul>
        <li><b>WhatsApp (Meta)</b>: to send and receive WhatsApp messages we pass the guest's number, name and invitation link to the WhatsApp Business Platform. Meta handles that data under its own terms and privacy policy.</li>
        <li><b>Our hosting provider</b>: our servers and storage are provided by a hosting company, whose data centres may be outside India.</li>
        <li><b>Video and map links</b>: if a host adds a YouTube, Google Drive or Vimeo video, that company may collect information when a guest taps play, under its own policy. Maps open on the guest's own request.</li>
        <li><b>OpenAI</b>: if a host uses AI to make card pictures, only the text description of the style is sent. Guest names and numbers are not.</li>
        <li><b>Email provider</b>: to send alerts to hosts.</li>
        <li><b>Authorities</b>, where the law requires it.</li>
      </ul>

      <h2>Cookies</h2>
      <p>Hosts who log in get one cookie that keeps them signed in. Invitation pages do not set cookies of their own.</p>

      <h2>How long we keep it</h2>
      <p>We keep information until the host deletes the event or the account, or until it is deleted at the request of the person it is about (see <a className="underline" href="/data-deletion">Delete my data</a>). Hosts should delete ID and ticket files once the event is over. Backups are removed on our normal schedule.</p>

      <h2>How we protect it</h2>
      <p>Passwords are stored as one-way hashes, platform keys are stored encrypted, uploaded ID and ticket files are not publicly reachable and are shown only to the host who owns the event, and photos are stripped of location data. No system is perfectly secure, so we cannot promise absolute security.</p>

      <h2>Your choices and rights</h2>
      <ul>
        <li>Ask to see, correct or delete your information.</li>
        <li>Guests can delete their own information with the "Delete my information" link at the bottom of their invitation page.</li>
        <li>Hosts can delete an event (which removes its guests, replies, uploads and images) from the event's Settings.</li>
        <li>You can stop WhatsApp messages from a business at any time by blocking the number in WhatsApp.</li>
      </ul>

      <h2>Children</h2>
      <p>{APP_NAME} is for adults. We do not knowingly collect information from children for our own purposes. A host may list family members of any age as guests, and is responsible for that.</p>

      <h2>Changes</h2>
      <p>If we change this policy we will update the date at the top. Material changes will be shown to hosts when they log in.</p>

      <h2>Contact us</h2>
      <Contact />
    </LegalShell>
  );
}
