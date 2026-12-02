import type { PrismaService } from '../src/database/prisma.service';
import { PublicProductsController } from '../src/products/public-products.controller';

// The website's games and prize explainer come from this list, so it must
// show only live products, active prize categories, and the right times.

describe('GET /v1/products (public)', () => {
  const products = [
    {
      productId: 'p1', code: 'CLASSIC', name: 'Sure Classic', ticketLabel: 'SURE CLASSIC', kind: 'DAILY_STANDARD',
      ticketPriceNgn: 100, prizeModel: 'POOL', prizeDescription: 'Items or cash',
      prizeTiers: [
        { tierNo: 2, name: 'Silver', active: true, prizePerWinnerNgn: 6000, itemPrize: true, prizeDescription: 'Item worth ₦6,000' },
        { tierNo: 1, name: 'Gold', active: true, prizePerWinnerNgn: 9000, itemPrize: true, prizeDescription: 'Item worth ₦9,000' },
        { tierNo: 4, name: 'Spare', active: false, prizePerWinnerNgn: 100 },
      ],
    },
    {
      productId: 'p2', code: 'JUMBO', name: 'Sure Jumbo', ticketLabel: 'SURE JUMBO', kind: 'SATURDAY_JACKPOT',
      ticketPriceNgn: 500, prizeModel: 'POOL', prizeDescription: 'Electric bike or cash',
      prizeTiers: [{ tierNo: 1, name: 'Gold', active: true, prizePerWinnerNgn: 1_300_000, itemPrize: true, prizeDescription: 'Electric bike' }],
    },
  ];
  const templates = [
    { productId: 'p1', slotCode: 'NOON', scheduledMinutesWat: 720, weekdays: [0, 1, 2, 3, 4, 5, 6] },
    { productId: 'p1', slotCode: 'EVENING', scheduledMinutesWat: 1080, weekdays: [0, 1, 2, 3, 4, 5, 6] },
    { productId: 'p2', slotCode: 'SATURDAY', scheduledMinutesWat: 1200, weekdays: [6] },
  ];
  const where: Record<string, unknown> = {};
  const prisma = {
    product: { findMany: jest.fn(async (args: { where: unknown }) => { where.product = args.where; return products; }) },
    drawTemplate: { findMany: jest.fn(async () => templates) },
  };

  it('lists live products with active categories in order, multiples, items and draw times', async () => {
    const out = await new PublicProductsController(prisma as unknown as PrismaService).list();
    expect(where.product).toEqual({ active: true, approvedAt: { not: null } });

    const classic = out.products[0];
    expect(classic).toMatchObject({ code: 'CLASSIC', kind: 'DAILY', ticketPriceNgn: 100 });
    expect(classic.tiers.map((t) => t.name)).toEqual(['Gold', 'Silver']);
    expect(classic.tiers[0]).toMatchObject({ prizeNgn: 9000, timesTicketPrice: 90, itemPrize: true, item: 'Item worth ₦9,000', winners: null });
    expect(classic.draws.map((d) => d.timeWat)).toEqual(['12:00', '18:00']);

    const jumbo = out.products[1];
    expect(jumbo).toMatchObject({ kind: 'WEEKEND', prizeModel: 'POOL' });
    expect(jumbo.tiers[0]).toMatchObject({ item: 'Electric bike', prizeNgn: 1_300_000, timesTicketPrice: 2600 });
    expect(jumbo.draws).toEqual([{ slotCode: 'SATURDAY', timeWat: '20:00', weekdays: [6] }]);
  });
});
