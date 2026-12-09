// The invitation template that must exist (and be approved) in Meta. Client-safe: no secrets here.
export const TEMPLATE_BODY =
  'Dear {{1}},\n\n{{2}} joyfully invite you and your family to the wedding of {{3}} on {{4}} at {{5}}.\n\nYour personal invitation card is above. Please tap a button below to let us know if you can join us.';

export const TEMPLATE_SAMPLES = ['Mr. & Mrs. Anil Sharma', 'The Mehta and Sharma families', 'Priya & Rahul', '1 January 2027', 'The Grand Palace, Mumbai'];

export const TEMPLATE_BUTTONS = [
  { type: 'Quick reply', text: "Yes, we'll come" },
  { type: 'Quick reply', text: "Can't make it" },
  { type: 'Visit website (dynamic)', text: 'Open invitation', url: '{APP_URL}/i/{{1}}', sample: 'abc123xyz789' },
];
