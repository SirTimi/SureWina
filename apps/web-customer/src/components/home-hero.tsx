import Link from 'next/link';
import { ArrowRight, Gift, Lock, MapPin, PlayCircle, ShieldCheck } from 'lucide-react';
import { Button, Container } from '@surewina/ui';
import { compactNaira } from '@/lib/products';
import { LICENCE_SHORT } from '@/lib/site-copy';

interface HomeHeroProps {
  // The smallest and largest prize across the live games.
  prizeRange?: { min: number; max: number } | null;
}

export function HomeHero({ prizeRange }: HomeHeroProps) {
  return (
    <section className="relative overflow-hidden bg-[radial-gradient(circle_at_78%_28%,rgba(22,89,150,0.10)_0%,rgba(22,89,150,0.05)_28%,transparent_56%),linear-gradient(135deg,#ffffff_0%,#F5F8FF_60%,#E8F0FB_100%)]">
      <style>
        {`
          @keyframes surewina-float {
            0%, 100% {
              transform: translateY(-50%);
            }
            50% {
              transform: translateY(calc(-50% - 10px));
            }
          }
        `}
      </style>

      <Container
        size="lg"
        className="relative min-h-[650px] max-w-[1400px] pb-20 pt-28 lg:pb-24 lg:pt-32"
      >
        <div className="pointer-events-none absolute right-[-40px] top-[68%] z-0 hidden w-[940px] lg:block 2xl:right-[-20px] 2xl:w-[980px]">
          <div className="absolute right-[120px] top-1/2 h-[780px] w-[780px] -translate-y-1/2 rounded-full bg-navy-100/60 blur-3xl" />
          <div className="absolute bottom-[18px] right-[170px] h-20 w-[660px] rounded-full bg-amber-100/40 blur-2xl" />

          <img
            src="/images/hero-keke.webp"
            alt=""
            className="relative z-10 w-full object-contain object-right drop-shadow-[0_40px_84px_rgba(15,23,42,0.28)]"
            style={{ animation: 'surewina-float 4.8s ease-in-out infinite' }}
          />
        </div>

        <div className="relative z-20 max-w-[680px]">
          <div className="mb-6 inline-flex items-center gap-2 rounded-sm border border-white/30 bg-navy-700/90 px-4 py-2 text-sm font-semibold text-white shadow-sm backdrop-blur">
            <ShieldCheck className="h-4 w-4 text-white" />
            {LICENCE_SHORT} · Item or cash, your choice
          </div>

          <h1 className="font-display text-5xl font-black leading-[0.98] tracking-[-0.05em] text-navy-950 sm:text-6xl lg:text-7xl">
            {prizeRange && prizeRange.max > prizeRange.min ? (
              <>
                Win items worth{' '}
                <span className="text-navy-700">
                  {compactNaira(prizeRange.min)} to {compactNaira(prizeRange.max)}
                </span>
                <br />
                <span className="text-amber-500">or take the cash.</span>
              </>
            ) : (
              <>
                Win real items.
                <br />
                <span className="text-amber-500">Or take the cash.</span>
              </>
            )}
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-700">
            SureWina is a raffle: every prize is an item worth a set amount, from
            groceries to an electric bike, and you can always choose the cash
            instead. Daily and weekend draws, and every draw can be checked.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/buy">
  <Button
    variant="accent"
    size="lg"
    className="rounded-sm font-bold shadow-[0_16px_34px_rgba(216,122,24,0.28)]"
  >
    Buy ticket
    <ArrowRight className="h-4 w-4" />
  </Button>
</Link>

            <Link href="#games">
              <Button
                variant="secondary"
                size="lg"
                className="rounded-sm border-navy-100 bg-white/90 font-bold text-navy-700 shadow-sm backdrop-blur hover:bg-white"
              >
                <PlayCircle className="h-5 w-5" />
                See the games
              </Button>
            </Link>
          </div>

          <div className="mt-8 grid max-w-2xl grid-cols-1 gap-4 border-t border-navy-100 pt-6 sm:grid-cols-3">
            <div className="flex items-center gap-3">
              <Gift className="h-7 w-7 text-navy-700" />
              <div>
                <p className="text-sm font-bold text-navy-950">Item or cash</p>
                <p className="text-xs text-slate-500">You choose how to collect</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Lock className="h-7 w-7 text-navy-700" />
              <div>
                <p className="text-sm font-bold text-navy-950">Every draw checkable</p>
                <p className="text-xs text-slate-500">Seed sealed before the draw</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <MapPin className="h-7 w-7 text-navy-700" />
              <div>
                <p className="text-sm font-bold text-navy-950">Your state, your draw</p>
                <p className="text-xs text-slate-500">Winners in every state</p>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}