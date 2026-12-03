import { Body, Controller, Get, HttpCode, Logger, Post, Query, UseGuards } from '@nestjs/common';
import { AgentJwtGuard } from '../agent-auth/guards/agent-jwt.guard';
import { CurrentAgent } from '../agent-auth/guards/current-agent.decorator';
import { AgentJwtPayload } from '../agent-auth/agent-auth.types';
import { AgentInboxService } from './agent-inbox.service';
import { KioskService } from './kiosk.service';
import { AppErrorDto, KioskUnlockDto, ListQueryDto, MarkReadDto, RegisterDeviceDto, RemoveDeviceDto } from './dto';

// The agent app's own endpoints: push devices, the inbox, and unlocking
// the terminal with the supervisor PIN.
@Controller('agent')
@UseGuards(AgentJwtGuard)
export class AgentAppController {
  private readonly logger = new Logger('AgentApp');
  // Crash reports per agent per hour, so a crash loop cannot flood the logs.
  private readonly reports = new Map<string, { count: number; hour: number }>();

  constructor(
    private readonly inbox: AgentInboxService,
    private readonly kiosk: KioskService,
  ) {}

  @Post('devices')
  registerDevice(@CurrentAgent() agent: AgentJwtPayload, @Body() dto: RegisterDeviceDto) {
    return this.inbox.registerDevice(agent.sub, dto);
  }

  @Post('devices/remove')
  removeDevice(@CurrentAgent() agent: AgentJwtPayload, @Body() dto: RemoveDeviceDto) {
    return this.inbox.removeDevice(agent.sub, dto.pushToken);
  }

  @Get('notifications')
  list(@CurrentAgent() agent: AgentJwtPayload, @Query() q: ListQueryDto) {
    return this.inbox.list(agent.sub, q.page ?? 1, q.pageSize ?? 20);
  }

  @Get('notifications/unread')
  unread(@CurrentAgent() agent: AgentJwtPayload) {
    return this.inbox.unreadCount(agent.sub);
  }

  @Post('notifications/read')
  markRead(@CurrentAgent() agent: AgentJwtPayload, @Body() dto: MarkReadDto) {
    return this.inbox.markRead(agent.sub, dto.all ? 'all' : dto.ids ?? []);
  }

  // Crash reports from the app, into the API logs (journalctl -u surewina-api).
  @Post('app-errors')
  @HttpCode(204)
  appError(@CurrentAgent() agent: AgentJwtPayload, @Body() dto: AppErrorDto): void {
    const hour = Math.floor(Date.now() / 3_600_000);
    const seen = this.reports.get(agent.sub);
    const count = seen && seen.hour === hour ? seen.count + 1 : 1;
    this.reports.set(agent.sub, { count, hour });
    if (count > 20) return;

    this.logger.warn(
      `${dto.fatal ? 'FATAL ' : ''}app error agent=${agent.sub} version=${dto.appVersion ?? '?'} ` +
        `update=${dto.updateId ?? 'embedded'}: ${dto.message}` +
        (dto.stack ? `\n${dto.stack}` : ''),
    );
  }

  @Post('kiosk/unlock')
  unlock(@CurrentAgent() agent: AgentJwtPayload, @Body() dto: KioskUnlockDto) {
    return this.kiosk.unlock(agent.sub, dto.pin, dto.terminal);
  }
}
