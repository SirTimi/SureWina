import { Injectable, Logger } from '@nestjs/common';
import { AgentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export type AgentNoticeKind = 'TOP_UP' | 'RESULTS' | 'MESSAGE' | 'WITHDRAWAL';

export interface AgentNotice {
  kind: AgentNoticeKind;
  title: string;
  body: string;
  data?: Record<string, string | number | boolean | null>;
}

// The agent app's inbox. Anything that should tell an agent something
// writes a row here; the worker pushes unsent rows to the agent's devices
// (agent-push.service in apps/worker), and the app lists them.
@Injectable()
export class AgentInboxService {
  private readonly logger = new Logger(AgentInboxService.name);

  constructor(private readonly prisma: PrismaService) {}

  // Best effort: a notice must never fail the money movement that caused it.
  async notify(agentId: string, notice: AgentNotice, dedupeKey?: string): Promise<void> {
    try {
      await this.prisma.agentNotification.create({
        data: {
          agentId,
          kind: notice.kind,
          title: notice.title.slice(0, 120),
          body: notice.body.slice(0, 1000),
          data: (notice.data ?? undefined) as Prisma.InputJsonValue | undefined,
          dedupeKey: dedupeKey ?? null,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return;
      this.logger.warn(`Agent notice not saved for ${agentId}: ${error instanceof Error ? error.message : 'unknown'}`);
    }
  }

  // A message from SureWina to every active agent (optionally one state).
  async broadcast(notice: AgentNotice, stateCode?: string): Promise<{ broadcastId: string; agents: number }> {
    const agents = await this.prisma.agent.findMany({
      where: { status: AgentStatus.ACTIVE, ...(stateCode ? { registeredStateCode: stateCode } : {}) },
      select: { agentId: true },
    });
    const broadcastId = `B${Date.now().toString(36).toUpperCase()}`;
    if (agents.length === 0) return { broadcastId, agents: 0 };

    await this.prisma.agentNotification.createMany({
      data: agents.map((a) => ({
        agentId: a.agentId,
        kind: notice.kind,
        title: notice.title.slice(0, 120),
        body: notice.body.slice(0, 1000),
        data: { ...(notice.data ?? {}), broadcastId, stateCode: stateCode ?? null } as Prisma.InputJsonValue,
        dedupeKey: `${broadcastId}:${a.agentId}`,
      })),
      skipDuplicates: true,
    });
    return { broadcastId, agents: agents.length };
  }

  async list(agentId: string, page: number, pageSize: number) {
    const [rows, total, unread] = await Promise.all([
      this.prisma.agentNotification.findMany({
        where: { agentId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.agentNotification.count({ where: { agentId } }),
      this.prisma.agentNotification.count({ where: { agentId, readAt: null } }),
    ]);
    return {
      notifications: rows.map((n) => ({
        notificationId: n.notificationId,
        kind: n.kind,
        title: n.title,
        body: n.body,
        data: n.data,
        read: n.readAt !== null,
        createdAt: n.createdAt.toISOString(),
      })),
      total,
      unread,
      page,
      pageSize,
    };
  }

  async unreadCount(agentId: string) {
    return { unread: await this.prisma.agentNotification.count({ where: { agentId, readAt: null } }) };
  }

  async markRead(agentId: string, ids: string[] | 'all') {
    const result = await this.prisma.agentNotification.updateMany({
      where: { agentId, readAt: null, ...(ids === 'all' ? {} : { notificationId: { in: ids } }) },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }

  // A device's push token: moves to this agent if another agent had it.
  async registerDevice(agentId: string, input: { pushToken: string; platform: string; appVersion?: string }) {
    await this.prisma.agentDevice.upsert({
      where: { pushToken: input.pushToken },
      create: { agentId, pushToken: input.pushToken, platform: input.platform, appVersion: input.appVersion ?? null },
      update: { agentId, platform: input.platform, appVersion: input.appVersion ?? null, lastSeenAt: new Date() },
    });
    return { registered: true };
  }

  async removeDevice(agentId: string, pushToken: string) {
    await this.prisma.agentDevice.deleteMany({ where: { agentId, pushToken } });
    return { removed: true };
  }
}
