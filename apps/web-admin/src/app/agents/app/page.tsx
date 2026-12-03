'use client';

import { useEffect, useState } from 'react';
import { KeyRound, Send } from 'lucide-react';
import type { AdminAgentMessage, AdminDrawStates } from '@surewina/api-client';
import { AdminShell } from '@/components/admin-shell';
import { PageHeader } from '@/components/page-header';
import { SectionCard } from '@/components/section-card';
import { api } from '@/lib/api';

// The agent app: messages to agents (in the app's inbox and as a push
// notification on their terminal), and the supervisor PIN that unlocks a
// terminal from kiosk mode for 15 minutes.

export default function AgentAppPage() {
  return <AdminShell>{(session) => <Body isSuper={session.tier === 'SUPER_ADMIN'} />}</AdminShell>;
}

function Body({ isSuper }: { isSuper: boolean }) {
  const [messages, setMessages] = useState<AdminAgentMessage[] | null>(null);
  const [states, setStates] = useState<AdminDrawStates | null>(null);
  const [pin, setPin] = useState<{ set: boolean; updatedAt: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [sending, setSending] = useState(false);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  const load = () => {
    api.admin.agentMessages().then((r) => setMessages(r.messages)).catch((e) => setError(message(e)));
    api.admin.kioskPinStatus().then(setPin).catch((e) => setError(message(e)));
    api.admin.drawStates().then(setStates).catch(() => setStates(null));
  };

  useEffect(() => {
    load();
  }, []);

  const send = async () => {
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const out = await api.admin.sendAgentMessage({ title: title.trim(), body: body.trim(), stateCode: stateCode || undefined });
      setNotice(out.agents === 0 ? 'No active agents matched, so nothing was sent.' : `Sent to ${out.agents} agent(s). It reaches their terminals within a minute.`);
      setTitle('');
      setBody('');
      load();
    } catch (e) {
      setError(message(e));
    } finally {
      setSending(false);
    }
  };

  const savePin = async () => {
    setSavingPin(true);
    setError(null);
    setNotice(null);
    try {
      setPin(await api.admin.setKioskPin(newPin));
      setNewPin('');
      setConfirmPin('');
      setNotice('Supervisor PIN saved. Share it only with field supervisors, in person.');
    } catch (e) {
      setError(message(e));
    } finally {
      setSavingPin(false);
    }
  };

  const pinValid = /^\d{6,8}$/.test(newPin) && newPin === confirmPin;
  const activeStates = (states?.states ?? []).filter((s) => s.active);

  return (
    <>
      <PageHeader
        eyebrow="Agents"
        title="Agent app"
        description="Send a message to agents' terminals, and set the supervisor PIN that unlocks a terminal from kiosk mode."
        breadcrumbs={[{ label: 'Admin', href: '/' }, { label: 'Agents', href: '/agents' }, { label: 'Agent app' }]}
      />
      <div className="mx-auto max-w-[1000px] space-y-4 px-6 py-5">
        {error && <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}

        <SectionCard title="Send a message to agents">
          <div className="space-y-3">
            <label className="block">
              <span className={label}>Title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="e.g. Saturday Jumbo starts this week" className={`${input} w-full`} />
            </label>
            <label className="block">
              <span className={label}>Message</span>
              <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={4} placeholder="What agents need to know or do." className={`${input} h-auto w-full py-2`} />
              <span className="text-xs text-slate-400">{body.length}/1000</span>
            </label>
            <label className="block">
              <span className={label}>Who</span>
              <select value={stateCode} onChange={(e) => setStateCode(e.target.value)} className={`${input} w-full sm:w-80`}>
                <option value="">All active agents</option>
                {activeStates.map((s) => (
                  <option key={s.stateCode} value={s.stateCode}>Agents in {s.name}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={sending || title.trim().length < 3 || body.trim().length < 3}
              onClick={() => void send()}
              className={primaryButton}
            >
              <Send className="h-3.5 w-3.5" /> {sending ? 'Sending…' : 'Send'}
            </button>
          </div>
        </SectionCard>

        <SectionCard title="Recent messages">
          {!messages ? (
            <div className="h-16 animate-pulse rounded-lg bg-slate-50" />
          ) : messages.length === 0 ? (
            <p className="text-sm text-slate-500">No messages sent yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {messages.map((m) => (
                <li key={m.broadcastId} className="py-3">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-bold text-[#0B1220]">{m.title}</span>
                    <span className="text-xs text-slate-400">{new Date(m.sentAt).toLocaleString('en-NG')}</span>
                    <span className="ml-auto text-xs text-slate-500">
                      {m.stateCode ? `${m.stateCode} · ` : ''}read by {m.read} of {m.agents}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{m.body}</p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Terminal supervisor PIN">
          <div className="space-y-3 text-sm text-slate-600">
            <p>
              Terminals run in kiosk mode: agents cannot leave the SureWina app. A field supervisor enters this PIN on the
              terminal (Account, then Supervisor unlock) to unlock it for 15 minutes, for example to change Wi-Fi. Every
              unlock and every wrong PIN is in the audit log; five wrong tries block that agent for 15 minutes.
            </p>
            <p className="flex items-center gap-2 font-bold text-[#0B1220]">
              <KeyRound className="h-4 w-4" />
              {pin === null ? 'Checking…' : pin.set ? `Set${pin.updatedAt ? `, last changed ${new Date(pin.updatedAt).toLocaleString('en-NG')}` : ''}` : 'Not set yet: terminals cannot be unlocked'}
            </p>
            {isSuper ? (
              <div className="flex flex-wrap items-end gap-2">
                <label>
                  <span className={label}>New PIN (6 to 8 digits)</span>
                  <input value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))} type="password" inputMode="numeric" maxLength={8} className={input} />
                </label>
                <label>
                  <span className={label}>Type it again</span>
                  <input value={confirmPin} onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))} type="password" inputMode="numeric" maxLength={8} className={input} />
                </label>
                <button type="button" disabled={!pinValid || savingPin} onClick={() => void savePin()} className={primaryButton}>
                  {savingPin ? 'Saving…' : pin?.set ? 'Change PIN' : 'Set PIN'}
                </button>
                {confirmPin.length >= 6 && newPin !== confirmPin && <span className="text-xs text-red-600">The two PINs do not match.</span>}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Only a Super Admin can set or change the supervisor PIN.</p>
            )}
          </div>
        </SectionCard>
      </div>
    </>
  );
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : 'That did not work.';
}

const label = 'mb-1 block text-xs font-black uppercase tracking-wide text-slate-500';
const input = 'h-9 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-navy-700';
const primaryButton = 'inline-flex items-center gap-1.5 rounded-md bg-navy-700 px-3 py-1.5 text-xs font-black text-white disabled:opacity-40';
