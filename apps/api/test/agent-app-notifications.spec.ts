import { ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { AgentPushService } from '../../worker/src/agent-push.service';
import { KioskService, KIOSK_PIN_KEY } from '../src/agent-app/kiosk.service';
import { AgentInboxService } from '../src/agent-app/agent-inbox.service';

type Row = Record<string, any>;

function config(values: Record<string, string> = {}) {
  return { get: (key: string, fallback?: string) => values[key] ?? fallback } as any;
}

describe('Agent notifications (worker)', () => {
  function harness() {
    const notices: Row[] = [];
    let devices: Row[] = [
      { agentId: 'agent-1', pushToken: 'ExponentPushToken[aaa]' },
      { agentId: 'agent-1', pushToken: 'ExponentPushToken[gone]' },
    ];
    const prisma: Row = {
      draw: {
        findMany: jest.fn(async () => [{
          drawId: 'draw-1', drawCode: 'RD-CLASSIC-20261203-NOON-AN', slotCode: 'NOON',
          scheduledAt: new Date('2026-12-03T11:00:00Z'), product: { name: 'Sure Classic' },
        }]),
      },
      ticket: { findMany: jest.fn(async () => [{ agentId: 'agent-1' }, { agentId: 'agent-2' }]) },
      agentNotification: {
        createMany: jest.fn(async ({ data }: { data: Row[] }) => {
          let count = 0;
          for (const d of data) {
            if (notices.some((n) => n.dedupeKey === d.dedupeKey)) continue;
            notices.push({ notificationId: `n-${notices.length + 1}`, createdAt: new Date(), pushedAt: null, ...d });
            count++;
          }
          return { count };
        }),
        findMany: jest.fn(async () => notices.filter((n) => n.pushedAt === null)),
        updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
          for (const n of notices) if (where.notificationId.in.includes(n.notificationId)) Object.assign(n, data);
          return { count: 0 };
        }),
      },
      agentDevice: {
        findMany: jest.fn(async () => devices),
        deleteMany: jest.fn(async ({ where }: { where: Row }) => {
          devices = devices.filter((d) => !where.pushToken.in.includes(d.pushToken));
          return { count: 1 };
        }),
      },
    };
    const sent: Row[][] = [];
    (global as any).fetch = jest.fn(async (_url: string, init: Row) => {
      const batch = JSON.parse(init.body) as Row[];
      sent.push(batch);
      return {
        ok: true,
        json: async () => ({
          data: batch.map((m) => (m.to.includes('gone')
            ? { status: 'error', details: { error: 'DeviceNotRegistered' } }
            : { status: 'ok' })),
        }),
      };
    });
    const service = new AgentPushService(prisma as any, config());
    return { service, notices, sent, prisma, devices: () => devices };
  }

  it('tells every agent who sold in a completed draw, once', async () => {
    const h = harness();
    expect(await h.service.resultsNotices()).toBe(2);
    expect(await h.service.resultsNotices()).toBe(0);
    expect(h.notices.map((n) => n.agentId).sort()).toEqual(['agent-1', 'agent-2']);
    expect(h.notices[0].title).toBe('Sure Classic results are out');
    expect(h.notices[0].body).toContain('Thu 03 Dec, 12:00');
  });

  it('pushes each notice to the agent\'s devices once, and drops dead tokens', async () => {
    const h = harness();
    await h.service.resultsNotices();
    const sent = await h.service.pushPending();

    // agent-1 has two devices, agent-2 none (inbox only).
    expect(sent).toBe(2);
    expect(h.sent[0].every((m) => m.data.kind === 'RESULTS')).toBe(true);
    expect(h.devices().map((d) => d.pushToken)).toEqual(['ExponentPushToken[aaa]']);
    expect(h.notices.every((n) => n.pushedAt)).toBe(true);

    expect(await h.service.pushPending()).toBe(0);
  });

  it('keeps notices unsent when Expo cannot be reached, to try again', async () => {
    const h = harness();
    await h.service.resultsNotices();
    (global as any).fetch = jest.fn(async () => { throw new Error('getaddrinfo ENOTFOUND'); });

    await expect(h.service.pushPending()).rejects.toThrow('ENOTFOUND');
    expect(h.notices.every((n) => n.pushedAt === null)).toBe(true);
  });
});

describe('Agent inbox', () => {
  it('never fails the caller, and ignores a repeat of the same notice', async () => {
    const { Prisma } = jest.requireActual('@prisma/client');
    const create = jest.fn()
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 't' }))
      .mockRejectedValueOnce(new Error('database down'));
    const inbox = new AgentInboxService({ agentNotification: { create } } as any);
    const notice = { kind: 'TOP_UP' as const, title: 'Wallet topped up', body: '₦5,000 was added.' };

    await expect(inbox.notify('agent-1', notice, 'TOP_UP:f1')).resolves.toBeUndefined();
    await expect(inbox.notify('agent-1', notice, 'TOP_UP:f1')).resolves.toBeUndefined();
    await expect(inbox.notify('agent-1', notice, 'TOP_UP:f2')).resolves.toBeUndefined();
  });
});

describe('Kiosk supervisor PIN', () => {
  // scrypt is deliberately slow; under a full parallel run it can pass 5s.
  jest.setTimeout(30_000);

  function harness(pinHash: string | null) {
    const audit = { write: jest.fn(async () => undefined) };
    const prisma = {
      systemSetting: {
        findUnique: jest.fn(async () => (pinHash ? { key: KIOSK_PIN_KEY, value: pinHash, updatedAt: new Date() } : null)),
      },
    };
    return { kiosk: new KioskService(prisma as any, audit as any), audit };
  }

  it('stores only a hash, and checks a PIN against it', async () => {
    const hash = await KioskService.hash('482915');
    expect(hash).not.toContain('482915');
    expect(await KioskService.verify('482915', hash)).toBe(true);
    expect(await KioskService.verify('482916', hash)).toBe(false);
    expect(await KioskService.verify('482915', 'garbage')).toBe(false);
  });

  it('unlocks for 15 minutes with the right PIN, audited', async () => {
    const h = harness(await KioskService.hash('482915'));
    const result = await h.kiosk.unlock('agent-1', '482915', 'T-01');
    expect(result.unlocked).toBe(true);
    expect(result.minutes).toBe(15);
    expect(h.audit.write).toHaveBeenCalledWith(expect.objectContaining({ action: 'KIOSK_UNLOCKED' }));
  });

  it('locks the agent out after five wrong PINs, even if the sixth is right', async () => {
    const h = harness(await KioskService.hash('482915'));
    for (let i = 0; i < 5; i++) {
      await expect(h.kiosk.unlock('agent-1', '000000')).rejects.toBeInstanceOf(ForbiddenException);
    }
    await expect(h.kiosk.unlock('agent-1', '482915')).rejects.toThrow('Too many wrong supervisor PINs');
    // Another agent is not affected.
    await expect(h.kiosk.unlock('agent-2', '482915')).resolves.toMatchObject({ unlocked: true });
  });

  it('says so when no PIN has been set', async () => {
    const h = harness(null);
    await expect(h.kiosk.unlock('agent-1', '482915')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
