import Link from 'next/link';
import { Check, FileSpreadsheet, MessageCircle, BarChart3, Palette, Building2, Languages } from 'lucide-react';
import { Logo } from '@/components/brand';
import { LinkButton } from '@/components/ui';
import { HeroDemo } from '@/components/landing/hero-demo';
import { PACKAGES, PLUS_EXTRA_PER_100, inr } from '@/lib/pricing';
import { APP_NAME } from '@/lib/config';

const STEPS = [
  { icon: Palette, t: 'Pick, upload or generate your card', d: 'Start from a template, upload the card your designer made, or let AI draw one. Drag the name and guest count into place once.' },
  { icon: FileSpreadsheet, t: 'Add your guests', d: 'Upload the Excel sheet you already have, paste a list, or type names in. Duplicates and wrong phone numbers are flagged.' },
  { icon: MessageCircle, t: 'Send on WhatsApp', d: 'Tap a name and WhatsApp opens with the message and that guest’s own card link, ready to send. One by one, or in focus mode.' },
  { icon: BarChart3, t: 'See who replied', d: 'Each guest opens a personal page with the card, the programme, directions and a Yes / Maybe / No reply. You see the count live.' },
];

const FAQ = [
  ['Does this send messages by itself?', 'Not yet. You tap each name and WhatsApp opens with the message filled in, so it comes from your own number and avoids bulk-sending bans. Automatic sending through the official WhatsApp API is planned.'],
  ['Can I know if a guest read the message?', 'You can see when a guest opens their personal invitation page and when they reply. WhatsApp’s own delivered and read ticks need the official API.'],
  ['Do Hindi and Gujarati names print correctly?', 'Yes. Cards are drawn on our server with fonts for Devanagari and Gujarati, so names look the same on every phone.'],
  ['What if I already have a designed card?', 'Upload it as a JPG or PNG and place the name, guest count and any other line wherever you like.'],
  ['How many guests can I add?', `Plans cover ${PACKAGES.map((p) => p.guestCap).join(', ')} guests, and bigger weddings up to 10,000 are priced per 100 extra guests. Early-access accounts are free.`],
];

export default function Home() {
  return (
    <main>
      <section className="bg-night text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Logo light />
          <nav className="flex items-center gap-2 text-sm">
            <a href="#pricing" className="hidden px-3 py-2 text-white/80 hover:text-white sm:block">Pricing</a>
            <a href="#planners" className="hidden px-3 py-2 text-white/80 hover:text-white sm:block">For planners</a>
            <Link href="/login" className="px-3 py-2 text-white/80 hover:text-white">Log in</Link>
            <LinkButton href="/signup" variant="gold" size="sm">Start free</LinkButton>
          </nav>
        </header>
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-8 md:grid-cols-[1.1fr_.9fr] md:pt-14">
          <div>
            <h1 className="font-display text-[40px] leading-[1.08] sm:text-6xl">Every guest gets an invitation with their own name on it</h1>
            <p className="mt-5 max-w-xl text-lg text-white/75">
              Upload your guest list, and {APP_NAME} makes a personal card for each person with their name and number of guests. Send it on WhatsApp in one tap, and see who has opened it and who is coming.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/signup" variant="gold" size="lg">Make my invitations</LinkButton>
              <a href="#how" className="inline-flex h-13 items-center rounded-xl border border-white/25 px-6 font-semibold hover:bg-white/10">See how it works</a>
            </div>
            <p className="mt-4 text-sm text-white/60">Free while we are in early access. No card needed.</p>
          </div>
          <HeroDemo />
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="font-display text-3xl sm:text-4xl">From Excel sheet to 500 sent invitations in an evening</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: I, t, d }, i) => (
            <div key={t}>
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-rani-soft text-rani"><I className="size-5" /></span>
                <span className="text-sm font-semibold text-mute">Step {i + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold">{t}</h3>
              <p className="mt-1.5 text-[15px] text-mute">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-rani-soft/60">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl">Know who to call and who to thank</h2>
            <p className="mt-4 text-mute">Your dashboard shows every guest in one list, with a clear status for each.</p>
            <ul className="mt-6 space-y-3 text-[15px]">
              {['Not sent yet, sent, opened, replied', 'Yes, Maybe and No counts, with the total number of people coming', 'One-tap reminder to everyone who has not opened or replied', 'Download the full list as Excel for caterer and seating'].map((x) => (
                <li key={x} className="flex gap-2.5"><Check className="mt-0.5 size-5 shrink-0 text-mehendi" />{x}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line" aria-label="Example of the response tracker">
            {[['Sharma family', '4 guests', 'Yes, 4 coming', 'green'], ['Dr. Farah Khan', '2 guests', 'Opened', 'amber'], ['हर्षद पटेल', '3 guests', 'Sent', 'gray'], ['Joshi uncle', '2 guests', 'Not sent', 'red']].map(([n, p, s, tone]) => (
              <div key={n} className="flex items-center justify-between border-b border-line py-3 last:border-0">
                <div><p className="font-semibold">{n}</p><p className="text-sm text-mute">{p}</p></div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${tone === 'green' ? 'bg-mehendi-soft text-mehendi' : tone === 'amber' ? 'bg-marigold-soft text-[#8a5a00]' : tone === 'red' ? 'bg-[#fde7e9] text-[#a3202a]' : 'bg-[#f1e9ef] text-[#5b4a69]'}`}>{s}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="planners" className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid items-center gap-10 md:grid-cols-[1fr_1fr]">
          <div>
            <span className="grid size-11 place-items-center rounded-xl bg-night text-white"><Building2 className="size-5" /></span>
            <h2 className="mt-4 font-display text-3xl sm:text-4xl">Wedding planners, printers and designers</h2>
            <p className="mt-4 text-mute">Run invitations for all your clients from one account. Keep each client’s events separate, show your own brand name and colour on the guest page, and buy at partner rates or earn a commission on every event.</p>
            <LinkButton href="/signup?kind=partner" variant="primary" className="mt-6">Become a partner</LinkButton>
          </div>
          <ul className="grid gap-3 text-[15px]">
            {[[Languages, 'English, Hindi and Gujarati names on every card'], [Building2, 'Separate events and guest lists per client'], [Palette, 'Your brand name and colour on guest pages'], [BarChart3, 'Partner discount or commission, set per account']].map(([I, t]) => {
              const Icon = I as typeof Languages;
              return <li key={t as string} className="flex items-center gap-3 rounded-xl border border-line bg-white p-4"><Icon className="size-5 text-rani" />{t as string}</li>;
            })}
          </ul>
        </div>
      </section>

      <section id="pricing" className="bg-night text-white">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-display text-3xl sm:text-4xl">Simple pricing, one price per wedding</h2>
          <p className="mt-3 text-white/70">Everything is included in every plan. Free during early access.</p>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PACKAGES.map((p) => (
              <div key={p.id} className={`rounded-2xl p-6 ${p.id === 'family' ? 'bg-white text-ink' : 'bg-white/8 ring-1 ring-white/15'}`}>
                <h3 className="text-lg font-semibold">{p.name}</h3>
                <p className={p.id === 'family' ? 'text-mute' : 'text-white/65'}>{p.blurb}</p>
                <p className="mt-4 font-display text-4xl">{inr(p.price)}</p>
                <p className={`text-sm ${p.id === 'family' ? 'text-mute' : 'text-white/60'}`}>+ GST · up to {p.guestCap} guests</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-white/70">More than 1,000 guests? Add {inr(PLUS_EXTRA_PER_100)} for every extra 100 guests.</p>
          <LinkButton href="/signup" variant="gold" size="lg" className="mt-8">Start free</LinkButton>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-20">
        <h2 className="font-display text-3xl">Questions</h2>
        <div className="mt-6 divide-y divide-line border-y border-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-4">
              <summary className="cursor-pointer list-none font-semibold marker:hidden">{q}</summary>
              <p className="mt-2 text-[15px] text-mute">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="border-t border-line px-5 py-8 text-center text-sm text-mute">
        © {new Date().getFullYear()} {APP_NAME}. Made in Mumbai.
        <span className="mt-2 flex flex-wrap items-center justify-center gap-4">
          <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>
          <Link href="/terms" className="underline underline-offset-2">Terms of Service</Link>
          <Link href="/data-deletion" className="underline underline-offset-2">Delete my data</Link>
        </span>
      </footer>
    </main>
  );
}
