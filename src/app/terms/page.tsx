import type { Metadata } from 'next';
import { APP_NAME } from '@/lib/config';
import { Contact, LegalShell, operator } from '@/components/legal';

export const metadata: Metadata = { title: 'Terms of Service' };
export const dynamic = 'force-dynamic';

export default function TermsPage() {
  const o = operator();
  return (
    <LegalShell title="Terms of Service">
      <p>These terms apply when you use {APP_NAME}, run by {o.name} ("we", "us"). By creating an account or using an invitation page you agree to them. If you do not agree, please do not use the service.</p>

      <h2>What {APP_NAME} does</h2>
      <p>{APP_NAME} lets a host make personalised wedding invitation cards and pages, send them to guests on WhatsApp, and see who has opened and replied. Features such as AI card pictures and automatic WhatsApp sending may be limited per account.</p>

      <h2>Accounts</h2>
      <ul>
        <li>Give accurate details and keep your password private. You are responsible for what happens under your login.</li>
        <li>You must be an adult able to enter a contract.</li>
        <li>We may pause or close accounts that break these terms or put the service or other people at risk.</li>
      </ul>

      <h2>Your guests and permission to message them</h2>
      <ul>
        <li>You must only add people you know and who would reasonably expect an invitation from you. Do not use {APP_NAME} for spam, advertising, or messages to strangers.</li>
        <li>You are responsible for having the right to contact each guest, and for following WhatsApp's Business and Commerce policies and the law.</li>
        <li>You decide what guest information to collect. If you collect IDs, tickets or photos, tell guests why, keep them safe, and delete them when the event is over.</li>
        <li>You are responsible for the content you upload or write: names, photos, videos, text and card designs. Do not upload anything unlawful, hateful, misleading, or that you have no right to use.</li>
      </ul>

      <h2>AI card pictures</h2>
      <p>Pictures made with AI are generated automatically from the style you choose. Check them before you send. You are responsible for how you use them, and we cannot promise that a picture will be free of errors or unique.</p>

      <h2>Fees</h2>
      <p>Some plans are free during the beta. Where fees apply, they are shown before you confirm, are in Indian rupees, and may be subject to tax. Third-party costs such as WhatsApp message charges may be billed separately by Meta. Unless the law says otherwise, fees already paid are not refundable once invitations have been sent.</p>

      <h2>Availability</h2>
      <p>We work to keep {APP_NAME} running, but it is provided "as is" without a promise that it will always be available, error-free, or that every message will be delivered. WhatsApp delivery depends on WhatsApp and the guest's phone. Please send invitations early and keep a copy of your guest list.</p>

      <h2>Our liability</h2>
      <p>To the extent the law allows, we are not liable for indirect or consequential loss, for missed or undelivered invitations, or for events outside our control. Our total liability for any claim is limited to the amount you paid us in the three months before the claim. Nothing here limits liability that cannot lawfully be limited.</p>

      <h2>Your content and ours</h2>
      <p>You keep ownership of what you upload. You give us permission to store, process and display it to run the service for you. {APP_NAME}, its design and its software belong to us.</p>

      <h2>Ending your use</h2>
      <p>You can stop at any time and delete your events. We may remove data of closed accounts after a reasonable period. Sections that are meant to continue (such as liability and ownership) continue after use ends.</p>

      <h2>Changes</h2>
      <p>We may update these terms. The date at the top shows the latest version. Continuing to use {APP_NAME} after a change means you accept it.</p>

      <h2>Law</h2>
      <p>These terms are governed by the laws of India. Disputes will be handled by the courts of Mumbai, unless the law gives you a right to go elsewhere.</p>

      <h2>Contact us</h2>
      <Contact />
    </LegalShell>
  );
}
