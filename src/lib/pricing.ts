/**
 * Pricing is placeholder data. Edit freely: it is the only place prices live.
 * All amounts are in INR, before GST.
 */
export type PackageDef = {
  id: string;
  name: string;
  guestCap: number;
  price: number;
  blurb: string;
};

export const PACKAGES: PackageDef[] = [
  { id: 'starter', name: 'Starter', guestCap: 100, price: 999, blurb: 'Engagement, small functions' },
  { id: 'family', name: 'Family', guestCap: 500, price: 2499, blurb: 'A full wedding guest list' },
  { id: 'grand', name: 'Grand', guestCap: 1000, price: 3999, blurb: 'Large multi-day weddings' },
];

export function getPackage(id: string): PackageDef {
  if (id === 'plus') return PLUS_PACKAGE;
  return PACKAGES.find((p) => p.id === id) ?? PACKAGES[1];
}

/** Weddings above 1,000 guests: Grand price plus a fixed amount for every extra 100 guests. */
export const PLUS_EXTRA_PER_100 = 300;
export const MAX_SELF_SERVE_GUESTS = 10000;
export const PLUS_PACKAGE: PackageDef = {
  id: 'plus',
  name: 'Grand+',
  guestCap: 1000,
  price: 3999,
  blurb: 'Above 1,000 guests, priced per 100 extra',
};

/** The package that fits a guest count, with the guest limit and list price for it. */
export function planForGuests(guests: number): { packageId: string; cap: number; price: number; name: string } {
  const n = Math.max(1, Math.min(MAX_SELF_SERVE_GUESTS, Math.round(guests || 0)));
  const fit = PACKAGES.find((p) => n <= p.guestCap);
  if (fit) return { packageId: fit.id, cap: fit.guestCap, price: fit.price, name: fit.name };
  const cap = Math.ceil(n / 100) * 100;
  const extra = ((cap - 1000) / 100) * PLUS_EXTRA_PER_100;
  return { packageId: 'plus', cap, price: PLUS_PACKAGE.price + extra, name: PLUS_PACKAGE.name };
}

export type BillingMode = 'beta_free' | 'list' | 'discount' | 'commission';

export const BILLING_LABEL: Record<BillingMode, string> = {
  beta_free: 'Free (early access)',
  list: 'List price',
  discount: 'Partner discount',
  commission: 'Partner commission',
};

export type Quote = {
  listPrice: number;
  discount: number;
  commission: number;
  amount: number; // what the account pays the platform
  free: boolean;
};

export function quote(
  packageId: string,
  org: { billingMode: BillingMode; discountPct: number; commissionPct: number },
  guests?: number,
): Quote {
  const listPrice = packageId === 'plus' && guests ? planForGuests(guests).price : getPackage(packageId).price;
  switch (org.billingMode) {
    case 'beta_free':
      return { listPrice, discount: 0, commission: 0, amount: 0, free: true };
    case 'discount': {
      const discount = Math.round((listPrice * clampPct(org.discountPct)) / 100);
      return { listPrice, discount, commission: 0, amount: listPrice - discount, free: false };
    }
    case 'commission': {
      // The partner's client pays list price; the platform pays the partner their share.
      const commission = Math.round((listPrice * clampPct(org.commissionPct)) / 100);
      return { listPrice, discount: 0, commission, amount: listPrice, free: false };
    }
    default:
      return { listPrice, discount: 0, commission: 0, amount: listPrice, free: false };
  }
}

const clampPct = (n: number) => Math.min(90, Math.max(0, Math.round(n || 0)));

export const inr = (n: number) => '₹' + n.toLocaleString('en-IN');
