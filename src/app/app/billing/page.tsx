import { desc, eq } from 'drizzle-orm';
import { requireSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { events, orders } from '@/lib/schema';
import { BILLING_LABEL, getPackage, inr, PACKAGES, PLUS_EXTRA_PER_100, quote } from '@/lib/pricing';
import { Badge, Card, CardHeader, EmptyState, PageHeader } from '@/components/ui';
import { dateMedium } from '@/lib/format';

export default async function BillingPage() {
  const { org } = await requireSession();
  const rows = db
    .select({ o: orders, title: events.coupleNames })
    .from(orders)
    .leftJoin(events, eq(events.id, orders.eventId))
    .where(eq(orders.orgId, org.id))
    .orderBy(desc(orders.createdAt))
    .all();
  const tone = { free: 'green', paid: 'green', pending: 'amber' } as const;
  const owed = rows.filter((r) => r.o.status === 'pending').reduce((a, r) => a + r.o.amount, 0);
  const earned = rows.reduce((a, r) => a + r.o.commission, 0);
  return (
    <div>
      <PageHeader title="Billing" sub={`Your plan: ${BILLING_LABEL[org.billingMode]}${org.billingMode === 'discount' ? ` (${org.discountPct}% off)` : org.billingMode === 'commission' ? ` (${org.commissionPct}% commission)` : ''}`} />
      {org.billingMode === 'beta_free' && (
        <p className="mb-5 rounded-xl bg-marigold-soft px-4 py-3 text-sm text-[#6b4700]">
          You are in early access, so every event is free. The prices below show what a paid plan will cost later.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        {PACKAGES.map((p) => {
          const q = quote(p.id, org);
          return (
            <Card key={p.id} className="p-5">
              <h3 className="font-semibold">{p.name}</h3>
              <p className="text-sm text-mute">Up to {p.guestCap} guests</p>
              <p className="mt-3 font-display text-3xl">{inr(q.free ? p.price : q.amount)}</p>
              {q.discount > 0 && <p className="text-sm text-mehendi">You save {inr(q.discount)} on {inr(q.listPrice)}</p>}
              {q.commission > 0 && <p className="text-sm text-mehendi">You earn {inr(q.commission)} per event</p>}
              <p className="mt-1 text-xs text-mute">+ GST. {p.blurb}</p>
            </Card>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-mute">More than 1,000 guests? The Grand plan plus {inr(PLUS_EXTRA_PER_100)} for every extra 100 guests, up to 10,000.</p>
      {(owed > 0 || earned > 0) && (
        <div className="mt-4 flex flex-wrap gap-6 text-sm">
          {owed > 0 && <span>Amount due: <b>{inr(owed)}</b></span>}
          {earned > 0 && <span>Commission on orders: <b>{inr(earned)}</b></span>}
        </div>
      )}
      <Card className="mt-6">
        <CardHeader title="Orders" />
        {rows.length === 0 ? <EmptyState title="No orders yet" body="An order is created whenever you create an event." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-mute"><tr><th className="px-5 py-3 font-medium">Event</th><th className="px-3 py-3 font-medium">Package</th><th className="px-3 py-3 font-medium">Date</th><th className="px-3 py-3 text-right font-medium">Amount</th><th className="px-5 py-3 font-medium">Status</th></tr></thead>
              <tbody>
                {rows.map(({ o, title }) => (
                  <tr key={o.id} className="border-t border-line">
                    <td className="px-5 py-3 font-medium">{title ?? 'Deleted event'}</td>
                    <td className="px-3 py-3">{getPackage(o.packageId).name}</td>
                    <td className="px-3 py-3 text-mute">{dateMedium(new Date(o.createdAt).toISOString().slice(0, 10))}</td>
                    <td className="tabular px-3 py-3 text-right">{inr(o.amount)}</td>
                    <td className="px-5 py-3"><Badge tone={tone[o.status]}>{o.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
