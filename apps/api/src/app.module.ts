import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { AdminAuthModule } from './admin-auth/admin-auth.module';
import { AgentAuthModule } from './agent-auth/agent-auth.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { RequestContextMiddleware } from './common/request-context/request-context.middleware';
import { RequestContextModule } from './common/request-context/request-context.module';
import { envValidationSchema } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { RedisModule } from './redis/redis.module';
import { DrawsModule } from './draws/draws.module';
import { ProductsModule } from './products/products.module';
import { AccountingModule } from './accounting/accounting.module';
import { ResultsModule } from './results/results.module'
import { PaymentsModule } from './payments/payments.module';
import { QueueModule } from './queue/queue.module';
import { TicketsModule } from './tickets/tickets.module';
import { ClaimsModule } from './claims/claims.module';
import { WithdrawalsModule } from './withdrawals/withdrawals.module';
import { CbaReconciliationModule } from './reconciliation/cba-reconciliation.module';
import {StorageModule} from './storage/storage.module';
import { AgentOpsModule } from './agent-ops/agent-ops.module';
import { AgentAppModule } from './agent-app/agent-app.module';
import { AdminOpsModule } from './admin-ops/admin-ops.module';
import { AccountModule } from './account/account.module'
import { SettingsModule } from './config/settings.module'
import { DisputesModule } from './disputes/disputes.module'
import {IdentityModule } from './agent-ops/kyc/identity.module'
import { NotificationsModule} from './notifications/notifications.module'
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LedgerModule } from './ledger/ledger.module';
import { WalletModule } from './wallet/wallet.module';
import { TreasuryModule } from './treasury/treasury.module';
import { WitmangoWithdrawalModule } from './integrations/witmango/witmango-withdrawal.module';
import { WalletOnboardingModule } from './onboarding/wallet-onboarding.module';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envValidationSchema,
      envFilePath: [
        '../../.env.local',
        '../../.env',
        '.env.local',
        '.env',
      ],
    }),
    RequestContextModule,
    DatabaseModule,
    RedisModule,
    AuditModule,
    AuthModule,
    AgentAuthModule,
    AdminAuthModule,
    HealthModule,
    DrawsModule,
    ProductsModule,
    AccountingModule,
    ResultsModule,
    PaymentsModule,
    QueueModule,
    TicketsModule,
    ClaimsModule,
    WithdrawalsModule,
    CbaReconciliationModule,
    StorageModule,
    AgentOpsModule,
    AgentAppModule,
    AdminOpsModule,
    AccountModule,
    SettingsModule, 
    DisputesModule, 
    IdentityModule,
    NotificationsModule,
    LedgerModule,
    WalletModule,
    TreasuryModule,
    WitmangoWithdrawalModule,
    WalletOnboardingModule,
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
    ]),
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_GUARD, useClass: ThrottlerGuard
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestContextMiddleware).forRoutes({
      path: '{*path}',
      method: RequestMethod.ALL,
    });
  }
}