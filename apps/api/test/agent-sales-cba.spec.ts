import {
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  AgentStatus,
  CbaTransferPurpose,
  CbaTransferStatus,
  DrawStatus,
  DrawType,
  PaymentGateway,
  PaymentStatus,
  WitmangoWalletPurpose,
} from '@prisma/client';

import { Prisma } from '@prisma/client';
import { AgentSalesService, saleReferenceFor } from '../src/agent-ops/agent-sales.service';
import type { PrismaService } from '../src/database/prisma.service';
import type { AuditService } from '../src/audit/audit.service';
import type { JackpotAccumulationService } from '../src/payments/jackpot-accumulation.service';
import type { NotificationQueueService } from '../src/queue/notification-queue.service';
import type { CustomerAdminService } from '../src/admin-ops/customer-admin.service';
import type { AccountService } from '../src/account/account.service';
import type { AgentAccountingService } from '../src/agent-ops/agent-accounting.service';
import type { WalletService } from '../src/wallet/wallet.service';
import type { WitmangoWalletLinkService } from '../src/integrations/witmango/witmango-wallet-link.service';
import type { WitmangoTransferService } from '../src/integrations/witmango/witmango-transfer.service';

type Row = Record<string, any>;

const FLOAT = { clientId: 7, savingsAccountId: 70 };
const EARNINGS = { clientId: 7, savingsAccountId: 71 };
const SALES = { officeId: 1, clientId: 90, accountId: 900 };

const dto = {
  drawCode: 'D-001',
  quantity: 4,
  stateOfPlayCode: 'LA',
};

function harness(options: {
  floatNgn: number;
  // CBA answers in send order: the sale, then commission or reversal.
  outcomes?: CbaTransferStatus[];
  spendingEnabled?: boolean;
  // Per-state draws: the draw's state and the agent's registered state.
  drawStateCode?: string | null;
  agentStateCode?: string;
}) {
  const draw: Row = {
    drawId: 'draw-1',
    drawCode: 'D-001',
    drawType: DrawType.SATURDAY_JACKPOT,
    status: DrawStatus.ACTIVE,
    ticketPriceNgn: 500,
    cutoffAt: new Date(Date.now() + 60 * 60 * 1000),
    scheduledAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
    stateCode: options.drawStateCode ?? null,
  };

  const payments: Row[] = [];
  const tickets: Row[] = [];
  const transfers: Row[] = [];

  const prisma: Row = {
    agent: {
      findUnique: jest.fn(async () => ({
        agentId: 'agent-1',
        agentCode: 'AG001',
        status: AgentStatus.ACTIVE,
        commissionRate: '0.1',
        phoneNumber: '+2348000000009',
        registeredStateCode: options.agentStateCode ?? 'LAG',
      })),
    },
    draw: {
      findUnique: jest.fn(async () => ({ ...draw })),
      findUniqueOrThrow: jest.fn(async () => ({ ...draw })),
    },
    paymentTransaction: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        if (payments.some((p) => p.gatewayReference === data.gatewayReference)) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const row = { txnId: `txn-${payments.length + 1}`, createdAt: new Date(), ...data };
        payments.push(row);
        return { ...row };
      }),
      findUnique: jest.fn(async ({ where }: { where: Row }) => {
        const row = payments.find((p) => p.gatewayReference === where.gatewayReference);
        return row
          ? {
              ...row,
              tickets: tickets
                .filter((t) => t.paymentTxnId === row.txnId)
                .map((t) => ({ ticketRef: t.ticketRef, draw: { drawCode: draw.drawCode } })),
              agent: { commissionRate: '0.1', phoneNumber: '+2348000000009' },
            }
          : null;
      }),
    },
    cbaTransfer: {
      update: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
        const row = transfers.find((t) => t.transferId === where.transferId)!;
        Object.assign(row, data);
        return { ...row };
      }),
      findUnique: jest.fn(async ({ where }: { where: Row }) => {
        const row = transfers.find((t) => t.transferId === where.transferId);
        return row ? { ...row } : null;
      }),
      findFirst: jest.fn(async ({ where }: { where: Row }) => {
        const row = transfers.find(
          (t) =>
            (where.saleReference === undefined || t.saleReference === where.saleReference) &&
            (where.paymentTxnId === undefined || t.paymentTxnId === where.paymentTxnId) &&
            (where.purpose === undefined || t.purpose === where.purpose),
        );
        return row ? { ...row } : null;
      }),
    },
    ticket: {
      createMany: jest.fn(async ({ data }: { data: Row[] }) => {
        tickets.push(...data);
        return { count: data.length };
      }),
    },
    jackpotDiscountOffer: { findMany: jest.fn(async () => []) },
    $queryRaw: jest.fn(async () => [{ draw_id: draw.drawId }]),
  };
  prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) => {
    const p = payments.length;
    const t = tickets.length;
    try {
      return await fn(prisma);
    } catch (error) {
      payments.length = p;
      tickets.length = t;
      throw error;
    }
  });

  const outcomes = [...(options.outcomes ?? [])];
  const settle = (row: Row) => {
    row.status = outcomes.shift() ?? CbaTransferStatus.POSTED;
    return { ...row };
  };
  const record = (draft: Row) => {
    const row = {
      transferId: `t-${transfers.length + 1}`,
      status: CbaTransferStatus.PENDING,
      ...draft,
    };
    transfers.push(row);
    return { ...row };
  };

  const cbaTransfers = {
    isSpendingEnabled: () => options.spendingEnabled ?? true,
    salesEndpoint: () => SALES,
    endpoint: (a: { clientId: number; savingsAccountId: number }) => ({
      officeId: 1,
      clientId: a.clientId,
      accountId: a.savingsAccountId,
    }),
    availableNgn: jest.fn(async () => options.floatNgn),
    create: jest.fn(async (draft: Row) => record(draft)),
    createInTransaction: jest.fn(async (_tx: unknown, draft: Row) => record(draft)),
    execute: jest.fn(async (id: string) =>
      settle(transfers.find((t) => t.transferId === id)!),
    ),
    reverse: jest.fn(async (original: Row) =>
      settle(
        record({
          purpose: CbaTransferPurpose.REVERSAL,
          reversesTransferId: original.transferId,
          from: original.to,
          to: original.from,
          amountNgn: original.amountNgn,
        }),
      ),
    ),
  };

  const cbaLinks = {
    getState: jest.fn(async () => 'READY'),
    getActiveAccount: jest.fn(async (_w: string, purpose: WitmangoWalletPurpose) =>
      purpose === WitmangoWalletPurpose.FLOAT ? FLOAT : EARNINGS,
    ),
  };

  const accounting = { recordSaleInTransaction: jest.fn() };
  const audit = { write: jest.fn(async () => undefined) };

  const service = new AgentSalesService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    { recordDailyPurchase: jest.fn() } as unknown as JackpotAccumulationService,
    {
      enqueueTicketConfirmationSms: jest.fn(async () => undefined),
      enqueueJackpotOfferSms: jest.fn(async () => undefined),
    } as unknown as NotificationQueueService,
    { assertNotBlocked: jest.fn(async () => undefined) } as unknown as CustomerAdminService,
    { assertPurchaseAllowed: jest.fn(async () => undefined) } as unknown as AccountService,
    accounting as unknown as AgentAccountingService,
    { ensureAgentWallet: jest.fn(async () => ({ walletId: 'agent-wallet-1' })) } as unknown as WalletService,
    cbaLinks as unknown as WitmangoWalletLinkService,
    cbaTransfers as unknown as WitmangoTransferService,
  );

  return { service, draw, payments, tickets, transfers, cbaTransfers, accounting, audit };
}

describe('Agent sale paid from the CBA Float', () => {
  it('keeps the ledger path when CBA spending is switched off', async () => {
    const h = harness({ floatNgn: 100_000, spendingEnabled: false });
    await h.service.sell('agent-1', dto);
    expect(h.accounting.recordSaleInTransaction).toHaveBeenCalledTimes(1);
    expect(h.cbaTransfers.create).not.toHaveBeenCalled();
  });

  it('takes the full ticket value from Float, then pays commission into Earnings', async () => {
    const h = harness({ floatNgn: 100_000 });

    const result = await h.service.sell('agent-1', dto);

    expect(result).toMatchObject({
      amountNgn: 2000,
      commissionNgn: 200,
      walletChargeNgn: 2000,
      fundingSource: 'CBA',
      commissionStatus: CbaTransferStatus.POSTED,
    });
    expect(result.ticketRefs).toHaveLength(4);

    const [sale, commission] = h.transfers;
    expect(sale).toMatchObject({
      purpose: CbaTransferPurpose.AGENT_SALE,
      from: { officeId: 1, clientId: 7, accountId: 70 },
      to: SALES,
      amountNgn: 2000,
      saleReference: result.saleReference,
      paymentTxnId: h.payments[0].txnId,
    });
    expect(commission).toMatchObject({
      purpose: CbaTransferPurpose.AGENT_COMMISSION,
      from: SALES,
      to: { officeId: 1, clientId: 7, accountId: 71 },
      amountNgn: 200,
      paymentTxnId: h.payments[0].txnId,
    });

    expect(h.payments[0]).toMatchObject({
      gateway: PaymentGateway.AGENT_CASH,
      status: PaymentStatus.CONFIRMED,
      amountNgn: 2000,
      gatewayReference: result.saleReference,
    });
    // The CBA does the accounting; nothing is posted to SureWina's ledger.
    expect(h.accounting.recordSaleInTransaction).not.toHaveBeenCalled();
  });

  it('refuses before anything moves when Float is short of the full value', async () => {
    // Enough for the net amount, not the gross: Float pays in full.
    const h = harness({ floatNgn: 1800 });

    await expect(h.service.sell('agent-1', dto)).rejects.toThrow(
      'Insufficient wallet balance',
    );
    expect(h.transfers).toHaveLength(0);
    expect(h.payments).toHaveLength(0);
  });

  it('issues nothing when the CBA refuses the float payment', async () => {
    const h = harness({ floatNgn: 100_000, outcomes: [CbaTransferStatus.FAILED] });

    await expect(h.service.sell('agent-1', dto)).rejects.toBeInstanceOf(ConflictException);
    expect(h.payments).toHaveLength(0);
    expect(h.tickets).toHaveLength(0);
  });

  it('issues nothing, and tells the agent not to hand over tickets, when the answer is uncertain', async () => {
    const h = harness({ floatNgn: 100_000, outcomes: [CbaTransferStatus.UNCERTAIN] });

    const error = await h.service.sell('agent-1', dto).catch((e) => e);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(error.message).toContain('Do not hand over tickets');
    expect(h.payments).toHaveLength(0);
    expect(h.tickets).toHaveLength(0);
    expect(h.cbaTransfers.reverse).not.toHaveBeenCalled();
    expect(h.audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AGENT_SALE_PAYMENT_UNCERTAIN' }),
    );
  });

  it('returns the float if the draw closed while the CBA was answering', async () => {
    const h = harness({ floatNgn: 100_000 });
    h.cbaTransfers.execute.mockImplementationOnce(async (id: string) => {
      h.draw.cutoffAt = new Date(Date.now() - 1000);
      const row = h.transfers.find((t) => t.transferId === id)!;
      row.status = CbaTransferStatus.POSTED;
      return { ...row };
    });

    await expect(h.service.sell('agent-1', dto)).rejects.toThrow(
      'The float has been returned',
    );
    expect(h.cbaTransfers.reverse).toHaveBeenCalledTimes(1);
    expect(h.payments).toHaveLength(0);
    expect(h.tickets).toHaveLength(0);
  });

  it('flags the sale for support if the float cannot be returned', async () => {
    const h = harness({
      floatNgn: 100_000,
      outcomes: [CbaTransferStatus.POSTED, CbaTransferStatus.UNCERTAIN],
    });
    h.cbaTransfers.execute.mockImplementationOnce(async (id: string) => {
      h.draw.status = DrawStatus.SALES_CLOSED;
      const row = h.transfers.find((t) => t.transferId === id)!;
      row.status = CbaTransferStatus.POSTED;
      return { ...row };
    });
    h.cbaTransfers.reverse.mockImplementationOnce(async (original: Row) => ({
      ...original,
      purpose: CbaTransferPurpose.REVERSAL,
      status: CbaTransferStatus.UNCERTAIN,
    }));

    await expect(h.service.sell('agent-1', dto)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(h.audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AGENT_SALE_FLOAT_RETURN_FAILED' }),
    );
  });

  it('keeps the sale when commission does not post — commission is owed, not a reason to undo it', async () => {
    const h = harness({
      floatNgn: 100_000,
      outcomes: [CbaTransferStatus.POSTED, CbaTransferStatus.FAILED],
    });

    const result = await h.service.sell('agent-1', dto);

    expect(result.ticketRefs).toHaveLength(4);
    expect(result.commissionStatus).toBe(CbaTransferStatus.FAILED);
    expect(h.cbaTransfers.reverse).not.toHaveBeenCalled();
    expect(h.audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AGENT_COMMISSION_NOT_POSTED' }),
    );
  });

  it('does not return the float for a sale that actually committed', async () => {
    const h = harness({ floatNgn: 100_000 });
    const prisma = (h.service as any).prisma;
    const real = prisma.$transaction.getMockImplementation();
    prisma.$transaction.mockImplementation(async (fn: any) => {
      await real(fn);
      throw new Error('connection reset after commit');
    });

    const result = await h.service.sell('agent-1', dto);

    expect(result.ticketRefs).toHaveLength(4);
    expect(h.cbaTransfers.reverse).not.toHaveBeenCalled();
  });
});

describe('Agent sale: draws are separate per state', () => {
  it('sells a draw for the agent\'s own state', async () => {
    const h = harness({ floatNgn: 100_000, spendingEnabled: false, drawStateCode: 'LAG', agentStateCode: 'LAG' });
    const result = await h.service.sell('agent-1', { ...dto, stateOfPlayCode: 'LAG' });
    expect(result.ticketRefs).toHaveLength(4);
  });

  it('refuses another state\'s draw before anything moves', async () => {
    const h = harness({ floatNgn: 100_000, drawStateCode: 'ANA', agentStateCode: 'LAG' });
    await expect(h.service.sell('agent-1', { ...dto, stateOfPlayCode: 'LAG' })).rejects.toThrow(
      'Draw D-001 is for ANA; you can only sell draws for LAG',
    );
    expect(h.payments).toHaveLength(0);
    expect(h.transfers).toHaveLength(0);
  });

  it('refuses a ticket whose state of play is not the draw\'s', async () => {
    const h = harness({ floatNgn: 100_000, drawStateCode: 'LAG', agentStateCode: 'LAG' });
    await expect(h.service.sell('agent-1', { ...dto, stateOfPlayCode: 'ANA' })).rejects.toThrow('is for LAG only');
    expect(h.payments).toHaveLength(0);
  });

  it('national draws (from before per-state draws) still sell as before', async () => {
    const h = harness({ floatNgn: 100_000, spendingEnabled: false, drawStateCode: null, agentStateCode: 'LAG' });
    const result = await h.service.sell('agent-1', { ...dto, stateOfPlayCode: 'ANA' });
    expect(result.ticketRefs).toHaveLength(4);
  });
});

describe('Agent sale: a retry never sells twice', () => {
  const clientSaleId = '3f0b6a52-6c1e-4b8e-9d3a-0c1f2e3d4a5b';

  it('a retry after a lost answer returns the first sale and moves nothing', async () => {
    const h = harness({ floatNgn: 100_000, spendingEnabled: false });
    const first = await h.service.sell('agent-1', { ...dto, clientSaleId });
    const again = await h.service.sell('agent-1', { ...dto, clientSaleId });

    expect(first.saleReference).toBe(saleReferenceFor(clientSaleId));
    expect(again.saleReference).toBe(first.saleReference);
    expect(again.ticketRefs).toEqual(first.ticketRefs);
    expect(again.replayed).toBe(true);
    expect(again.walletChargeNgn).toBe(first.walletChargeNgn);
    expect(h.payments).toHaveLength(1);
    expect(h.tickets).toHaveLength(4);
    expect(h.accounting.recordSaleInTransaction).toHaveBeenCalledTimes(1);
  });

  it('two copies at once: the second rolls back and answers with the first', async () => {
    const h = harness({ floatNgn: 100_000, spendingEnabled: false });
    const prisma = (h.service as any).prisma;
    const first = await h.service.sell('agent-1', { ...dto, clientSaleId });
    // The second copy looked before the first had committed.
    prisma.paymentTransaction.findUnique.mockImplementationOnce(async () => null);

    const second = await h.service.sell('agent-1', { ...dto, clientSaleId });

    expect(second.ticketRefs).toEqual(first.ticketRefs);
    expect(second.replayed).toBe(true);
    expect(h.payments).toHaveLength(1);
    expect(h.tickets).toHaveLength(4);
    expect(h.accounting.recordSaleInTransaction).toHaveBeenCalledTimes(1);
  });

  it('a sale ID used by another agent is refused', async () => {
    const h = harness({ floatNgn: 100_000, spendingEnabled: false });
    await h.service.sell('agent-1', { ...dto, clientSaleId });
    h.payments[0].agentId = 'agent-2';

    await expect(h.service.sell('agent-1', { ...dto, clientSaleId })).rejects.toThrow(
      'This sale ID belongs to another sale',
    );
  });

  it('Float: a retry that overtakes the first payment does not pay again', async () => {
    const h = harness({ floatNgn: 100_000 });
    h.transfers.push({
      transferId: 't-0',
      purpose: CbaTransferPurpose.AGENT_SALE,
      saleReference: saleReferenceFor(clientSaleId),
      status: CbaTransferStatus.PENDING,
    });

    await expect(h.service.sell('agent-1', { ...dto, clientSaleId })).rejects.toThrow(
      'still being processed',
    );
    expect(h.cbaTransfers.create).not.toHaveBeenCalled();
  });

  it('Float: a duplicate that lost the race returns its own payment', async () => {
    const h = harness({ floatNgn: 100_000 });
    // Another copy has already committed under the same reference, with its
    // own float payment.
    h.payments.push({
      txnId: 'txn-other',
      gatewayReference: saleReferenceFor(clientSaleId),
      agentId: 'agent-1',
      amountNgn: 2000,
      ticketCount: 4,
      createdAt: new Date(),
    });
    const prisma = (h.service as any).prisma;
    prisma.paymentTransaction.findUnique.mockImplementationOnce(async () => null);

    const result = await h.service.sell('agent-1', { ...dto, clientSaleId });

    expect(h.cbaTransfers.reverse).toHaveBeenCalledTimes(1);
    expect(result.replayed).toBe(true);
    expect(h.payments).toHaveLength(1);
  });
});

