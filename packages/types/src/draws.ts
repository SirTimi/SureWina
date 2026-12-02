import type { Timestamp, UUID, NairaAmount } from './common.js';

export type DrawType = 'DAILY_STANDARD' | 'SATURDAY_JACKPOT' | 'PRODUCT_PRIZE';

export type DrawStatus =
  | 'SCHEDULED'
  | 'ACTIVE'
  | 'SALES_CLOSED'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'POSTPONED'
  | 'CANCELLED';

export interface Draw {
  drawId: UUID;
  drawCode: string;
  drawType: DrawType;
  status: DrawStatus;
  prizeDescription: string;
  prizeValueNgn: NairaAmount;
  prizeImageUrl: string | null;
  ticketPriceNgn: NairaAmount;
  ticketQuota: number | null;
  scheduledAt: Timestamp;
  cutoffAt: Timestamp;
  executedAt: Timestamp | null;
  rescheduledFrom: UUID | null;
  configVersion: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DrawPublic {
  drawCode: string;
  drawType: DrawType;
  status: DrawStatus;
  prizeDescription: string;
  prizeValueNgn: NairaAmount;
  prizeImageUrl: string | null;
  ticketPriceNgn: NairaAmount;
  scheduledAt: Timestamp;
  cutoffAt: Timestamp;
  // Product draws (null on draws from before products).
  productCode: string | null;
  productName: string | null;
  ticketLabel: string | null;
  slotCode: string | null;
  salesOpenAt: Timestamp | null;
  // e.g. "SURE 100 · 12:00", or the old day name.
  drawName: string;
  drawShortCode: string;
  // The state this draw is for (draws are separate per state); null for a
  // national draw.
  stateCode: string | null;
  stateName: string | null;
}

export type DrawStateBreakdown = Record<string, number>;

export interface DrawResult {
  resultId: UUID;
  drawId: UUID;
  winnerTicketRef: string;
  prizeValueNgn: NairaAmount;
  totalTicketsSold: number;
  totalEligibleParticipants: number;
  rngSeedHash: string;
  rngSeedHashedAt: Timestamp;
  stateBreakdown: DrawStateBreakdown;
  zeroInterventionConfirmed: boolean;
  engineVersion: string;
  executedAt: Timestamp;
}

export interface DrawResultPublic {
  drawCode: string;
  drawType: DrawType;
  prizeDescription: string;
  prizeValueNgn: NairaAmount;
  totalTicketsSold: number;
  winnerTicketRef: string;
  rngSeedHash: string;
  stateBreakdown: DrawStateBreakdown;
  executedAt: Timestamp;
  // SINGLE: one winner (winnerTicketRef). POOL and STAGES: many winners;
  // winnerTicketRef is the first one picked.
  prizeModel: 'SINGLE' | 'POOL' | 'STAGES';
  totalWinners: number;
  prizePoolNgn: NairaAmount | null;
  // The state the draw was for; null for a national draw.
  stateCode: string | null;
}

export interface DrawWinnerPublic {
  pickIndex: number;
  tierNo: number;
  tierName: string;
  winnerRef: string;
  prizeNgn: NairaAmount;
  prizeDescription: string;
}

export interface DrawPrizeTierSummary {
  tierNo: number;
  name: string;
  winners: number;
  prizePerWinnerNgn: NairaAmount;
  prizeDescription: string;
}

// A live game as customers see it (GET /v1/products).
export interface PublicProductTier {
  name: string;
  prizeNgn: number;
  timesTicketPrice: number | null;
  // "Item worth prizeNgn, or the cash equivalent".
  itemPrize: boolean;
  item: string | null;
  // Fixed stages only; prize-pool categories grow with tickets sold.
  winners: number | null;
}

export interface PublicProduct {
  code: string;
  name: string;
  ticketLabel: string;
  kind: 'DAILY' | 'WEEKEND';
  ticketPriceNgn: number;
  prizeModel: 'POOL' | 'STAGES';
  prizeDescription: string;
  tiers: PublicProductTier[];
  // Draw times in WAT; weekdays 0=Sun … 6=Sat.
  draws: Array<{ slotCode: string | null; timeWat: string; weekdays: number[] }>;
}

