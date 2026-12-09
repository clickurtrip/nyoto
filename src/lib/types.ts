export type Ceremony = {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm or free text
  venue: string;
  mapUrl?: string;
};

export type FontKey =
  | 'playfair'
  | 'cormorant'
  | 'greatvibes'
  | 'dancing'
  | 'poppins'
  | 'notoserif'
  | 'notosans'
  | 'cinzel'
  | 'cinzeldeco'
  | 'italiana'
  | 'marcellus'
  | 'playfairsc'
  | 'cormorantsc'
  | 'forum'
  | 'yeseva'
  | 'allura'
  | 'alexbrush'
  | 'pinyon'
  | 'parisienne'
  | 'italianno'
  | 'tangerine'
  | 'rouge'
  | 'petitformal'
  | 'playball'
  | 'monsieur'
  | 'imperial';

export type Layer = {
  id: string;
  label: string;
  /** Text with {{tokens}}: name, pax, paxText, group, couple, host, date, dateLong, venue, city, title */
  text: string;
  x: number; // px, in design coordinates
  y: number;
  w: number;
  h: number;
  align: 'left' | 'center' | 'right';
  valign: 'top' | 'middle' | 'bottom';
  font: FontKey;
  size: number; // px
  weight: 400 | 500 | 600 | 700;
  italic?: boolean;
  color: string; // #rrggbb
  opacity?: number; // 0-100
  letterSpacing?: number; // px
  lineGap?: number; // px between lines
};

export type EventMessageVars = {
  name: string;
  link: string;
  couple: string;
  date: string;
  venue: string;
  pax: string;
  host: string;
  /** WhatsApp reply link (falls back to the invitation link when WhatsApp is not set up) */
  rsvp: string;
};
