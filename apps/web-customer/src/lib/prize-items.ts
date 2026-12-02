// Examples of items in the SureWina prize pool, shown on the home page.
//
// Not tied to any game, and no prices are shown. Choose items that fit the
// prize values actually on offer (daily prizes are 30x, 60x and 90x the
// ticket price), so the page never suggests a prize that cannot be won.
//
// To add one: put the image in public/prizes/ (square, at least 600x600,
// .webp or .jpg) and fill in its path below. Items without an image are
// skipped, and the gallery is hidden until at least one has an image.

export type PrizeItem = {
  name: string;
  // Path under public/, e.g. '/prizes/rice-bag.webp'. Empty: not shown yet.
  image: string;
};

export const PRIZE_ITEMS: PrizeItem[] = [
  { name: 'Electric bike', image: '' },
  { name: 'Refrigerator / deep freezer', image: '' },
  { name: 'Small generator', image: '' },
  { name: 'Microwave', image: '' },
  { name: 'Rechargeable standing fan', image: '' },
  { name: 'Blender', image: '' },
  { name: 'Table-top gas cooker', image: '' },
  { name: 'Set of cooking pots', image: '' },
  { name: 'Cutlery set', image: '' },
  { name: 'Bag of rice', image: '' },
  { name: 'Cooking oil', image: '' },
  { name: 'Carton of noodles', image: '' },
  { name: 'Detergents', image: '' },
];
