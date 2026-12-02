import { Banknote, Gift, Ticket, Users } from 'lucide-react';
import { Container } from '@surewina/ui';
import { ITEM_OR_CASH_NOTICE } from '@/lib/site-copy';

// How prizes work, in four plain steps.
const steps = [
  {
    icon: Ticket,
    title: 'Buy a ticket for your state’s draw',
    body: 'Each state has its own draws and its own winners. Your ticket goes into the draw for your state.',
  },
  {
    icon: Gift,
    title: 'Every category has a set prize',
    body: 'Gold, Silver and Bronze each have a set prize value, shown on every game before you buy. On daily games it is a set multiple of the ticket price.',
  },
  {
    icon: Users,
    title: 'More players, more winners',
    body: 'Part of the ticket sales forms the prize pool. The more tickets sold, the more winners in every category.',
  },
  {
    icon: Banknote,
    title: 'Collect your item, or the cash',
    body: ITEM_OR_CASH_NOTICE,
  },
];

export function PrizeDynamics() {
  return (
    <section className="bg-gradient-to-b from-navy-50/60 to-white py-16">
      <Container size="lg" className="max-w-[1400px]">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-navy-700">How prizes work</p>
        <h2 className="mt-2 max-w-3xl font-display text-4xl font-black tracking-[-0.04em] text-navy-950 sm:text-5xl">
          A raffle with real items. And the cash if you prefer.
        </h2>
        <ol className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className="relative rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="absolute right-5 top-4 font-display text-5xl font-black text-navy-50">{i + 1}</span>
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400 text-navy-950">
                <s.icon className="h-5 w-5" />
              </span>
              <h3 className="relative mt-4 font-display text-lg font-black text-navy-950">{s.title}</h3>
              <p className="relative mt-2 text-sm leading-relaxed text-slate-600">{s.body}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
