import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AdminTier } from '@prisma/client';

import type { AuditService } from '../src/audit/audit.service';
import type { PrismaService } from '../src/database/prisma.service';
import { DrawStatesService, ticketStateRefusal } from '../src/draws/draw-states.service';

// Draws are separate per state: the state check every purchase uses, and
// switching states on and off.

type Row = Record<string, any>;

describe('ticketStateRefusal', () => {
  it('national draws accept any state; state draws only their own', () => {
    expect(ticketStateRefusal({ drawCode: 'RD-X', stateCode: null }, 'ANA')).toBeNull();
    expect(ticketStateRefusal({ drawCode: 'RD-X-LAG', stateCode: 'LAG' }, 'lag')).toBeNull();
    expect(ticketStateRefusal({ drawCode: 'RD-X-LAG', stateCode: 'LAG' }, 'ANA')).toContain('is for LAG only');
    expect(ticketStateRefusal({ drawCode: 'RD-X-LAG', stateCode: 'LAG' }, undefined)).toContain('not given');
  });
});

function harness(initial: Array<{ stateCode: string; name: string; active: boolean }>, draws: Row[] = [], ticketsIn: string[] = []) {
  const states = initial.map((s) => ({ ...s }));
  const audits: Row[] = [];
  const cancelled: string[] = [];
  const db: Row = {
    drawState: {
      findUnique: jest.fn(async ({ where }: Row) => states.find((s) => s.stateCode === where.stateCode) ?? null),
      findMany: jest.fn(async () => states.map((s) => ({ ...s, changedBy: null, changedAt: null, changeReason: null }))),
      updateMany: jest.fn(async ({ where, data }: Row) => {
        const s = states.find((x) => x.stateCode === where.stateCode && x.active === where.active);
        if (!s) return { count: 0 };
        Object.assign(s, data);
        return { count: 1 };
      }),
      count: jest.fn(async () => states.filter((s) => s.active).length),
    },
    draw: {
      groupBy: jest.fn(async () => []),
      findMany: jest.fn(async ({ where }: Row) =>
        draws.filter((d) => d.status === where.status && (where.stateCode === null ? d.stateCode === null && d.productId : d.stateCode === where.stateCode)),
      ),
      updateMany: jest.fn(async ({ where }: Row) => {
        const d = draws.find((x) => x.drawId === where.drawId && x.status === where.status);
        if (!d) return { count: 0 };
        d.status = 'CANCELLED';
        cancelled.push(d.drawCode);
        return { count: 1 };
      }),
    },
    ticket: { count: jest.fn(async ({ where }: Row) => (ticketsIn.includes(where.drawId) ? 1 : 0)) },
    auditLog: { create: jest.fn(async () => ({})) },
  };
  db.$transaction = jest.fn(async (fn: (tx: Row) => unknown) => fn(db));
  const audit = { write: jest.fn(async (e: Row) => { audits.push(e); }) };
  const service = new DrawStatesService(db as unknown as PrismaService, audit as unknown as AuditService);
  return { service, states, audits, cancelled };
}

const superAdmin = { sub: 'super-1', tier: AdminTier.SUPER };
const reason = 'Lagos licence LSLGA/2026/0042 renewed';

describe('DrawStatesService: switching states', () => {
  it('only a Super Admin, with a real reason, for a known state, and not twice', async () => {
    const h = harness([{ stateCode: 'LAG', name: 'Lagos', active: false }]);
    await expect(h.service.setActive('LAG', true, reason, { sub: 'x', tier: AdminTier.INTERMEDIATE })).rejects.toThrow(ForbiddenException);
    await expect(h.service.setActive('LAG', true, 'because', superAdmin)).rejects.toThrow(BadRequestException);
    await expect(h.service.setActive('XYZ', true, reason, superAdmin)).rejects.toThrow(NotFoundException);
    await h.service.setActive('lag', true, reason, superAdmin);
    await expect(h.service.setActive('LAG', true, reason, superAdmin)).rejects.toThrow(ConflictException);
  });

  it('the first state on retires national product draws not yet selling, never one with tickets', async () => {
    const draws = [
      { drawId: 'n1', drawCode: 'RD-SW100-20261202-NOON', status: 'SCHEDULED', productId: 'p', stateCode: null },
      { drawId: 'n2', drawCode: 'RD-SW100-20261203-NOON', status: 'SCHEDULED', productId: 'p', stateCode: null },
      { drawId: 'a1', drawCode: 'RD-SW100-20261201-NOON', status: 'ACTIVE', productId: 'p', stateCode: null },
    ];
    const h = harness([{ stateCode: 'LAG', name: 'Lagos', active: false }], draws, ['n2']);
    const out = await h.service.setActive('LAG', true, reason, superAdmin);
    expect(h.cancelled).toEqual(['RD-SW100-20261202-NOON']);
    expect(out.retiredDraws).toBe(1);
    expect(out.perState).toBe(true);
    expect(h.audits.at(-1)).toMatchObject({
      action: 'DRAW_STATE_SWITCHED_ON',
      severity: 'CRITICAL',
      metadata: { reason, retiredDraws: ['RD-SW100-20261202-NOON'] },
    });
  });

  it('a second state on retires nothing; a state off retires its own unopened draws', async () => {
    const draws = [
      { drawId: 'l1', drawCode: 'RD-SW100-20261202-NOON-LAG', status: 'SCHEDULED', productId: 'p', stateCode: 'LAG' },
      { drawId: 'a1', drawCode: 'RD-SW100-20261202-NOON-ANA', status: 'SCHEDULED', productId: 'p', stateCode: 'ANA' },
    ];
    const h = harness(
      [
        { stateCode: 'LAG', name: 'Lagos', active: true },
        { stateCode: 'ANA', name: 'Anambra', active: false },
      ],
      draws,
    );
    await h.service.setActive('ANA', true, reason, superAdmin);
    expect(h.cancelled).toEqual([]);

    await h.service.setActive('ANA', false, 'Anambra licence suspended pending renewal', superAdmin);
    expect(h.cancelled).toEqual(['RD-SW100-20261202-NOON-ANA']);
    expect(h.audits.at(-1)).toMatchObject({ action: 'DRAW_STATE_SWITCHED_OFF' });
  });
});
