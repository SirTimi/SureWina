import type { PublicProduct } from '@surewina/types';

// "₦1.3m", "₦45k", "₦9,000": short naira amounts for headlines.
export function compactNaira(n: number): string {
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `₦${Number.isInteger(m) ? m : m.toFixed(1).replace(/\.0$/, '')}m`;
  }
  if (n >= 100_000) return `₦${Math.round(n / 1000)}k`;
  return `₦${n.toLocaleString('en-NG')}`;
}

// The smallest and largest prize across the live games.
export function prizeRange(products: PublicProduct[]): { min: number; max: number } | null {
  const prizes = products.flatMap((p) => p.tiers.map((t) => t.prizeNgn)).filter((n) => n > 0);
  if (prizes.length === 0) return null;
  return { min: Math.min(...prizes), max: Math.max(...prizes) };
}

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// "Daily at 12:00 and 18:00", "Saturdays at 20:00", "Saturday and Sunday at 20:00".
export function drawTimesLabel(product: PublicProduct): string {
  if (product.draws.length === 0) return '';
  const times = Array.from(new Set(product.draws.map((d) => d.timeWat))).sort();
  const days = Array.from(new Set(product.draws.flatMap((d) => d.weekdays))).sort((a, b) => a - b);
  const timeText = times.length > 1 ? `${times.slice(0, -1).join(', ')} and ${times.at(-1)}` : times[0];
  if (days.length === 7) return `Daily at ${timeText}`;
  const dayText =
    days.length === 1 ? `${DAY[days[0]]}s` : `${days.slice(0, -1).map((d) => DAY[d]).join(', ')} and ${DAY[days.at(-1)!]}`;
  return `${dayText} at ${timeText}`;
}

// Gold, silver, bronze colours by position (first category is the top prize).
export const TIER_TONES = [
  { ring: 'ring-amber-300', bg: 'bg-gradient-to-br from-amber-50 to-amber-100', dot: 'bg-amber-500', text: 'text-amber-800' },
  { ring: 'ring-slate-300', bg: 'bg-gradient-to-br from-slate-50 to-slate-100', dot: 'bg-slate-400', text: 'text-slate-700' },
  { ring: 'ring-orange-300', bg: 'bg-gradient-to-br from-orange-50 to-orange-100', dot: 'bg-orange-600', text: 'text-orange-800' },
  { ring: 'ring-navy-100', bg: 'bg-navy-50', dot: 'bg-navy-500', text: 'text-navy-800' },
];
