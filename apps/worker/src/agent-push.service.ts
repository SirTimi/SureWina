import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DrawStatus } from '@prisma/client';
import { PrismaService } from './prisma.service';

const TICK_MS = 15_000;
const RESULTS_EVERY_TICKS = 4; // results check once a minute
const PUSH_WINDOW_MS = 6 * 60 * 60_000; // older unsent notices stay inbox-only
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_BATCH = 100;

type ExpoTicket = { status: 'ok' | 'error'; message?: string; details?: { error?: string } };

// Agent app notifications:
//   1. When a draw completes, a "results are out" notice for every agent
//      who sold tickets in it (once each, by dedupe key).
//   2. Every unsent notice (top-ups, results, messages from SureWina) is
//      pushed to the agent's devices through Expo's push service, which
//      hands it to Firebase on the terminal. A notice is always in the
//      app's inbox, whether or not the push arrives.
// AGENT_PUSH_ENABLED=false stops the pushes (the inbox still fills).
@Injectable()
export class AgentPushService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AgentPushService.name);
  private timer?: NodeJS.Timeout;
  private running = false;
  private ticks = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.logger.log(`Agent notifications started (every ${TICK_MS / 1000}s)`);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      if (this.ticks++ % RESULTS_EVERY_TICKS === 0) await this.resultsNotices();
      if (this.config.get<string>('AGENT_PUSH_ENABLED', 'true') !== 'false') await this.pushPending();
    } catch (error) {
      this.logger.error(`Agent notifications failed: ${error instanceof Error ? error.message : 'unknown'}`);
    } finally {
      this.running = false;
    }
  }

  async resultsNotices(now = new Date()): Promise<number> {
    const draws = await this.prisma.draw.findMany({
      where: {
        status: DrawStatus.COMPLETED,
        executedAt: { gte: new Date(now.getTime() - 24 * 60 * 60_000) },
      },
      select: {
        drawId: true,
        drawCode: true,
        slotCode: true,
        scheduledAt: true,
        product: { select: { name: true } },
      },
    });

    let created = 0;
    for (const draw of draws) {
      const sellers = await this.prisma.ticket.findMany({
        where: { drawId: draw.drawId, agentId: { not: null } },
        distinct: ['agentId'],
        select: { agentId: true },
      });
      if (sellers.length === 0) continue;

      const name = draw.product?.name ?? 'Your draw';
      const when = lagosLabel(draw.scheduledAt);
      const result = await this.prisma.agentNotification.createMany({
        data: sellers.map((s) => ({
          agentId: s.agentId as string,
          kind: 'RESULTS',
          title: `${name} results are out`,
          body: `The ${when} draw has been held. Customers with winning tickets can come to you to be paid: scan their ticket in Pay out.`,
          data: { drawCode: draw.drawCode },
          dedupeKey: `RESULTS:${draw.drawId}:${s.agentId}`,
        })),
        skipDuplicates: true,
      });
      created += result.count;
    }
    return created;
  }

  async pushPending(now = new Date()): Promise<number> {
    const pending = await this.prisma.agentNotification.findMany({
      where: { pushedAt: null, createdAt: { gte: new Date(now.getTime() - PUSH_WINDOW_MS) } },
      orderBy: { createdAt: 'asc' },
      take: 200,
      select: { notificationId: true, agentId: true, kind: true, title: true, body: true },
    });
    if (pending.length === 0) return 0;

    const agentIds = [...new Set(pending.map((n) => n.agentId))];
    const devices = await this.prisma.agentDevice.findMany({
      where: { agentId: { in: agentIds } },
      select: { agentId: true, pushToken: true },
    });
    const byAgent = new Map<string, string[]>();
    for (const d of devices) byAgent.set(d.agentId, [...(byAgent.get(d.agentId) ?? []), d.pushToken]);

    const messages = pending.flatMap((n) =>
      (byAgent.get(n.agentId) ?? []).map((to) => ({
        to,
        title: n.title,
        body: n.body,
        sound: 'default',
        priority: 'high',
        channelId: 'default',
        data: { notificationId: n.notificationId, kind: n.kind },
      })),
    );

    for (let i = 0; i < messages.length; i += EXPO_BATCH) {
      const batch = messages.slice(i, i + EXPO_BATCH);
      const tickets = await this.send(batch); // throws on a network failure: retried next tick
      const gone = tickets
        .map((t, j) => (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' ? batch[j].to : null))
        .filter((t): t is string => !!t);
      if (gone.length) {
        await this.prisma.agentDevice.deleteMany({ where: { pushToken: { in: gone } } });
        this.logger.log(`Removed ${gone.length} push token(s) no longer registered`);
      }
    }

    // Sent (or nowhere to send): never pushed twice. They stay in the inbox.
    await this.prisma.agentNotification.updateMany({
      where: { notificationId: { in: pending.map((n) => n.notificationId) } },
      data: { pushedAt: now },
    });
    return messages.length;
  }

  private async send(messages: object[]): Promise<ExpoTicket[]> {
    const token = this.config.get<string>('EXPO_ACCESS_TOKEN');
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(messages),
    });
    if (!response.ok) throw new Error(`Expo push answered ${response.status}`);
    const body = (await response.json()) as { data?: ExpoTicket[] };
    return body.data ?? [];
  }
}

// "Sat 05 Dec, 20:00" in Lagos time.
function lagosLabel(at: Date): string {
  const d = new Date(at.getTime() + 60 * 60_000);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p = (n: number) => String(n).padStart(2, '0');
  return `${days[d.getUTCDay()]} ${p(d.getUTCDate())} ${months[d.getUTCMonth()]}, ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}
