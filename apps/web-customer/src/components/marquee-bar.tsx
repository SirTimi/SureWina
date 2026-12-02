import { Banknote, Gift, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { formatNaira } from '@surewina/utils';
import { compactNaira } from '@/lib/products';

// Scrolling headlines. Only true statements: figures come from the live
// stats and products, and are left out when there is nothing to show yet.
export function MarqueeBar({
  totalWinners,
  totalPaidNgn,
  prizeRange,
}: {
  totalWinners?: number;
  totalPaidNgn?: number;
  prizeRange?: { min: number; max: number } | null;
}) {
  const items: Array<{ icon: typeof Gift; text: string }> = [
    { icon: Gift, text: 'Win the item, or take the cash' },
    ...(prizeRange ? [{ icon: Sparkles, text: `Prizes worth up to ${compactNaira(prizeRange.max)}` }] : []),
    { icon: Trophy, text: 'More players, more winners in every category' },
    ...(totalWinners && totalWinners > 0 ? [{ icon: Trophy, text: `${totalWinners.toLocaleString('en-NG')} winners so far` }] : []),
    ...(totalPaidNgn && totalPaidNgn > 0 ? [{ icon: Banknote, text: `${formatNaira(totalPaidNgn)} in prizes paid` }] : []),
    { icon: ShieldCheck, text: 'Every draw sealed before it runs, and checkable after' },
    { icon: Sparkles, text: 'Daily and weekend draws in your state' },
  ];

  return (
    <div className="relative overflow-hidden border-y border-white/5 bg-navy-900 py-4">
      <style>
        {`
          @keyframes surewina-marquee {
            from { transform: translateX(0); }
            to { transform: translateX(-50%); }
          }
        `}
      </style>

      <div
        className="flex gap-12 whitespace-nowrap"
        style={{ animation: 'surewina-marquee 40s linear infinite' }}
      >
        {/* Render twice so the loop is seamless */}
        {[...items, ...items].map((item, i) => {
          const Icon = item.icon;
          return (
            <div
              key={i}
              className="flex shrink-0 items-center gap-3 text-sm font-semibold uppercase tracking-[0.14em] text-white/80"
            >
              <Icon className="h-4 w-4 text-amber-400" />
              <span>{item.text}</span>
              <span aria-hidden className="text-amber-400/60">●</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
