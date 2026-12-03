import { Body, Controller, Get, Post, Put, UseGuards } from '@nestjs/common';
import { AdminRole, AdminTier, AuditActorType, AuditSeverity } from '@prisma/client';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRoleGuard } from '../admin-auth/guards/admin-role.guard';
import { AdminTierGuard } from '../admin-auth/guards/admin-tier.guard';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { MinTier } from '../admin-auth/decorators/min-tier.decorator';
import { CurrentAdmin } from '../admin-auth/guards/current-admin.decorator';
import { AdminJwtPayload } from '../admin-auth/admin-auth.types';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../database/prisma.service';
import { AgentInboxService } from './agent-inbox.service';
import { KioskService } from './kiosk.service';
import { AgentMessageDto, SetKioskPinDto } from './dto';

// Admin side of the agent app: messages to agents, and the terminals'
// supervisor PIN.
@Controller('admin/agent-app')
@UseGuards(AdminJwtGuard, AdminRoleGuard, AdminTierGuard)
@AdminRoles(AdminRole.OPERATOR)
export class AdminAgentAppController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inbox: AgentInboxService,
    private readonly kiosk: KioskService,
    private readonly audit: AuditService,
  ) {}

  @Post('messages')
  async send(@CurrentAdmin() admin: AdminJwtPayload, @Body() dto: AgentMessageDto) {
    const result = await this.inbox.broadcast(
      { kind: 'MESSAGE', title: dto.title, body: dto.body, data: { sentBy: admin.sub } },
      dto.stateCode,
    );
    await this.audit.write({
      severity: AuditSeverity.INFO,
      actor: { type: AuditActorType.ADMIN, id: admin.sub },
      action: 'AGENT_MESSAGE_SENT',
      resource: { type: 'AgentNotification', id: result.broadcastId },
      metadata: { title: dto.title, stateCode: dto.stateCode ?? null, agents: result.agents },
    });
    return result;
  }

  // Recent messages, one line per message (not per agent).
  @Get('messages')
  async recent() {
    const rows = await this.prisma.$queryRaw<
      { broadcast_id: string; title: string; body: string; state_code: string | null; sent_at: Date; agents: bigint; read: bigint }[]
    >`
      SELECT data->>'broadcastId' AS broadcast_id,
             MIN(title) AS title, MIN(body) AS body,
             MIN(data->>'stateCode') AS state_code,
             MIN(created_at) AS sent_at,
             COUNT(*) AS agents,
             COUNT(read_at) AS read
      FROM agent_notifications
      WHERE kind = 'MESSAGE' AND data ? 'broadcastId'
      GROUP BY data->>'broadcastId'
      ORDER BY MIN(created_at) DESC
      LIMIT 30`;
    return {
      messages: rows.map((r) => ({
        broadcastId: r.broadcast_id,
        title: r.title,
        body: r.body,
        stateCode: r.state_code,
        sentAt: r.sent_at.toISOString(),
        agents: Number(r.agents),
        read: Number(r.read),
      })),
    };
  }

  @Get('kiosk')
  kioskStatus() {
    return this.kiosk.isPinSet();
  }

  @MinTier(AdminTier.SUPER)
  @Put('kiosk/supervisor-pin')
  setPin(@CurrentAdmin() admin: AdminJwtPayload, @Body() dto: SetKioskPinDto) {
    return this.kiosk.setPin(admin.sub, dto.pin);
  }
}
