import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminAgentAppController } from './admin-agent-app.controller';
import { AgentAppController } from './agent-app.controller';
import { AgentInboxService } from './agent-inbox.service';
import { KioskService } from './kiosk.service';

// Global so money flows (top-ups, withdrawals) can tell the agent without
// new module imports.
@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [AgentAppController, AdminAgentAppController],
  providers: [AgentInboxService, KioskService],
  exports: [AgentInboxService],
})
export class AgentAppModule {}
