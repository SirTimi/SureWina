import Link from 'next/link';
import { ArrowRight, CalendarClock, Gift } from 'lucide-react';
import type { PublicProduct } from '@surewina/types';
import { Container } from '@surewina/ui';
import { formatNaira } from '@surewina/utils';
import { TIER_TONES, drawTimesLabel } from '@/lib/products';
import { ITEM_OR_CASH_NOTICE } from '@/lib/site-copy';

// "The games": every live product with its ticket price, prize categories
// and draw times, straight from what admin has set.
export function ProductsShowcase({ products }: { products: PublicProduct[] }) {
  if (products.length === 0) return null;
  const daily = products.filter((p) => p.kind === 'DAILY');
  const weekend = products.filter((p) => p.kind === 'WEEKEND');

  return (
    <section id="games" className="bg-white py-16">
      <Container size="lg" className="max-w-[1400px]">
        <div className="max-w-3xl">
          <p className="text-xs font-black uppercase tracking-[0.16em] text-navy-700">The games</p>
          <h2 className="mt-2 font-display text-4xl font-black tracking-[-0.04em] text-navy-950 sm:text-5xl">
            Pick your game. Win the item, <span className="text-amber-500">or take the cash.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">{ITEM_OR_CASH_NOTICE}</p>
        </div>

        {daily.length > 0 && (
          <Group title="Daily games" note="Same prize categories, worked out from the ticket price.">
            {daily.map((p) => (
              <ProductCard key={p.code} product={p} />
            ))}
          </Group>
        )}
        {weekend.length > 0 && (
          <Group title="Weekend games" note="Bigger items, the same simple rule: item or cash.">
            {weekend.map((p) => (
              <ProductCard key={p.code} product={p} featured />
            ))}
          </Group>
        )}
      </Container>
    </section>
  );
}

function Group({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <div className="mt-12">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-2xl font-black text-navy-950">{title}</h3>
        <p className="text-sm text-slate-500">{note}</p>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">{children}</div>
    </div>
  );
}

function ProductCard({ product, featured = false }: { product: PublicProduct; featured?: boolean }) {
  const when = drawTimesLabel(product);
  const pool = product.prizeModel === 'POOL';
  return (
    <article
      className={`flex flex-col overflow-hidden rounded-3xl border shadow-sm ${
        featured ? 'border-amber-300 bg-gradient-to-br from-navy-900 to-navy-700 text-white' : 'border-slate-200 bg-white'
      }`}
    >
      <header className="flex items-start justify-between gap-3 px-6 pt-6">
        <div>
          <h4 className={`font-display text-2xl font-black tracking-[-0.03em] ${featured ? 'text-white' : 'text-navy-950'}`}>{product.name}</h4>
          {when && (
            <p className={`mt-1 flex items-center gap-1.5 text-xs font-semibold ${featured ? 'text-white/70' : 'text-slate-500'}`}>
              <CalendarClock className="h-3.5 w-3.5" />
              {when}
            </p>
          )}
        </div>
        <div className={`rounded-2xl px-3 py-2 text-right ${featured ? 'bg-amber-400 text-navy-950' : 'bg-navy-50 text-navy-900'}`}>
          <p className="text-[10px] font-black uppercase tracking-[0.14em]">Ticket</p>
          <p className="font-display text-xl font-black">{formatNaira(product.ticketPriceNgn)}</p>
        </div>
      </header>

      <ul className="mt-5 flex-1 space-y-2 px-6">
        {product.tiers.map((t, i) => {
          const tone = TIER_TONES[Math.min(i, TIER_TONES.length - 1)];
          return (
            <li key={t.name} className={`flex items-center gap-3 rounded-2xl px-4 py-3 ring-1 ${tone.bg} ${tone.ring}`}>
              <span className={`h-3 w-3 shrink-0 rounded-full ${tone.dot}`} />
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-black uppercase tracking-[0.12em] ${tone.text}`}>{t.name}</p>
                <p className="text-sm font-bold leading-snug text-navy-950">
                  {t.itemPrize && t.item ? t.item : `Item worth ${formatNaira(t.prizeNgn)}`}
                </p>
                <p className="text-xs font-medium text-slate-500">or {formatNaira(t.prizeNgn)} cash</p>
              </div>
              {product.kind === 'DAILY' && t.timesTicketPrice && t.timesTicketPrice >= 2 && (
                <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-black text-navy-800">
                  {t.timesTicketPrice}× ticket
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <footer className={`mt-5 flex items-center justify-between gap-3 border-t px-6 py-4 ${featured ? 'border-white/10' : 'border-slate-100'}`}>
        <p className={`flex items-center gap-1.5 text-xs ${featured ? 'text-white/70' : 'text-slate-500'}`}>
          <Gift className="h-3.5 w-3.5" />
          {pool ? 'More players, more winners in every category' : 'Set number of winners per category'}
        </p>
        <Link
          href="/buy"
          className={`inline-flex shrink-0 items-center gap-1 text-sm font-black ${featured ? 'text-amber-300 hover:text-amber-200' : 'text-navy-700 hover:text-navy-900'}`}
        >
          Play <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </article>
  );
}
