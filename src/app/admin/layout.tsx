import { requireStaff } from '@/lib/auth';
import { AppShell } from '@/components/app-shell';
import { getSetting } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await requireStaff();
  return (
    <AppShell help={{ whatsapp: getSetting('support.whatsapp') || null, email: getSetting('support.email') || null }} userName={s.user.name} orgName={s.org.name} kind={s.org.kind} isSuper>
      {children}
    </AppShell>
  );
}
