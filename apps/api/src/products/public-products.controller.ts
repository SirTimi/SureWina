import { Controller, Get } from '@nestjs/common';
import { DrawType } from '@prisma/client';

import { PrismaService } from '../database/prisma.service';

// What customers see about the games: the live products (active and
// approved), their prize categories and their draw times. The website's
// product and prize explainer is built from this, so it always matches what
// admin has set.
@Controller('products')
export class PublicProductsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const now = new Date();
    const products = await this.prisma.product.findMany({
      where: { active: true, approvedAt: { not: null } },
      orderBy: [{ kind: 'asc' }, { ticketPriceNgn: 'asc' }, { code: 'asc' }],
    });
    const templates = await this.prisma.drawTemplate.findMany({
      where: {
        status: 'ACTIVE',
        productId: { in: products.map((p) => p.productId) },
        effectiveFrom: { lte: now },
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
      },
      orderBy: { scheduledMinutesWat: 'asc' },
      select: { productId: true, slotCode: true, scheduledMinutesWat: true, weekdays: true },
    });

    return {
      products: products.map((p) => {
        const tiers = (Array.isArray(p.prizeTiers) ? (p.prizeTiers as Array<Record<string, unknown>>) : [])
          .filter((t) => t.active !== false)
          .sort((a, b) => Number(a.tierNo) - Number(b.tierNo))
          .map((t) => {
            const prizeNgn = Number(t.prizePerWinnerNgn ?? 0);
            return {
              name: String(t.name ?? ''),
              prizeNgn,
              timesTicketPrice: p.ticketPriceNgn > 0 ? Math.round((prizeNgn / p.ticketPriceNgn) * 10) / 10 : null,
              itemPrize: !!t.itemPrize,
              item: t.itemPrize ? String(t.prizeDescription ?? '') || null : null,
              // Stages only: a fixed number of winners. Pool categories grow
              // with the number of tickets sold.
              winners: p.prizeModel === 'STAGES' ? Number(t.winnerCount ?? 0) || null : null,
            };
          });
        return {
          code: p.code,
          name: p.name,
          ticketLabel: p.ticketLabel,
          kind: p.kind === DrawType.SATURDAY_JACKPOT ? 'WEEKEND' : 'DAILY',
          ticketPriceNgn: p.ticketPriceNgn,
          prizeModel: p.prizeModel,
          prizeDescription: p.prizeDescription,
          tiers,
          draws: templates
            .filter((t) => t.productId === p.productId)
            .map((t) => ({
              slotCode: t.slotCode,
              timeWat: `${String(Math.floor(t.scheduledMinutesWat / 60)).padStart(2, '0')}:${String(t.scheduledMinutesWat % 60).padStart(2, '0')}`,
              weekdays: t.weekdays,
            })),
        };
      }),
    };
  }
}
