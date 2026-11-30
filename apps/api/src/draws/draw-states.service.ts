import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AdminTier, AuditActorType, AuditSeverity, DrawStatus, Prisma } from '@prisma/client';

import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../database/prisma.service';

// Draws are separate per state. A SUPER admin switches states on and off.
//
// While at least one state is on, each product's draws are created once per
// state that is on (the worker's scheduler), and a ticket can only enter the
// draw for its own state of play. With no state on, draws are national, as
// before.
//
// Switching on the first state retires national product draws that have not
// opened for sales; switching a state off retires its draws that have not
// opened. Neither has tickets yet. Draws already selling run to the end.
@Injectable()
export class DrawStatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // Public: the states a buyer can choose. Empty while draws are national.
  async activeStates() {
    const rows = await this.prisma.drawState.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
      select: { stateCode: true, name: true },
    });
    return { perState: rows.length > 0, states: rows };
  }

  async listForAdmin() {
    const [rows, counts] = await Promise.all([
      this.prisma.drawState.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.draw.groupBy({
        by: ['stateCode'],
        where: { stateCode: { not: null }, status: { in: [DrawStatus.SCHEDULED, DrawStatus.ACTIVE, DrawStatus.SALES_CLOSED] } },
        _count: { _all: true },
      }),
    ]);
    const open = new Map(counts.map((c) => [c.stateCode, c._count._all]));
    return {
      perState: rows.some((r) => r.active),
      states: rows.map((r) => ({
        stateCode: r.stateCode,
        name: r.name,
        active: r.active,
        upcomingDraws: open.get(r.stateCode) ?? 0,
        changedBy: r.changedBy,
        changedAt: r.changedAt?.toISOString() ?? null,
        changeReason: r.changeReason,
      })),
    };
  }

  async setActive(stateCode: string, active: boolean, reason: string, admin: { sub: string; tier: AdminTier }) {
    if (admin.tier !== AdminTier.SUPER) {
      throw new ForbiddenException('Only a Super Admin can switch a state on or off');
    }
    const why = (reason ?? '').trim();
    if (why.length < 10) {
      throw new BadRequestException('Give a reason of at least 10 characters (for example, the licence reference)');
    }
    const code = (stateCode ?? '').trim().toUpperCase();
    const state = await this.prisma.drawState.findUnique({ where: { stateCode: code } });
    if (!state) throw new NotFoundException('Unknown state');
    if (state.active === active) {
      throw new ConflictException(`${state.name} is already ${active ? 'on' : 'off'}`);
    }

    const now = new Date();
    const retired = await this.prisma.$transaction(async (tx) => {
      const changed = await tx.drawState.updateMany({
        where: { stateCode: code, active: !active },
        data: { active, changedBy: admin.sub, changedAt: now, changeReason: why },
      });
      if (changed.count !== 1) throw new ConflictException('This state was changed at the same moment; reload and try again');

      const stillOn = await tx.drawState.count({ where: { active: true } });
      // First state on: national draws not yet selling make way for the
      // per-state draws. A state off: its draws not yet selling stop.
      const where: Prisma.DrawWhereInput | null = active
        ? stillOn === 1
          ? { stateCode: null, productId: { not: null }, status: DrawStatus.SCHEDULED }
          : null
        : { stateCode: code, status: DrawStatus.SCHEDULED };
      return where ? retireUnopenedDraws(tx, where, active ? 'PER_STATE_DRAWS_STARTED' : 'STATE_SWITCHED_OFF', admin.sub) : [];
    });

    await this.audit.write({
      severity: AuditSeverity.CRITICAL,
      actor: { type: AuditActorType.ADMIN, id: admin.sub },
      action: active ? 'DRAW_STATE_SWITCHED_ON' : 'DRAW_STATE_SWITCHED_OFF',
      resource: { type: 'DrawState', id: code },
      metadata: { name: state.name, reason: why, retiredDraws: retired },
    });

    return { ...(await this.listForAdmin()), retiredDraws: retired.length };
  }
}

// Cancels draws that have not opened for sales (no tickets can exist), one by
// one, guarded on their status, with an audit line each. Shared reasoning
// with the worker's scheduler, which repeats this as a safety net.
export async function retireUnopenedDraws(
  tx: Prisma.TransactionClient,
  where: Prisma.DrawWhereInput,
  reason: string,
  actorId: string,
): Promise<string[]> {
  const draws = await tx.draw.findMany({ where, select: { drawId: true, drawCode: true } });
  const retired: string[] = [];
  for (const d of draws) {
    const tickets = await tx.ticket.count({ where: { drawId: d.drawId } });
    if (tickets > 0) continue;
    const r = await tx.draw.updateMany({
      where: { drawId: d.drawId, status: DrawStatus.SCHEDULED },
      data: { status: DrawStatus.CANCELLED },
    });
    if (r.count !== 1) continue;
    await tx.auditLog.create({
      data: {
        severity: AuditSeverity.WARNING,
        actorType: AuditActorType.ADMIN,
        actorId,
        action: 'DRAW_CANCELLED',
        resourceType: 'Draw',
        resourceId: d.drawId,
        metadata: { drawCode: d.drawCode, previousStatus: 'SCHEDULED', reason } as Prisma.InputJsonValue,
      },
    });
    retired.push(d.drawCode);
  }
  return retired;
}

// A ticket enters only the draw for its own state of play. National draws
// (stateCode null) accept any state, as before.
export function ticketStateRefusal(draw: { stateCode: string | null; drawCode: string }, stateOfPlayCode: string | null | undefined): string | null {
  if (!draw.stateCode) return null;
  const state = (stateOfPlayCode ?? '').trim().toUpperCase();
  if (state === draw.stateCode) return null;
  return `Draw ${draw.drawCode} is for ${draw.stateCode} only; this ticket's state of play is ${state || 'not given'}. Choose the draw for that state.`;
}
