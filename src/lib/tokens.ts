import type { EventRow, Guest } from './schema';
import { dateLong, dateMedium, paxText } from './format';

export const TOKEN_HELP: { token: string; meaning: string }[] = [
  { token: '{{name}}', meaning: 'Guest name' },
  { token: '{{paxText}}', meaning: '"4 persons", "With Family (All)" (empty for one guest)' },
  { token: '{{pax}}', meaning: 'Number of guests' },
  { token: '{{group}}', meaning: 'Group, e.g. Bride side' },
  { token: '{{couple}}', meaning: 'Couple names' },
  { token: '{{host}}', meaning: 'Host line, e.g. "With blessings of…"' },
  { token: '{{dateLong}}', meaning: 'Friday, 1 January 2027' },
  { token: '{{date}}', meaning: '1 January 2027' },
  { token: '{{time}}', meaning: 'Wedding time, e.g. 7:00 pm onwards' },
  { token: '{{venue}}', meaning: 'Venue name' },
  { token: '{{city}}', meaning: 'City' },
];

type EventLike = Pick<EventRow, 'coupleNames' | 'hostLine' | 'eventDate' | 'venueName' | 'venueCity' | 'title'> & { eventTime?: string | null };
type GuestLike = Pick<Guest, 'name' | 'pax' | 'groupName'> & { family?: boolean };

export function guestVars(event: EventLike, guest: GuestLike): Record<string, string> {
  return {
    name: guest.name,
    pax: guest.family ? 'With Family' : String(guest.pax),
    paxText: paxText(guest.pax, !!guest.family),
    group: guest.groupName ?? '',
    couple: event.coupleNames,
    host: event.hostLine ?? '',
    date: dateMedium(event.eventDate),
    dateLong: dateLong(event.eventDate),
    time: event.eventTime ?? '',
    venue: event.venueName ?? '',
    city: event.venueCity ?? '',
    title: event.title,
  };
}

export const SAMPLE_GUEST: GuestLike = { name: 'Mr. & Mrs. Anil Sharma', pax: 4, groupName: 'Family' };
