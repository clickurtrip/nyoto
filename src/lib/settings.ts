import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from './db';
import { appSettings } from './schema';

/**
 * Settings the owner can change from the Admin > Settings page. A value saved there wins; otherwise the
 * matching environment variable is used (so an older server setup keeps working); otherwise the default.
 * Secrets (keys, passwords) are encrypted in the database and are never sent back to the browser.
 */
export type Kind = 'text' | 'secret' | 'bool' | 'number' | 'email';
export type Def = { key: string; env?: string; kind: Kind; group: string; label: string; hint?: string; def?: string; placeholder?: string };

export const DEFS: Def[] = [
  // WhatsApp
  { key: 'whatsapp.token', env: 'WHATSAPP_TOKEN', kind: 'secret', group: 'whatsapp', label: 'Access token', hint: 'A permanent token from Meta (System user). Short test tokens stop working after a day.' },
  { key: 'whatsapp.phone_id', env: 'WHATSAPP_PHONE_ID', kind: 'text', group: 'whatsapp', label: 'Phone number ID', hint: 'In Meta: WhatsApp, API setup. A long number, not the phone number itself.' },
  { key: 'whatsapp.waba_id', env: 'WHATSAPP_WABA_ID', kind: 'text', group: 'whatsapp', label: 'WhatsApp business account ID', hint: 'Lets the app check whether your invitation template is approved.' },
  { key: 'whatsapp.number', env: 'WHATSAPP_NUMBER', kind: 'text', group: 'whatsapp', label: 'Business phone number', hint: 'With country code, for example 919820012345. Guests reply to this number.', placeholder: '919820012345' },
  { key: 'whatsapp.verify_token', env: 'WHATSAPP_VERIFY_TOKEN', kind: 'secret', group: 'whatsapp', label: 'Webhook verify token', hint: 'Any word you invent. Type the same word in Meta when you add the webhook address.' },
  { key: 'whatsapp.app_secret', env: 'WHATSAPP_APP_SECRET', kind: 'secret', group: 'whatsapp', label: 'App secret', hint: 'In Meta: App settings, Basic. Used to check that messages really come from WhatsApp.' },
  { key: 'whatsapp.template_name', env: 'WHATSAPP_TEMPLATE_NAME', kind: 'text', group: 'whatsapp', label: 'Template name', def: 'wedding_invitation', hint: 'The name of your approved invitation template.' },
  { key: 'whatsapp.template_lang', env: 'WHATSAPP_TEMPLATE_LANG', kind: 'text', group: 'whatsapp', label: 'Template language', def: 'en', hint: 'For example en, en_US or hi.' },
  // AI pictures
  { key: 'ai.openai_key', env: 'OPENAI_API_KEY', kind: 'secret', group: 'ai', label: 'OpenAI key', hint: 'Starts with sk-. Needed for AI card pictures.' },
  { key: 'ai.image_model', env: 'OPENAI_IMAGE_MODEL', kind: 'text', group: 'ai', label: 'Picture model', def: 'gpt-image-1', hint: 'Leave as it is unless OpenAI tells you to change it.' },
  { key: 'ai.per_hour', kind: 'number', group: 'ai', label: 'Pictures per person per hour', def: '40', hint: 'Stops a runaway bill. One tap makes several pictures.' },
  // Access
  { key: 'access.signup_open', env: 'SIGNUP_OPEN', kind: 'bool', group: 'access', label: 'Anyone can create an account', def: 'true', hint: 'Switch off to make Nyoto invitation-only. You still create logins from Admin.' },
  { key: 'access.new_ai', kind: 'bool', group: 'access', label: 'New sign-ups get AI picture designs', def: 'false', hint: 'Uses your OpenAI credit, so it is off by default. You can switch it on per account later.' },
  { key: 'access.new_wa', kind: 'bool', group: 'access', label: 'New sign-ups get automatic WhatsApp sending', def: 'false', hint: 'Each message can cost you money, so it is off by default.' },
  { key: 'access.new_max_events', kind: 'number', group: 'access', label: 'Events a new sign-up can create', def: '0', hint: '0 means no limit.' },
  // Labels
  { key: 'labels.free_pages', kind: 'number', group: 'labels', label: 'Free label sheets per print', def: '1', hint: 'Sheets after these carry a Nyoto Preview mark until you switch on Labels unlocked for that account in Admin.' },
  // Support
  { key: 'legal.name', kind: 'text', group: 'support', label: 'Your name or business name', hint: 'Shown as the operator in the Privacy Policy and Terms, which Meta asks for.', placeholder: 'ClickUrTrip' },
  { key: 'support.whatsapp', kind: 'text', group: 'support', label: 'Help WhatsApp number', hint: 'Customers see a "Need help?" button. It is also the contact for privacy requests.', placeholder: '919820012345' },
  { key: 'support.email', kind: 'email', group: 'support', label: 'Help email', hint: 'Shown on the Privacy Policy, Terms and data deletion pages. Fill this in before you send these pages to Meta.' },
  // Email
  { key: 'mail.host', env: 'SMTP_HOST', kind: 'text', group: 'email', label: 'Mail server', hint: 'In cPanel, Email Accounts, Connect Devices shows this. Often mail.yourdomain.com.', placeholder: 'mail.clickurtrip.in' },
  { key: 'mail.port', env: 'SMTP_PORT', kind: 'number', group: 'email', label: 'Port', def: '465', hint: '465 for secure (SSL), 587 otherwise.' },
  { key: 'mail.secure', env: 'SMTP_SECURE', kind: 'bool', group: 'email', label: 'Secure connection (SSL)', def: 'true', hint: 'On for port 465, off for 587.' },
  { key: 'mail.user', env: 'SMTP_USER', kind: 'text', group: 'email', label: 'Mail login', hint: 'The full email address you created for Nyoto.' },
  { key: 'mail.password', env: 'SMTP_PASSWORD', kind: 'secret', group: 'email', label: 'Mail password' },
  { key: 'mail.from', env: 'SMTP_FROM', kind: 'text', group: 'email', label: 'Sent from', hint: 'For example Nyoto <hello@clickurtrip.in>. Leave empty to use the mail login.' },
  // Notifications
  { key: 'notify.admin_email', kind: 'email', group: 'notify', label: 'Send my alerts to', hint: 'Leave empty to use your login email.' },
  { key: 'notify.on_signup', kind: 'bool', group: 'notify', label: 'Email me when someone signs up', def: 'true' },
  { key: 'notify.on_reply', kind: 'bool', group: 'notify', label: 'Email customers when a guest replies', def: 'true', hint: 'At most one email per event every 30 minutes, with a count. Each customer can switch it off in their own Settings.' },
];
const BY_KEY = new Map(DEFS.map((d) => [d.key, d]));

let keyCache: Buffer | null = null;
function encKey(): Buffer {
  if (!keyCache) {
    const secret = process.env.AUTH_SECRET;
    if (!secret) throw new Error('AUTH_SECRET is not set');
    keyCache = crypto.scryptSync(secret, 'nyoto-settings-v1', 32);
  }
  return keyCache;
}
function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', encKey(), iv);
  const ct = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return `v1:${iv.toString('base64')}:${c.getAuthTag().toString('base64')}:${ct.toString('base64')}`;
}
function decrypt(blob: string): string | null {
  try {
    const [v, iv, tag, ct] = blob.split(':');
    if (v !== 'v1') return null;
    const d = crypto.createDecipheriv('aes-256-gcm', encKey(), Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(ct, 'base64')), d.final()]).toString('utf8');
  } catch {
    return null; // AUTH_SECRET changed: the saved secret can no longer be read
  }
}

type Row = { value: string; secret: boolean };
let cache: { at: number; rows: Map<string, Row> } | null = null;
function rows(): Map<string, Row> {
  const now = Date.now();
  if (!cache || now - cache.at > 5000) {
    const m = new Map<string, Row>();
    try { for (const r of db.select().from(appSettings).all()) m.set(r.key, { value: r.value, secret: r.secret }); } catch { /* table not created yet */ }
    cache = { at: now, rows: m };
  }
  return cache.rows;
}
const bust = () => { cache = null; };

/** The current value: saved in the panel, else the environment variable, else the default, else an empty string. */
export function getSetting(key: string): string {
  const d = BY_KEY.get(key);
  const r = rows().get(key);
  if (r) {
    const v = r.secret ? decrypt(r.value) : r.value;
    if (v !== null && v !== '') return v;
  }
  const env = d?.env ? process.env[d.env] : undefined;
  if (env !== undefined && env !== '') return env;
  return d?.def ?? '';
}
export const getBool = (key: string) => /^(1|true|yes|on)$/i.test(getSetting(key).trim());
export const getNumber = (key: string) => { const n = Number(getSetting(key)); return Number.isFinite(n) ? n : 0; };

export type SettingView = { key: string; kind: Kind; label: string; hint?: string; placeholder?: string; group: string; source: 'panel' | 'server' | 'default' | 'none'; isSet: boolean; value: string; mask: string };

/** What the browser may see: plain values for ordinary settings, only a masked ending for secrets. */
export function viewSettings(): SettingView[] {
  const m = rows();
  return DEFS.map((d) => {
    const r = m.get(d.key);
    const panelVal = r ? (r.secret ? decrypt(r.value) : r.value) : null;
    const hasPanel = panelVal !== null && panelVal !== '';
    const envVal = d.env ? process.env[d.env] : undefined;
    const hasEnv = envVal !== undefined && envVal !== '';
    const source = hasPanel ? 'panel' : hasEnv ? 'server' : d.def !== undefined ? 'default' : 'none';
    const actual = getSetting(d.key);
    const secret = d.kind === 'secret';
    return {
      key: d.key, kind: d.kind, label: d.label, hint: d.hint, placeholder: d.placeholder, group: d.group, source,
      isSet: actual !== '' && source !== 'default' && source !== 'none' || (!secret && actual !== ''),
      value: secret ? '' : actual,
      mask: secret && actual ? `••••${actual.length > 8 ? actual.slice(-4) : ''}` : '',
    } satisfies SettingView;
  });
}

/** Saves values. An empty string clears the panel value (the server setting or default applies again). */
export function saveSettings(entries: Record<string, string>, by?: string): void {
  void by;
  const now = Date.now();
  for (const [key, raw] of Object.entries(entries)) {
    const d = BY_KEY.get(key);
    if (!d) continue;
    const value = d.kind === 'bool' ? (/^(1|true|on|yes)$/i.test(raw) ? 'true' : 'false') : raw.trim().slice(0, 500);
    if (value === '' && d.kind !== 'bool') {
      db.delete(appSettings).where(eq(appSettings.key, key)).run();
      continue;
    }
    const secret = d.kind === 'secret';
    const stored = secret ? encrypt(value) : value;
    db.insert(appSettings).values({ key, value: stored, secret, updatedAt: now }).onConflictDoUpdate({ target: appSettings.key, set: { value: stored, secret, updatedAt: now } }).run();
  }
  bust();
}

export function clearSetting(key: string): void {
  db.delete(appSettings).where(eq(appSettings.key, key)).run();
  bust();
}
