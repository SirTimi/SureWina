// Items shown in the "what you can win" gallery.
//
// Rule from the business: never show an item worth more than the prize it
// stands for. Each entry says which category it illustrates and roughly what
// it is worth; an item above the highest prize in its group is not shown.
//
// The values below are PLACEHOLDER ESTIMATES. Confirm each with the business
// (current market price) before adding its image: once an image is set, the
// value is shown publicly as "worth about".
//
// To add one: put the image in public/prizes/ (square, at least 600×600,
// .webp or .jpg) and add a line below. Entries without an image are skipped,
// and the gallery is hidden until at least one image is in place.

export type PrizeItem = {
  name: string;
  // Approximate market value in naira, shown as "worth about".
  valueNgn: number;
  group: 'DAILY' | 'WEEKEND';
  // Path under public/, e.g. '/prizes/rice-bag.webp'. Empty: not shown yet.
  image: string;
};

export const PRIZE_ITEMS: PrizeItem[] = [
  { name: 'Electric bike', valueNgn: 1_300_000, group: 'WEEKEND', image: '' },
  { name: 'Small generator', valueNgn: 100_000, group: 'WEEKEND', image: '' },
  { name: 'Microwave', valueNgn: 90_000, group: 'WEEKEND', image: '' },
  { name: 'Rechargeable standing fan', valueNgn: 50_000, group: 'WEEKEND', image: '' },
  { name: 'Blender', valueNgn: 40_000, group: 'DAILY', image: '' },
  { name: 'Table-top gas cooker', valueNgn: 35_000, group: 'DAILY', image: '' },
  { name: 'Set of cooking pots', valueNgn: 30_000, group: 'DAILY', image: '' },
  { name: 'Cooking oil', valueNgn: 15_000, group: 'DAILY', image: '' },
  { name: 'Carton of noodles', valueNgn: 12_000, group: 'DAILY', image: '' },
  { name: 'Detergents', valueNgn: 6_000, group: 'DAILY', image: '' },
];
