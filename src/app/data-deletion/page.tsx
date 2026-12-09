import type { Metadata } from 'next';
import { APP_NAME } from '@/lib/config';
import { Contact, LegalShell } from '@/components/legal';

export const metadata: Metadata = { title: 'Delete my data' };
export const dynamic = 'force-dynamic';

export default function DataDeletionPage() {
  return (
    <LegalShell title="Delete my data">
      <p>You can have the information {APP_NAME} holds about you deleted. Choose the case that fits you.</p>

      <h2>I received an invitation (guest)</h2>
      <ol className="list-decimal space-y-1.5 pl-5">
        <li>Open the invitation message you received on WhatsApp and tap your invitation link.</li>
        <li>Scroll to the bottom of the page and tap <b>Delete my information</b>.</li>
        <li>Tap <b>Yes, delete</b>.</li>
      </ol>
      <p>This removes your name, WhatsApp number, reply, notes, any photo, ID or ticket you sent, and your invitation card image. The link stops working straight away. It cannot be undone.</p>
      <p>If you cannot find your invitation link, contact us (below) from the WhatsApp number or email address involved and we will delete it for you.</p>

      <h2>I have a {APP_NAME} account (host)</h2>
      <ul>
        <li><b>Delete an event:</b> open the event, go to <b>Settings</b>, and use <b>Delete this event</b>. This removes its guests, replies, uploads, photos and invitation images.</li>
        <li><b>Delete your whole account:</b> contact us from the email address or mobile number on the account and we will delete the account and all its events.</li>
      </ul>

      <h2>What happens next</h2>
      <p>We delete the information from our live system straight away for the guest link and event deletion, and within 30 days for requests sent to us. Backups are overwritten on their normal cycle. We may keep a minimum record where the law requires it (for example payment records).</p>
      <p>Messages already delivered to you on WhatsApp are on your phone and in WhatsApp. To remove them, delete the chat in WhatsApp. WhatsApp keeps its own data under Meta's policy.</p>

      <h2>Contact us</h2>
      <Contact />
      <p>Please tell us the name and number the invitation was sent to, and which event it was for.</p>
    </LegalShell>
  );
}
