# Nyoto (formerly Nimantran)

Multi-tenant SaaS for personalised WhatsApp wedding invitations. First real use: the owner's daughter's wedding on 1 Jan 2027, about 500 guests, invitations out by 17 Dec 2026. Then a free beta, then commercial (families and wedding planners).

## Stack
- Next.js 15 App Router, run through a custom `server.js`.
- SQLite through Drizzle ORM (node:sqlite shim). Migrations are an append-only array in `src/lib/migrate.ts` and run on start. Never edit an old entry, only append.
- Images: sharp with librsvg and pango. Bundled fonts are in `assets/fonts` (for the server) and `assets/webfonts` (small woff2 copies for the browser editor). The font list is `FONTS` in `src/lib/imaging/fonts.ts`, and `FontKey` is in `src/lib/types.ts`. No Arabic or Urdu font.
- Labels: `src/lib/labels/*`, which renders SVG to PNG/JPEG and builds a PDF with pdf-lib. Watermarking is done on the server.
- The middleware gates only `/app` and `/admin`. Guest pages are `/i/[token]`.

## Key behaviour
- Settings live in the `app_settings` table, with secrets encrypted by a key derived from AUTH_SECRET. Lookup order is DB, then env, then default (`src/lib/settings.ts`). Secrets never reach the browser.
- RSVP: the guest's `rsvp_mode` overrides the event's `rsvp_enabled` (`rsvpAsked` in `src/lib/rsvp.ts`).
- Opens are counted on the server in `src/app/i/[token]/layout.tsx` through `src/lib/opens.ts`, with the browser beacon as a backup. Calls within 20 s are deduplicated, and link-preview robots are excluded.
- The card editor draws text live in the browser (`src/components/live-card.tsx`) using per-font line metrics that match pango. The server render is the source of truth.
- Guest count text (`paxText` in `src/lib/format.ts`): "N persons", or "With Family (All)" for family guests, and empty for 1 guest.
- WhatsApp read and delivered ticks come from the Meta webhook (`src/app/api/whatsapp/webhook`).

## Hosting
- Trial: Namecheap Stellar shared hosting, cPanel Node.js app, `https://nyoto.clickurtrip.in`. To run npm over SSH: `source ~/nodevenv/nyoto/22/bin/activate`. SSH is on port 21098.
- Plan: move to a 4 GB VPS (Mumbai or Bangalore region) with Docker and Caddy, behind Cloudflare's free plan (DNS, SSL, cache static only, bypass `/app`, `/admin`, `/api`). Deploy from GitHub `main` with a database backup before each deploy.

## Rules from the owner
- Never send the owner's email address to unrelated services.
- API keys are typed into Admin → Settings by the owner, never pasted into chat or committed.
- Never commit `.env*`, `data/`, or uploaded files.
- Keep wording plain, for non-technical families.
- Big send on 17 Dec 2026: freeze features around 10 Dec except fixes.

## Open items
- Meta business verification and WhatsApp templates, and a real WhatsApp, OpenAI and SMTP test on the live server.
- Fill in `legal.name` and the help email in Settings before submitting the legal pages to Meta.
- Show "Read on WhatsApp" next to "Opened" in the send console.
- Add the 19 new fonts to the label font list (`src/lib/labels/options.ts` and `label-studio.tsx`).
- The guest list and send-screen badges still say "With Family" instead of "With Family (All)".
- OTP login and forgot-password (needs SMS, WhatsApp or email).
- 500-guest load test, the VPS move, and the GitHub deploy pipeline.
