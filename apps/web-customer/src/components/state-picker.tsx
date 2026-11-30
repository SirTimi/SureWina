'use client';

import { useRouter } from 'next/navigation';
import { MapPin } from 'lucide-react';

// Draws are separate per state: the buyer picks theirs and every page lists
// that state's draws. Remembered for a year in a cookie.
export function StatePicker({
  states,
  chosen,
}: {
  states: Array<{ stateCode: string; name: string }>;
  chosen: string | undefined;
}) {
  const router = useRouter();
  const current = states.find((s) => s.stateCode === chosen);

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <MapPin className="h-4 w-4 text-navy-700" />
      <label htmlFor="draw-state" className="text-sm font-bold text-navy-950">
        {current ? `Draws for ${current.name}` : 'Choose your state to see its draws'}
      </label>
      <select
        id="draw-state"
        value={chosen ?? ''}
        onChange={(e) => {
          const code = e.target.value;
          document.cookie = code
            ? `sw_state=${code}; path=/; max-age=31536000; samesite=lax`
            : 'sw_state=; path=/; max-age=0; samesite=lax';
          router.refresh();
        }}
        className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-navy-950 outline-none focus:border-navy-700"
      >
        <option value="">All states</option>
        {states.map((s) => (
          <option key={s.stateCode} value={s.stateCode}>
            {s.name}
          </option>
        ))}
      </select>
      <span className="text-xs text-slate-500">Each state has its own draws and winners.</span>
    </div>
  );
}
