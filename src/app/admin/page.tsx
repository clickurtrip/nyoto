import { desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { events, guests, orders, orgs, users } from '@/lib/schema';
import { BILLING_LABEL, inr } from '@/lib/pricing';
import { Badge, Button, Card, CardHeader, PageHeader, Stat, inputClass } from '@/components/ui';
import { markOrderPaid, removeManager, updateAccountFeatures, updateOrgBilling } from './actions';
import { CreateAccountForm, CreateManagerForm, ResetPasswordButton } from './account-tools';
import { timeAgo } from '@/lib/format';
import { requireStaff } from '@/lib/auth';
import { APP_URL } from '@/lib/config';
import Link from 'next/link';

export default async function AdminPage() {
  const me = await requireStaff();
  const isSuper = me.isSuper;
  const loginUrl = `${APP_URL}/login`;
  const count = (t: typeof orgs | typeof events | typeof guests) => db.select({ n: sql<number>`count(*)` }).from(t).get()!.n;
  const sent = db.select({ n: sql<number>`count(*)` }).from(guests).where(eq(guests.sendStatus, 'sent')).get()!.n;
  const opened = db.select({ n: sql<number>`count(*)` }).from(guests).where(sql`${guests.openedAt} is not null`).get()!.n;
  const revenue = db.select({ n: sql<number>`coalesce(sum(amount),0)` }).from(orders).where(eq(orders.status, 'paid')).get()!.n;
  const list = db
    .select({
      o: orgs,
      events: sql<number>`(select count(*) from events e where e.org_id = "orgs"."id")`,
      guests: sql<number>`(select count(*) from guests g join events e on e.id = g.event_id where e.org_id = "orgs"."id")`,
      email: sql<string>`(select email from users u where u.org_id = "orgs"."id" order by created_at limit 1)`,
    })
    .from(orgs)
    .orderBy(desc(orgs.createdAt))
    .all();
  const staffRows = db.select({ id: users.id, orgId: users.orgId, role: users.role, name: users.name, email: users.email, createdAt: users.createdAt }).from(users).where(inArray(users.role, ['superadmin', 'manager'])).all();
  const staffOrgs = new Map(staffRows.map((u) => [u.orgId, u.role]));
  const managers = staffRows.filter((u) => u.role === 'manager');
  const pending = db.select({ o: orders, org: orgs.name }).from(orders).leftJoin(orgs, eq(orgs.id, orders.orgId)).where(eq(orders.status, 'pending')).orderBy(desc(orders.createdAt)).all();

  const box = 'flex items-center gap-1.5 text-sm';
  return (
    <div>
      <PageHeader
        title={isSuper ? 'Platform admin' : 'Customer manager'}
        sub={isSuper ? 'Accounts, plans and payments across all customers' : 'Create logins for customers and choose what each account can use'}
        actions={isSuper ? <Link href="/admin/settings" className="inline-flex h-10 items-center rounded-xl bg-night px-4 text-sm font-semibold text-white hover:opacity-90">Settings and keys</Link> : undefined}
      />
      <div className={`grid gap-3 ${isSuper ? 'grid-cols-2 md:grid-cols-5' : 'grid-cols-2'}`}>
        <Stat label="Accounts" value={count(orgs)} />
        <Stat label="Events" value={count(events)} />
        {isSuper && <Stat label="Guests" value={count(guests)} />}
        {isSuper && <Stat label="Invites sent" value={sent} sub={`${opened} opened`} tone="pink" />}
        {isSuper && <Stat label="Paid revenue" value={inr(revenue)} tone="green" />}
      </div>

      <Card className="mt-6">
        <CardHeader title="Create a login" hint="Give someone a login to try Nyoto, and choose what they can use. You can change this later." />
        <CreateAccountForm isSuper={isSuper} loginUrl={loginUrl} />
      </Card>

      <Card className="mt-6">
        <CardHeader title="Accounts" hint="Switch features on or off for each account, set an event limit, or pause an account." />
        <div className="divide-y divide-line">
          {list.map(({ o, events: ev, guests: gu, email }) => (
            <div key={o.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">{o.name}</p>
                <Badge tone={o.kind === 'partner' ? 'blue' : 'gray'}>{o.kind}</Badge>
                {staffOrgs.has(o.id) ? <Badge tone="green">{staffOrgs.get(o.id) === 'superadmin' ? 'Owner' : 'Team'}</Badge> : null}
                {o.paused ? <Badge tone="amber">Paused</Badge> : null}
              </div>
              <p className="text-xs text-mute">{email} · {ev} events · {isSuper ? `${gu} guests · ` : ''}joined {timeAgo(o.createdAt)}</p>
              {staffOrgs.has(o.id) && !isSuper ? null : staffOrgs.get(o.id) === 'superadmin' ? null : (
                <>
                  <form action={updateAccountFeatures} className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-3">
                    <input type="hidden" name="id" value={o.id} />
                    <label className={box}><input type="checkbox" name="featCollect" defaultChecked={o.featCollect} className="size-4 accent-[#b0245f]" /> Guest documents</label>
                    <label className={box}><input type="checkbox" name="featAi" defaultChecked={o.featAi} className="size-4 accent-[#b0245f]" /> AI card designs</label>
                    <label className={box}><input type="checkbox" name="featWa" defaultChecked={o.featWa} className="size-4 accent-[#b0245f]" /> Automatic WhatsApp sending</label>
                    <label className={box}><input type="checkbox" name="labelsUnlocked" defaultChecked={o.labelsUnlocked} className="size-4 accent-[#b0245f]" /> Labels unlocked (no watermark)</label>
                    <label className="text-xs text-mute">Event limit (0 = none)
                      <input name="maxEvents" type="number" min={0} defaultValue={o.maxEvents} className={inputClass + ' mt-1 !w-24'} />
                    </label>
                    <label className={box}><input type="checkbox" name="paused" defaultChecked={o.paused} className="size-4 accent-[#b0245f]" /> Paused</label>
                    <Button size="sm" variant="outline">Save</Button>
                  </form>
                  {isSuper && (
                    <form action={updateOrgBilling} className="mt-3 flex flex-wrap items-end gap-3">
                      <input type="hidden" name="id" value={o.id} />
                      <label className="text-xs text-mute">Plan
                        <select name="billingMode" defaultValue={o.billingMode} className={inputClass + ' mt-1 !w-44'}>
                          {Object.entries(BILLING_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                      </label>
                      <label className="text-xs text-mute">Discount %
                        <input name="discountPct" type="number" min={0} max={90} defaultValue={o.discountPct} className={inputClass + ' mt-1 !w-24'} />
                      </label>
                      <label className="text-xs text-mute">Commission %
                        <input name="commissionPct" type="number" min={0} max={90} defaultValue={o.commissionPct} className={inputClass + ' mt-1 !w-24'} />
                      </label>
                      <Button size="sm" variant="outline">Save plan</Button>
                    </form>
                  )}
                  <div className="mt-3"><ResetPasswordButton orgId={o.id} loginUrl={loginUrl} /></div>
                </>
              )}
            </div>
          ))}
        </div>
      </Card>

      {isSuper && (
        <>
          <Card className="mt-6">
            <CardHeader title="Payments due" />
            {pending.length === 0 ? <p className="px-5 py-6 text-sm text-mute">Nothing waiting for payment.</p> : (
              <ul className="divide-y divide-line">
                {pending.map(({ o, org }) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <span>{org} · {o.packageId} · <b>{inr(o.amount)}</b></span>
                    <form action={markOrderPaid}><input type="hidden" name="id" value={o.id} /><Button size="sm" variant="outline">Mark paid</Button></form>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="mt-6">
            <CardHeader title="Customer managers" hint="A manager can create logins and switch features for customers. They cannot see revenue, payments, billing plans, or any customer's guests and files." />
            {managers.length > 0 && (
              <ul className="divide-y divide-line">
                {managers.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <span><b>{m.name}</b> · {m.email}</span>
                    <form action={removeManager}><input type="hidden" name="id" value={m.id} /><Button size="sm" variant="outline">Remove</Button></form>
                  </li>
                ))}
              </ul>
            )}
            <CreateManagerForm loginUrl={loginUrl} />
          </Card>
        </>
      )}
    </div>
  );
}
