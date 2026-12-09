import { requireSession } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import { AccountForm } from '@/components/account-form';
import { logout } from '@/app/auth-actions';

export default async function SettingsPage() {
  const { user, org } = await requireSession();
  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" sub={`Signed in as ${user.email}`} />
      <AccountForm orgName={org.name} phone={user.phone ? `+${user.phone}` : org.phone} partner={org.kind === 'partner'} brandName={org.brandName} brandColor={org.brandColor} notifyReplies={user.notifyReplies} />
      <form action={logout} className="mt-8">
        <button className="text-sm font-semibold text-mute underline">Log out</button>
      </form>
    </div>
  );
}
