import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSuper } from '@/lib/auth';
import { APP_URL } from '@/lib/config';
import { viewSettings } from '@/lib/settings';
import { mailConfigured } from '@/lib/mail';
import { waReady } from '@/lib/whatsapp';
import { PageHeader } from '@/components/ui';
import { testEmailAction, testOpenAIAction, testWhatsAppAction } from '../actions';
import { CopyLine, SettingsGroup } from './settings-form';

export const metadata: Metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  await requireSuper();
  const all = viewSettings();
  const g = (group: string) => all.filter((s) => s.group === group);
  const hook = `${APP_URL}/api/whatsapp/webhook`;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" sub="Keys and switches for the whole platform. Changes apply straight away. No restart needed."
        actions={<Link href="/admin" className="inline-flex h-10 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold hover:bg-[#f6eef3]">Back to admin</Link>} />

      <SettingsGroup group="whatsapp" title="WhatsApp sending" hint={waReady() ? 'Connected details are saved. Use Test to check them with Meta.' : 'Paste the details from Meta here. Guests then get invitations automatically.'}
        items={g('whatsapp')} test={testWhatsAppAction} testLabel="Test WhatsApp"
        extra={<div className="grid gap-3 sm:grid-cols-2"><CopyLine label="Webhook address (paste in Meta, Configuration)" value={hook} /></div>} />

      <SettingsGroup group="ai" title="AI card pictures" hint="Lets customers whose account allows it make card backgrounds with AI." items={g('ai')} test={testOpenAIAction} testLabel="Test OpenAI key" />

      <SettingsGroup group="access" title="Sign-ups and new accounts" hint="Who can join, and what a new account starts with." items={g('access')} />

      <SettingsGroup group="labels" title="Printable labels" hint="Name labels, seat cards, table cards and gift tags." items={g('labels')} />

      <SettingsGroup group="support" title="Help for your customers" hint="Shows a Need help? button inside Nyoto." items={g('support')} />

      <SettingsGroup group="email" title="Email sending" hint={mailConfigured() ? 'A mail server is saved.' : 'Needed for email alerts. Create an email address in cPanel (Email Accounts) and enter its details.'}
        items={g('email')} test={testEmailAction} testLabel="Send me a test email" />

      <SettingsGroup group="notify" title="Email alerts" hint="Needs the email settings above." items={g('notify')} />

      <p className="text-sm text-mute">Passwords and keys are stored encrypted and are never shown again after saving. Only the owner login can open this page.</p>
    </div>
  );
}
