'use client';

import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import type { AdminDrawState, AdminDrawStates } from '@surewina/api-client';
import { AdminShell } from '@/components/admin-shell';
import { PageHeader } from '@/components/page-header';
import { SectionCard } from '@/components/section-card';
import { api } from '@/lib/api';

// Draws are separate per state. A Super Admin switches states on and off;
// with no state on, draws are national.

export default function DrawStatesPage() {
  return <AdminShell>{(session) => <Body isSuper={session.tier === 'SUPER_ADMIN'} />}</AdminShell>;
}

function Body({ isSuper }: { isSuper: boolean }) {
  const [data, setData] = useState<AdminDrawStates | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const load = () =>
    api.admin
      .drawStates()
      .then(setData)
      .catch((e) => setError(message(e)));

  useEffect(() => {
    void load();
  }, []);

  const toggle = async (s: AdminDrawState) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const out = await api.admin.setDrawState(s.stateCode, !s.active, reason.trim());
      setData(out);
      setEditing(null);
      setReason('');
      const retired = out.retiredDraws ?? 0;
      setNotice(
        `${s.name} is now ${s.active ? 'off' : 'on'}.` +
          (retired > 0 ? ` ${retired} draw(s) that had not opened for sales were retired.` : '') +
          (s.active ? '' : ' Its draws are created within 5 minutes.'),
      );
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  const rows = (data?.states ?? []).filter((s) => showAll || s.active || editing === s.stateCode);

  return (
    <>
      <PageHeader
        eyebrow="Draws"
        title="States"
        description="Draws are separate per state: each state that is on gets its own draw of every product at every draw time, with its own prize pool and winners. A ticket enters only its own state's draw, and an agent sells only their registered state's draws. With no state on, draws are national."
        breadcrumbs={[{ label: 'Admin', href: '/' }, { label: 'Draws', href: '/draws' }, { label: 'States' }]}
      />

      <div className="mx-auto max-w-[1000px] space-y-4 px-6 py-5">
        {error && <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}

        {data && (
          <p className={`rounded-md border p-3 text-sm ${data.perState ? 'border-navy-100 bg-navy-50 text-navy-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
            {data.perState
              ? `Per-state draws: ${data.states.filter((s) => s.active).map((s) => s.name).join(', ')}.`
              : 'No state is on, so draws are national. Switching on the first state retires national draws that have not opened for sales; draws already selling finish as normal.'}
          </p>
        )}

        <SectionCard
          title={showAll ? 'All states' : 'States that are on'}
          rightSlot={
            <button type="button" onClick={() => setShowAll((v) => !v)} className={smallButton}>
              {showAll ? 'Show only states that are on' : 'Show all states'}
            </button>
          }
        >
          {!data ? (
            <div className="h-24 animate-pulse rounded-lg bg-slate-50" />
          ) : rows.length === 0 ? (
            <p className="text-sm text-slate-500">No state is on. Use “Show all states” to switch one on.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {rows.map((s) => (
                <li key={s.stateCode} className="py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <MapPin className={`h-4 w-4 ${s.active ? 'text-emerald-600' : 'text-slate-300'}`} />
                    <span className="font-bold text-[#0B1220]">{s.name}</span>
                    <span className="font-mono text-xs text-slate-400">{s.stateCode}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${s.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {s.active ? 'On' : 'Off'}
                    </span>
                    {s.upcomingDraws > 0 && <span className="text-xs text-slate-500">{s.upcomingDraws} upcoming or open draw(s)</span>}
                    <span className="ml-auto">
                      {isSuper && editing !== s.stateCode && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(s.stateCode);
                            setReason('');
                          }}
                          className={s.active ? dangerButton : primaryButton}
                        >
                          {s.active ? 'Switch off' : 'Switch on'}
                        </button>
                      )}
                    </span>
                  </div>
                  {s.changedAt && (
                    <p className="mt-1 pl-7 text-xs text-slate-500">
                      Last changed {new Date(s.changedAt).toLocaleString('en-NG')}: {s.changeReason}
                    </p>
                  )}
                  {editing === s.stateCode && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 pl-7">
                      <input
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder={s.active ? 'Reason for switching off' : 'Reason, e.g. the licence reference'}
                        className={`${input} min-w-[260px] flex-1`}
                      />
                      <button
                        type="button"
                        disabled={busy || reason.trim().length < 10}
                        onClick={() => void toggle(s)}
                        className={s.active ? dangerButton : primaryButton}
                      >
                        {busy ? 'Saving…' : s.active ? `Switch ${s.name} off` : `Switch ${s.name} on`}
                      </button>
                      <button type="button" onClick={() => setEditing(null)} className={smallButton}>
                        Cancel
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!isSuper && <p className="mt-3 text-xs text-slate-500">Only a Super Admin can switch states on or off.</p>}
        </SectionCard>
      </div>
    </>
  );
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : 'That did not work.';
}

const input = 'h-9 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-navy-700';
const smallButton = 'inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-black text-[#0B1220] hover:border-slate-300 disabled:opacity-40';
const primaryButton = 'inline-flex items-center gap-1.5 rounded-md bg-navy-700 px-3 py-1.5 text-xs font-black text-white disabled:opacity-40';
const dangerButton = 'inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-black text-red-700 disabled:opacity-40';
