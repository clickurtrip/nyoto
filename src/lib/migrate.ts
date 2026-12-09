// Ordered SQL migrations. Never edit an applied one; append a new entry instead.
export const MIGRATIONS: string[] = [
  `
CREATE TABLE orgs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'family',
  billing_mode TEXT NOT NULL DEFAULT 'beta_free',
  discount_pct INTEGER NOT NULL DEFAULT 0,
  commission_pct INTEGER NOT NULL DEFAULT 0,
  brand_name TEXT,
  brand_color TEXT,
  phone TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner',
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX users_email_idx ON users (email);

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  title TEXT NOT NULL,
  client_name TEXT,
  couple_names TEXT NOT NULL,
  host_line TEXT,
  event_date TEXT,
  venue_name TEXT,
  venue_city TEXT,
  map_url TEXT,
  ceremonies TEXT NOT NULL DEFAULT '[]',
  message_template TEXT NOT NULL,
  package_id TEXT NOT NULL DEFAULT 'family',
  guest_cap INTEGER NOT NULL DEFAULT 500,
  rsvp_deadline TEXT,
  gen_status TEXT NOT NULL DEFAULT 'idle',
  gen_done INTEGER NOT NULL DEFAULT 0,
  gen_total INTEGER NOT NULL DEFAULT 0,
  gen_error TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX events_org_idx ON events (org_id);

CREATE TABLE designs (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'builtin',
  builtin_key TEXT,
  bg_file TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  layers TEXT NOT NULL DEFAULT '[]',
  rev INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX designs_event_idx ON designs (event_id);

CREATE TABLE guests (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  token TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  pax INTEGER NOT NULL DEFAULT 1,
  group_name TEXT,
  notes TEXT,
  send_status TEXT NOT NULL DEFAULT 'pending',
  sent_at INTEGER,
  send_count INTEGER NOT NULL DEFAULT 0,
  sent_via TEXT,
  delivered_at INTEGER,
  read_at INTEGER,
  opened_at INTEGER,
  last_opened_at INTEGER,
  open_count INTEGER NOT NULL DEFAULT 0,
  rsvp_status TEXT NOT NULL DEFAULT 'pending',
  rsvp_pax INTEGER,
  rsvp_note TEXT,
  rsvp_at INTEGER,
  image_rev INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX guests_token_idx ON guests (token);
CREATE INDEX guests_event_idx ON guests (event_id);

CREATE TABLE views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guest_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  ua TEXT
);
CREATE INDEX views_guest_idx ON views (guest_id);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  package_id TEXT NOT NULL,
  billing_mode TEXT NOT NULL,
  list_price INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  commission INTEGER NOT NULL DEFAULT 0,
  amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  paid_at INTEGER
);
CREATE INDEX orders_org_idx ON orders (org_id);
`,
  // 2: events start as drafts; existing events stay active
  `
ALTER TABLE events ADD COLUMN status TEXT NOT NULL DEFAULT 'active';
`,
  // 3: "with family" guests and a wedding time
  `
ALTER TABLE guests ADD COLUMN family INTEGER NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN event_time TEXT;
`,
  // 4: collecting ID cards, travel tickets and photos; WhatsApp replies
  `
ALTER TABLE events ADD COLUMN collect_id INTEGER NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN collect_ticket INTEGER NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN collect_photo INTEGER NOT NULL DEFAULT 0;
ALTER TABLE guests ADD COLUMN wa_state TEXT;
ALTER TABLE guests ADD COLUMN wa_at INTEGER;
ALTER TABLE guests ADD COLUMN wa_from TEXT;
ALTER TABLE guests ADD COLUMN rsvp_via TEXT;
ALTER TABLE guests ADD COLUMN docs_consent_at INTEGER;
CREATE TABLE guest_files (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  guest_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  file TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  name TEXT,
  source TEXT NOT NULL DEFAULT 'web',
  created_at INTEGER NOT NULL
);
CREATE INDEX guest_files_guest_idx ON guest_files (guest_id, kind);
CREATE INDEX guest_files_event_idx ON guest_files (event_id);
CREATE TABLE guest_travel (
  guest_id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  mode TEXT,
  from_city TEXT,
  arrival_at TEXT,
  number TEXT,
  note TEXT,
  updated_at INTEGER NOT NULL
);
CREATE INDEX guest_travel_event_idx ON guest_travel (event_id);
CREATE TABLE wa_seen (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL
);
`,
  // 5: automatic sending through the WhatsApp API: message id (for delivery receipts) and the reason a send failed
  `
ALTER TABLE guests ADD COLUMN wa_msg_id TEXT;
ALTER TABLE guests ADD COLUMN send_error TEXT;
CREATE INDEX guests_wa_msg_idx ON guests (wa_msg_id);
`,
  // 6: per-account switches (AI cards, automatic WhatsApp sending, guest documents), event limit, pause.
  // Existing accounts keep everything switched on.
  `
ALTER TABLE orgs ADD COLUMN feat_ai INTEGER NOT NULL DEFAULT 1;
ALTER TABLE orgs ADD COLUMN feat_wa INTEGER NOT NULL DEFAULT 1;
ALTER TABLE orgs ADD COLUMN feat_collect INTEGER NOT NULL DEFAULT 1;
ALTER TABLE orgs ADD COLUMN max_events INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orgs ADD COLUMN paused INTEGER NOT NULL DEFAULT 0;
`,
  // 7: one invitation video per event (a YouTube, Google Drive, Vimeo or direct link) and who watched it
  `
ALTER TABLE events ADD COLUMN video_url TEXT;
ALTER TABLE guests ADD COLUMN video_play_at INTEGER;
ALTER TABLE guests ADD COLUMN video_end_at INTEGER;
`,
  // 8: log in with a mobile number; up to 5 gallery photos per event
  `
ALTER TABLE users ADD COLUMN phone TEXT;
CREATE UNIQUE INDEX users_phone_idx ON users(phone) WHERE phone IS NOT NULL;
CREATE TABLE event_photos (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  file TEXT NOT NULL,
  size INTEGER NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX event_photos_event_idx ON event_photos(event_id);
`,
  // 9: show or hide the RSVP question (per event, with a per-guest override); email alerts; admin-editable settings
  `
ALTER TABLE events ADD COLUMN rsvp_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE guests ADD COLUMN rsvp_mode TEXT;
ALTER TABLE users ADD COLUMN notify_replies INTEGER NOT NULL DEFAULT 1;
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  secret INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
`,
  // 10: postal address and table for each guest (printable labels); labels unlocked per account
  `
ALTER TABLE guests ADD COLUMN address TEXT;
ALTER TABLE guests ADD COLUMN table_no TEXT;
ALTER TABLE orgs ADD COLUMN labels_unlocked INTEGER NOT NULL DEFAULT 0;
`,
];
