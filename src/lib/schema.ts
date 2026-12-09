import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

// NOTE: keep this file in sync with the SQL in src/lib/migrate.ts.

export const orgs = sqliteTable('orgs', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind', { enum: ['family', 'partner'] }).notNull().default('family'),
  // beta_free: no charge (early users). list: pay list price.
  // discount: partner buys at list minus discountPct. commission: partner resells, earns commissionPct.
  billingMode: text('billing_mode', { enum: ['beta_free', 'list', 'discount', 'commission'] })
    .notNull()
    .default('beta_free'),
  discountPct: integer('discount_pct').notNull().default(0),
  commissionPct: integer('commission_pct').notNull().default(0),
  brandName: text('brand_name'),
  brandColor: text('brand_color'),
  phone: text('phone'),
  // What this account may use. Switched by a platform admin or customer manager.
  featAi: integer('feat_ai', { mode: 'boolean' }).notNull().default(true),
  featWa: integer('feat_wa', { mode: 'boolean' }).notNull().default(true),
  featCollect: integer('feat_collect', { mode: 'boolean' }).notNull().default(true),
  labelsUnlocked: integer('labels_unlocked', { mode: 'boolean' }).notNull().default(false), // printable labels without the preview watermark
  /** 0 = no limit */
  maxEvents: integer('max_events').notNull().default(0),
  paused: integer('paused', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
});

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id').notNull(),
    email: text('email').notNull(),
    phone: text('phone'), // digits with country code; lets the person log in with their mobile number
    notifyReplies: integer('notify_replies', { mode: 'boolean' }).notNull().default(true), // email me when guests reply
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role', { enum: ['owner', 'staff', 'manager', 'superadmin'] }).notNull().default('owner'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('users_email_idx').on(t.email)],
);

export const events = sqliteTable(
  'events',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id').notNull(),
    createdBy: text('created_by').notNull(),
    title: text('title').notNull(),
    clientName: text('client_name'),
    coupleNames: text('couple_names').notNull(),
    hostLine: text('host_line'),
    eventDate: text('event_date'), // YYYY-MM-DD
    eventTime: text('event_time'), // free text, e.g. "7:00 pm onwards"
    venueName: text('venue_name'),
    venueCity: text('venue_city'),
    mapUrl: text('map_url'),
    ceremonies: text('ceremonies').notNull().default('[]'), // JSON Ceremony[]
    messageTemplate: text('message_template').notNull(),
    packageId: text('package_id').notNull().default('family'),
    guestCap: integer('guest_cap').notNull().default(500),
    // draft: being set up, sending locked. active: live, invitations can be sent.
    status: text('status', { enum: ['draft', 'active'] }).notNull().default('active'),
    rsvpDeadline: text('rsvp_deadline'),
    videoUrl: text('video_url'), // one invitation video for every guest
    rsvpEnabled: integer('rsvp_enabled', { mode: 'boolean' }).notNull().default(true), // show "Will you join us?" on guest pages
    // what to collect from guests (ID card, travel ticket, photo)
    collectId: integer('collect_id', { mode: 'boolean' }).notNull().default(false),
    collectTicket: integer('collect_ticket', { mode: 'boolean' }).notNull().default(false),
    collectPhoto: integer('collect_photo', { mode: 'boolean' }).notNull().default(false),
    genStatus: text('gen_status', { enum: ['idle', 'running', 'done', 'error'] }).notNull().default('idle'),
    genDone: integer('gen_done').notNull().default(0),
    genTotal: integer('gen_total').notNull().default(0),
    genError: text('gen_error'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('events_org_idx').on(t.orgId)],
);

export const designs = sqliteTable(
  'designs',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id').notNull(),
    source: text('source').notNull().default('builtin'), // builtin | upload
    builtinKey: text('builtin_key'),
    bgFile: text('bg_file').notNull(), // path relative to DATA_DIR
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    layers: text('layers').notNull().default('[]'), // JSON Layer[]
    rev: integer('rev').notNull().default(1),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [uniqueIndex('designs_event_idx').on(t.eventId)],
);

export const guests = sqliteTable(
  'guests',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id').notNull(),
    token: text('token').notNull(),
    name: text('name').notNull(),
    phone: text('phone'),
    pax: integer('pax').notNull().default(1),
    // "With Family": no head count is printed on the card
    family: integer('family', { mode: 'boolean' }).notNull().default(false),
    groupName: text('group_name'),
    address: text('address'), // postal address, for printed labels
    tableNo: text('table_no'), // table or seating group, for seat and table cards
    notes: text('notes'),
    // send tracking
    sendStatus: text('send_status', { enum: ['pending', 'sent', 'failed'] }).notNull().default('pending'),
    sentAt: integer('sent_at'),
    sendCount: integer('send_count').notNull().default(0),
    waMsgId: text('wa_msg_id'), // id of the WhatsApp message we sent, to match delivery receipts
    sendError: text('send_error'),
    sentVia: text('sent_via'), // link | api
    deliveredAt: integer('delivered_at'), // filled by WhatsApp API integration (later)
    readAt: integer('read_at'), // filled by WhatsApp API integration (later)
    // opens
    rsvpMode: text('rsvp_mode', { enum: ['on', 'off'] }), // null = follow the event setting
    videoPlayAt: integer('video_play_at'),
    videoEndAt: integer('video_end_at'),
    openedAt: integer('opened_at'),
    lastOpenedAt: integer('last_opened_at'),
    openCount: integer('open_count').notNull().default(0),
    // rsvp
    rsvpStatus: text('rsvp_status', { enum: ['pending', 'yes', 'no', 'maybe'] }).notNull().default('pending'),
    rsvpPax: integer('rsvp_pax'),
    rsvpNote: text('rsvp_note'),
    rsvpAt: integer('rsvp_at'),
    rsvpVia: text('rsvp_via'), // web | whatsapp
    // WhatsApp chat: what we are waiting for from this guest (count | id | ticket | photo) and when they last wrote
    waState: text('wa_state'),
    waAt: integer('wa_at'),
    waFrom: text('wa_from'), // the number they chat from, when different from the saved one
    docsConsentAt: integer('docs_consent_at'),
    // image
    imageRev: integer('image_rev').notNull().default(0),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('guests_token_idx').on(t.token), index('guests_event_idx').on(t.eventId)],
);

export const views = sqliteTable(
  'views',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    guestId: text('guest_id').notNull(),
    at: integer('at').notNull(),
    ua: text('ua'),
  },
  (t) => [index('views_guest_idx').on(t.guestId)],
);

export const orders = sqliteTable(
  'orders',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id').notNull(),
    eventId: text('event_id').notNull(),
    packageId: text('package_id').notNull(),
    billingMode: text('billing_mode').notNull(),
    listPrice: integer('list_price').notNull(), // INR
    discount: integer('discount').notNull().default(0), // INR off list (partner discount)
    commission: integer('commission').notNull().default(0), // INR owed to partner (commission mode)
    amount: integer('amount').notNull(), // INR payable to the platform
    status: text('status', { enum: ['free', 'pending', 'paid'] }).notNull().default('pending'),
    createdAt: integer('created_at').notNull(),
    paidAt: integer('paid_at'),
  },
  (t) => [index('orders_org_idx').on(t.orgId)],
);

export type Org = typeof orgs.$inferSelect;
export type User = typeof users.$inferSelect;
export const guestFiles = sqliteTable(
  'guest_files',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id').notNull(),
    guestId: text('guest_id').notNull(),
    kind: text('kind', { enum: ['id', 'ticket', 'photo'] }).notNull(),
    file: text('file').notNull(),
    mime: text('mime').notNull(),
    size: integer('size').notNull(),
    name: text('name'),
    source: text('source', { enum: ['web', 'whatsapp'] }).notNull().default('web'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('guest_files_guest_idx').on(t.guestId, t.kind), index('guest_files_event_idx').on(t.eventId)],
);

export const guestTravel = sqliteTable(
  'guest_travel',
  {
    guestId: text('guest_id').primaryKey(),
    eventId: text('event_id').notNull(),
    mode: text('mode'),
    fromCity: text('from_city'),
    arrivalAt: text('arrival_at'),
    number: text('number'),
    note: text('note'),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [index('guest_travel_event_idx').on(t.eventId)],
);

export const waSeen = sqliteTable('wa_seen', { id: text('id').primaryKey(), at: integer('at').notNull() });

export type GuestFile = typeof guestFiles.$inferSelect;
export type GuestTravel = typeof guestTravel.$inferSelect;
export type EventRow = typeof events.$inferSelect;
export type DesignRow = typeof designs.$inferSelect;
export type Guest = typeof guests.$inferSelect;
export type Order = typeof orders.$inferSelect;

export const eventPhotos = sqliteTable(
  'event_photos',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id').notNull(),
    file: text('file').notNull(),
    size: integer('size').notNull(),
    position: integer('position').notNull().default(0),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('event_photos_event_idx').on(t.eventId)],
);
export type EventPhoto = typeof eventPhotos.$inferSelect;

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  secret: integer('secret', { mode: 'boolean' }).notNull().default(false),
  updatedAt: integer('updated_at').notNull(),
});
