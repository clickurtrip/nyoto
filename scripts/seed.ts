// Creates a demo family account with one event and sample guests. Safe to re-run.
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { db } from '../src/lib/db';
import { orgs, users } from '../src/lib/schema';
import { newId } from '../src/lib/ids';
import { activateEvent, addGuests, createDraftEvent, setDraftPlan } from '../src/lib/events';

const EMAIL = 'demo@example.com';
const PASSWORD = 'demo12345';

async function main() {
  let user = db.select().from(users).where(eq(users.email, EMAIL)).get();
  if (!user) {
    const orgId = newId();
    const userId = newId();
    db.insert(orgs).values({ id: orgId, name: 'Demo family', kind: 'family', createdAt: Date.now() }).run();
    db.insert(users).values({ id: userId, orgId, email: EMAIL, name: 'Demo User', passwordHash: await bcrypt.hash(PASSWORD, 10), role: 'owner', createdAt: Date.now() }).run();
    user = db.select().from(users).where(eq(users.id, userId)).get()!;
  }
  const org = db.select().from(orgs).where(eq(orgs.id, user.orgId)).get()!;
  const id = await createDraftEvent(org, user.id, {
    title: 'Priya weds Rahul', coupleNames: 'Priya & Rahul', hostLine: 'With blessings of the Mehta and Sharma families',
    eventDate: '2027-01-01', venueName: 'The Grand Palace Banquets', venueCity: 'Mumbai', templateKey: 'royal',
  });
  setDraftPlan(id, 500);
  activateEvent(org, id);
  const r = addGuests(id, 500, [
    { name: 'Mr. & Mrs. Anil Sharma', phone: '9820012345', pax: 4, group: 'Family' },
    { name: 'अनिल और सुनीता शर्मा', phone: '9820012346', pax: 2, group: 'Family' },
    { name: 'હર્ષદ અને મીના પટેલ', phone: '9820012347', pax: 3, group: 'Friends' },
    { name: 'Dr. Farah Khan', phone: '9820012348', pax: 2, group: 'Friends' },
    { name: 'Joshi Uncle', phone: '9820012349', pax: 2, group: 'Relatives' },
  ]);
  console.log('Seeded event', id, r);
  console.log(`Login: ${EMAIL} / ${PASSWORD}`);
}
main().then(() => process.exit(0));
