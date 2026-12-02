// Wording the business must approve, kept in one place so a change is one
// edit. Everything else on the site that describes games and prizes is built
// from live data (GET /v1/products, /v1/stats/recent).
//
// AWAITING APPROVAL (Alex): LICENCE_LINE, ITEM_OR_CASH_NOTICE.

// SureWina holds state licences. Replace with the exact licence wording and
// references once confirmed (for example "Licensed by the Lagos State
// Lotteries and Gaming Authority, licence LSLGA/…").
export const LICENCE_LINE = 'A licensed raffle, operated under state gaming licences in Nigeria.';
export const LICENCE_SHORT = 'Licensed raffle';

// The item-or-cash promise, shown wherever prizes are described.
export const ITEM_OR_CASH_NOTICE =
  'Every prize is an item worth the stated amount. You can choose the cash equivalent instead, and where an item is not available, the cash equivalent is paid.';

export const RAFFLE_SUMMARY =
  'SureWina is a raffle. Every prize is an item worth a set amount — or take the cash equivalent. The more people play, the more winners in every category.';
