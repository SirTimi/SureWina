import type { PublicProduct } from '@surewina/types';
import { Container } from '@surewina/ui';
import { formatNaira } from '@surewina/utils';
import { PRIZE_ITEMS } from '@/lib/prize-items';
import { ITEM_OR_CASH_NOTICE } from '@/lib/site-copy';

// "What you can win": pictures of items, each no more valuable than the
// highest prize in its group (daily or weekend). Hidden until images exist.
export function ItemsGallery({ products }: { products: PublicProduct[] }) {
  const top = (kind: 'DAILY' | 'WEEKEND') =>
    Math.max(0, ...products.filter((p) => p.kind === kind).flatMap((p) => p.tiers.map((t) => t.prizeNgn)));
  const limit = { DAILY: top('DAILY'), WEEKEND: top('WEEKEND') };

  const items = PRIZE_ITEMS.filter((i) => i.image && limit[i.group] > 0 && i.valueNgn <= limit[i.group]).sort(
    (a, b) => b.valueNgn - a.valueNgn,
  );
  if (items.length === 0) return null;

  return (
    <section className="bg-white py-16">
      <Container size="lg" className="max-w-[1400px]">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-navy-700">What you can win</p>
        <h2 className="mt-2 max-w-3xl font-display text-4xl font-black tracking-[-0.04em] text-navy-950 sm:text-5xl">
          Real items for real homes.
        </h2>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-600">{ITEM_OR_CASH_NOTICE}</p>
        <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((i) => (
            <li key={i.name} className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-50">
              <img src={i.image} alt={i.name} loading="lazy" className="aspect-square w-full object-cover" />
              <div className="p-4">
                <p className="font-bold text-navy-950">{i.name}</p>
                <p className="text-xs text-slate-500">Worth about {formatNaira(i.valueNgn)}</p>
                <p className="mt-1 text-[10px] font-black uppercase tracking-[0.12em] text-amber-600">
                  {i.group === 'WEEKEND' ? 'Weekend games' : 'Daily games'}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
