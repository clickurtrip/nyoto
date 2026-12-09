# Nyoto

Personalised wedding invitations: upload a guest list, get one card per guest with their name and number of guests, send on WhatsApp, track opens and RSVPs. Multi-tenant (families and partners) with per-account billing modes: free beta, list, partner discount, partner commission.

## Run locally
    npm install
    cp .env.example .env.local   # set AUTH_SECRET (openssl rand -hex 32), SUPERADMIN_EMAIL, APP_URL
    npm run seed                 # optional demo: demo@example.com / demo12345
    npm run dev

Sign up with the SUPERADMIN_EMAIL address to get the /admin area.

## Deploy on a VPS (about ₹500 to ₹1,000 a month is enough)
1. Ubuntu 22.04+, 1 GB RAM minimum (2 GB is comfortable while generating 500 cards).
2. Point your domain's A record at the server.
3. Install Docker, copy this folder over, create `.env.local` with `APP_URL=https://yourdomain.com`, edit `Caddyfile`.
4. `docker compose up -d --build`. HTTPS is automatic.

Without Docker: Node 22, `npm ci && npm run build`, then `npm start` under pm2 or systemd, behind Caddy or nginx.

## Data and backups
Everything lives in `DATA_DIR` (default `./data`): `nyoto.db` (SQLite) and `files/` (card images). Back up that folder daily, for example `sqlite3 data/nyoto.db ".backup backup.db"` plus a copy of `files/`.

## Notes
- TypeScript is pinned to 5.x: Next.js cannot read tsconfig path aliases with TypeScript 7.
- Prices are placeholders in `src/lib/pricing.ts`.
- `delivered_at` / `read_at` columns are ready for the official WhatsApp Cloud API, which is not integrated yet.
- Card fonts (including Devanagari and Gujarati) are in `assets/fonts`; the server needs no system fonts.

## WhatsApp replies and guest documents

* **Guest details tab** (per event): switch on collecting guest photos, ID cards and travel tickets (with arrival details).
  Guests add them on their invitation page. Files are stored under `DATA_DIR/files/guest-files`, outside any public path, and
  are served only to signed-in owners of the event. Photos are resized and stripped of location data.
  Back up `DATA_DIR`, and delete the event (or individual files) when the wedding is over.
* **WhatsApp RSVP** needs the WhatsApp Business Cloud API (see the variables at the bottom of `.env.example`).
  Put `{rsvp}` in the invitation message. Guests tap it, chat with your business number, reply with buttons, and can send
  their ID, ticket or photo in the same chat. Without these settings everything still works through invitation links.

## Logins for testers and customer managers
Open **Platform admin** (sign up with `SUPERADMIN_EMAIL` first) and use **Create a login**:
- Enter the person's name and email, tick what they may use (guest documents, AI card designs, automatic WhatsApp sending), and set an event limit. Leave the password empty to generate one. It is shown once, with a copy button.
- Each account row lets you change those switches later, pause the account, or set a new one-time password.
- **Customer managers** (owner only) are staff who can create logins and switch features for customers. They cannot see revenue, payments, billing plans or any customer's guests and files.
- Accounts that sign up by themselves start with AI cards and automatic WhatsApp sending switched off, because those cost money.
- Set `SIGNUP_OPEN=false` to make Nyoto invitation-only: the public sign-up page then asks visitors to request a login.
