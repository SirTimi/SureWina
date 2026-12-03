import { ForbiddenException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { AuditActorType, AuditSeverity } from '@prisma/client';
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'crypto';
import { promisify } from 'util';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../database/prisma.service';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

// The supervisor PIN that unlocks a terminal from kiosk mode for a while
// (to change settings, update, or fix something). One PIN for all
// terminals, set by a Super Admin, stored only as a scrypt hash.
export const KIOSK_PIN_KEY = 'KIOSK_SUPERVISOR_PIN_HASH';
export const KIOSK_UNLOCK_MINUTES = 15;
const MAX_TRIES = 5;
const LOCKOUT_MS = 15 * 60_000;

@Injectable()
export class KioskService {
  // Wrong tries per agent. In memory: the API runs as one process; a
  // restart only resets the count.
  private readonly failures = new Map<string, { count: number; until: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  static async hash(pin: string): Promise<string> {
    const salt = randomBytes(16);
    const key = await scrypt(pin, salt, 32);
    return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
  }

  static async verify(pin: string, stored: string): Promise<boolean> {
    const [scheme, saltHex, keyHex] = stored.split('$');
    if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
    const expected = Buffer.from(keyHex, 'hex');
    const actual = await scrypt(pin, Buffer.from(saltHex, 'hex'), expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  async isPinSet(): Promise<{ set: boolean; updatedAt: string | null }> {
    const row = await this.prisma.systemSetting.findUnique({ where: { key: KIOSK_PIN_KEY } });
    return { set: !!row, updatedAt: row?.updatedAt.toISOString() ?? null };
  }

  async setPin(adminId: string, pin: string) {
    const value = await KioskService.hash(pin);
    await this.prisma.systemSetting.upsert({
      where: { key: KIOSK_PIN_KEY },
      create: { key: KIOSK_PIN_KEY, value, description: 'Supervisor PIN for unlocking agent terminals (hashed)', updatedByAdminId: adminId },
      update: { value, updatedByAdminId: adminId },
    });
    await this.audit.write({
      severity: AuditSeverity.CRITICAL,
      actor: { type: AuditActorType.ADMIN, id: adminId },
      action: 'KIOSK_SUPERVISOR_PIN_SET',
      resource: { type: 'SystemSetting', id: KIOSK_PIN_KEY },
      metadata: {},
    });
    return this.isPinSet();
  }

  async unlock(agentId: string, pin: string, terminal?: string) {
    const now = Date.now();
    const f = this.failures.get(agentId);
    if (f && f.until > now) {
      throw new ForbiddenException('Too many wrong supervisor PINs. Try again in 15 minutes.');
    }

    const row = await this.prisma.systemSetting.findUnique({ where: { key: KIOSK_PIN_KEY } });
    if (!row) {
      throw new ServiceUnavailableException('No supervisor PIN has been set yet. Ask SureWina to set one.');
    }

    const ok = await KioskService.verify(pin, row.value);
    await this.audit.write({
      severity: ok ? AuditSeverity.WARNING : AuditSeverity.CRITICAL,
      actor: { type: AuditActorType.AGENT, id: agentId },
      action: ok ? 'KIOSK_UNLOCKED' : 'KIOSK_UNLOCK_FAILED',
      resource: { type: 'Agent', id: agentId },
      metadata: { terminal: terminal ?? null },
    });

    if (!ok) {
      // Start counting again after an earlier lockout has run out.
      const expired = !!f && f.until > 0 && f.until <= now;
      const count = (expired ? 0 : f?.count ?? 0) + 1;
      this.failures.set(agentId, { count, until: count >= MAX_TRIES ? now + LOCKOUT_MS : 0 });
      throw new ForbiddenException(
        count >= MAX_TRIES
          ? 'Too many wrong supervisor PINs. Try again in 15 minutes.'
          : 'That supervisor PIN is not right.',
      );
    }

    this.failures.delete(agentId);
    return {
      unlocked: true,
      minutes: KIOSK_UNLOCK_MINUTES,
      until: new Date(now + KIOSK_UNLOCK_MINUTES * 60_000).toISOString(),
    };
  }
}
