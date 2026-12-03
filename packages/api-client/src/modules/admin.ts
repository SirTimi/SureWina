import type { ApiClient } from '../client.js';
import type { WalletFundingHistoryResponse, WalletFundingView, WalletHistoryResponse, WalletView } from './wallet.js';

export type AdminFunction =
  | 'OPERATOR'
  | 'COMPLIANCE_OFFICER'
  | 'FINANCE_OFFICER'
  | 'SUPPORT_AGENT';

export type AdminTier = 'BASIC' | 'INTERMEDIATE' | 'SUPER' | 'AUDITOR';

export interface AdminMe {
  adminUserId: string;
  email: string;
  fullName: string;
  role: AdminFunction;
  tier: AdminTier;
  collectionPointId: string | null;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  mustChangePassword: boolean;
}

export interface AdminAuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  admin: AdminMe;
}
export interface AdminMfaChallenge {
  mfaRequired: true;
  challengeId: string;
  expiresInSeconds: number;
}

export type AdminLoginResult = AdminAuthResponse | AdminMfaChallenge;

export interface AdminDashboard {
  asOf: string;
  today: {
    direct: { salesNgn: number; tickets: number; transactions: number };
    agent: { salesNgn: number; tickets: number; transactions: number };
    totalSalesNgn: number;
  };
  draws: Record<string, number>;
  claims: Record<string, number>;
  remittance: { outstandingNgn: number; openCount: number };
  commission: { pendingNgn: number; pendingCount: number };
  actionRequired: { kycPendingReview: number; activeDraws: number };
}

export interface AdminAgentRow {
  agentId: string;
  agentCode: string;
  // Zero-padded to six digits, matching what is printed on the ticket.
  // Null only for agents created before terminals were assigned.
  terminalNumber: string | null;
  fullName: string;
  phoneNumber: string;
  registeredStateCode: string;
  status: string;
  tier: string;
  commissionRate: number;
  createdAt: string;
}

export interface AdminCustomerDetail {
  phoneNumber: string;
  registered: boolean;
  displayName: string | null;
  kycStatus: string | null;
  blocked: boolean;
  blockReason: string | null;
  lifetime: {
    spendNgn: number;
    ticketsBought: number;
    transactions: number;
    ticketRows: number;
  };
  promotion: {
    activeCycle: boolean;
    jackpotDrawCode: string | null;
    weeklyRegularTickets: number;
    offersUnlocked: number;
    available: number;
    claimed: number;
    declined: number;
    claiming: number;
    expired: number;
    ticketsToNextOffer: number | null;
    offers: Array<{
      offerId: string;
      jackpotDrawCode: string;
      jackpotScheduledAt: string;
      thresholdNumber: number;
      regularTicketsAtUnlock: number;
      originalPriceNgn: number;
      offerPriceNgn: number;
      status: 'AVAILABLE' | 'CLAIMING' | 'CLAIMED' | 'DECLINED' | 'EXPIRED';
      issuedAt: string;
      expiresAt: string;
      claimedAt: string | null;
      declinedAt: string | null;
      offerSmsSentAt: string | null;
    }>;
  };
  accumulation: {
    thisWeek: {
      ticketCount: number;
      completedThresholds: number;
      ticketsToNextOffer: number;
      availableOfferCount: number;
      jackpotDrawCode: string | null;
    };
    lifetime: {
      ticketCount: number;
      entriesEarned: number;
    };
    lastTicketAt: string;
  } | null;
  claims: {
    claimId: string;
    winnerTicketRef: string;
    status: string;
    grossPrizeValueNgn: number;
    createdAt: string;
  }[];
}

export interface AdminCollectionPoint {
  pointId: string;
  name: string;
  stateCode: string;
  address: string;
  contactPhone: string | null;
  openingHours: string | null;
  isActive: boolean;
  // Active admin users assigned here. A point with none cannot release a
  // prize, so it is worth surfacing next to the point itself.
  staffCount: number;
  createdAt: string;
}

export interface AdminClaimRow {
  claimId: string;
  winnerTicketRef: string;
  drawCode: string;
  prizeDescription: string;
  status: string;
  claimType: 'PRODUCT' | 'CASH' | null;
  grossPrizeValueNgn: number;
  whtAmountNgn: number;
  netPrizeValueNgn: number;
  selectionDeadlineAt: string;
  claimDeadlineAt: string;
  createdAt: string;
  winnerPhone: string;
  kycBvnVerifiedAt: string | null;
  hasIdDoc: boolean;
  hasSelfie: boolean;
  bankResolved: boolean;
  identityVerified: boolean;
  identityStatus:
    | 'NOT_STARTED'
    | 'PREPARING'
    | 'SUBMITTED'
    | 'VERIFIED'
    | 'FAILED'
    | 'UNKNOWN';
  }

export interface AdminReconciliation {
  from: string;
  to: string;
  rows: {
    gateway: string;
    status: string;
    amountNgn: number;
    tickets: number;
    transactions: number;
  }[];
}


export type AdminTreasuryProvider = 'MONNIFY' | 'FLUTTERWAVE' | 'BANK';

export interface AdminTreasuryAccount {
  treasuryAccountId: string;
  code: string;
  name: string;
  provider: AdminTreasuryProvider;
  kind: 'COLLECTION_CLEARING' | 'PAYOUT_WALLET' | 'BANK_ACCOUNT';
  currency: string;
  status: 'ACTIVE' | 'DISABLED';
  externalAccountReference: string | null;
  bankCode: string | null;
  accountLast4: string | null;
  internalBalanceMinor: string;
  latestExternalBalanceMinor: string | null;
  latestVarianceMinor: string | null;
  latestObservedAt: string | null;
}

export interface AdminTreasuryOverview {
  generatedAt: string;
  accounts: AdminTreasuryAccount[];
  openIssues: {
    severity: 'INFO' | 'WARNING' | 'CRITICAL';
    count: number;
  }[];
  settlements: {
    provider: AdminTreasuryProvider;
    status: string;
    count: number;
  }[];
}

export interface AdminTreasurySettlement {
  settlementId: string;
  provider: 'MONNIFY' | 'FLUTTERWAVE';
  providerSettlementId: string;
  accountCode: string;
  currency: string;
  grossAmountMinor: string;
  feeAmountMinor: string;
  refundAmountMinor: string;
  chargebackAmountMinor: string;
  netAmountMinor: string;
  status: string;
  destination: string | null;
  destinationReference: string | null;
  settlementDate: string | null;
  processedAt: string | null;
  ledgerTxnId: string | null;
  lines: number;
}

export interface AdminReconciliationRun {
  runId: string;
  runType: 'TRANSACTION' | 'SETTLEMENT' | 'BALANCE' | 'FULL';
  provider: AdminTreasuryProvider | null;
  treasuryAccountId: string | null;
  status: 'RUNNING' | 'COMPLETED' | 'COMPLETED_WITH_EXCEPTIONS' | 'FAILED';
  periodFrom: string;
  periodTo: string;
  recordsScanned: number;
  recordsMatched: number;
  issueCount: number;
  varianceMinor: string;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface AdminReconciliationIssue {
  issueId: string;
  runId: string;
  runType: AdminReconciliationRun['runType'];
  provider: AdminTreasuryProvider | null;
  accountCode: string | null;
  type: string;
  status: 'OPEN' | 'RESOLVED' | 'IGNORED';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  internalReference: string | null;
  externalReference: string | null;
  expectedAmountMinor: string | null;
  actualAmountMinor: string | null;
  varianceMinor: string | null;
  details: unknown;
  resolvedByAdminId: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  createdAt: string;
}



export type AdminCbaWithdrawalStatus =
  | 'RESERVED'
  | 'CBA_DEBIT_UNKNOWN'
  | 'CBA_DEBIT_CONFIRMED'
  | 'BANK_TRANSFER_PENDING'
  | 'BANK_TRANSFER_UNKNOWN'
  | 'RESTORE_REQUIRED'
  | 'REVIEW_REQUIRED'
  | 'SUCCEEDED'
  | 'RESTORED'
  | 'CANCELLED';

export interface AdminCbaWithdrawalQueueRow {
  withdrawalId: string;
  walletId: string;
  amountNgn: number;
  currency: 'NGN';
  destination: { bankCode: string; accountLast4: string };
  status: AdminCbaWithdrawalStatus;
  cba: { reference: string; transactionId: string | null; submitted: boolean };
  paystack: { reference: string; transactionId: string | null; submitted: boolean };
  nextReviewStep: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCbaWithdrawalQueue {
  page: number;
  count: number;
  hasMore: boolean;
  withdrawals: AdminCbaWithdrawalQueueRow[];
}

export interface AdminCbaWithdrawalVerification {
  withdrawalId: string;
  walletId: string;
  status: AdminCbaWithdrawalStatus;
  amountNgn: number;
  currency: string;
  destination: { bankCode: string; accountLast4: string };
  internalHold: { status: string | null; amountNgn: number | null };
  cba: {
    savingsAccountId: number;
    reference: string;
    transactionId: string | null;
    evidence: 'NOT_SUBMITTED' | 'CONFIRMED' | 'UNKNOWN' | 'MISMATCH';
  };
  paystack: {
    reference: string;
    transactionId: string | null;
    status: string | null;
    evidence: 'NOT_SUBMITTED' | 'CONFIRMED' | 'UNKNOWN' | 'MISMATCH';
  };
  readyForManualSettlementReview: boolean;
  autoFinalizePermitted: false;
  problems: string[];
}

export interface AdminFinanceWalletOwner {
  type: 'CUSTOMER' | 'AGENT';
  id: string | null;
  name: string | null;
  identifier: string;
  secondary: string | null;
  status: string | null;
  tier?: string | null;
  commissionRate: number | null;
}

export interface AdminFinanceWalletRow {
  walletId: string;
  ownerType: 'CUSTOMER' | 'AGENT';
  ownerId: string | null;
  owner: AdminFinanceWalletOwner;
  currency: string;
  status: 'ACTIVE' | 'FROZEN' | 'CLOSED';
  availableNgn: number;
  heldNgn: number;
  totalNgn: number;
  latestFunding: {
    fundingId: string;
    gateway: 'MONNIFY' | 'FLUTTERWAVE';
    amountNgn: number;
    status: string;
    createdAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminFinanceWalletDetail {
  walletId: string;
  ownerType: 'CUSTOMER' | 'AGENT';
  ownerId: string | null;
  currency: string;
  status: 'ACTIVE' | 'FROZEN' | 'CLOSED';
  availableNgn: number;
  heldNgn: number;
  totalNgn: number;
  availableAccountId: string;
  heldAccountId: string;
  createdAt: string;
  updatedAt: string;
  owner: AdminFinanceWalletOwner;
  legacyRemittance: {
    outstandingNgn: number;
    awaitingFinanceCount: number;
  } | null;
  agentActivity: {
    prepaidSaleCount: number;
    walletUsedNgn: number;
    commissionRecognizedNgn: number;
    grossPrepaidSalesNgn: number;
    prizeReimbursedNgn: number;
  } | null;
}

export interface AdminWalletFundingReview extends WalletFundingView {
  userId: string | null;
  agentId: string | null;
  ownerType: 'CUSTOMER' | 'AGENT';
  ownerName: string | null;
  ownerIdentifier: string | null;
  walletStatus: 'ACTIVE' | 'FROZEN' | 'CLOSED';
}

export interface AdminRemittanceRow {
  remittanceId: string;
  agentCode: string;
  agentName: string;
  agentPhone: string;
  periodDate: string;
  grossSalesNgn: number;
  commissionNgn: number;
  amountDueNgn: number;
  ticketCount: number;
  status:
    | 'PENDING'
    | 'AGENT_CONFIRMED'
    | 'RECEIVED'
    | 'LATE'
    | 'WRITTEN_OFF'
    | 'CREDITED_TO_WALLET';
  bankTransferRef: string | null;
  agentConfirmedAt: string | null;
  receivedAt: string | null;
}

export interface AdminDrawRow {
  drawId: string;
  drawCode: string;
  drawType: 'DAILY_STANDARD' | 'SATURDAY_JACKPOT';
  prizeDescription: string;
  prizeValueNgn: number;
  ticketPriceNgn: number;
  ticketQuota: number | null;
  ticketsSold: number;
  scheduledAt: string;
  cutoffAt: string;
  status: string;
  seedCommittedHash: string | null;
  // The state the draw is for; null for a national draw.
  stateCode?: string | null;
  createdAt: string;
}

export interface AdminDrawState {
  stateCode: string;
  name: string;
  active: boolean;
  upcomingDraws: number;
  changedBy: string | null;
  changedAt: string | null;
  changeReason: string | null;
}

export interface AdminDrawStates {
  perState: boolean;
  states: AdminDrawState[];
  retiredDraws?: number;
}

export type AdminPrizeModel = 'SINGLE' | 'POOL' | 'STAGES';
export type AdminPoolRevenueBasis = 'GROSS' | 'NET_OF_COMMISSION';

export interface AdminPrizeTier {
  tierNo: number;
  name: string;
  active: boolean;
  allocationBp?: number | null;
  winnerCount?: number | null;
  prizePerWinnerNgn: number;
  prizeDescription?: string | null;
  itemPrize?: boolean;
}

export interface AdminPrizeSetup {
  prizeModel?: AdminPrizeModel;
  poolPayoutBp?: number;
  poolMinimumNgn?: number;
  poolRevenueBasis?: AdminPoolRevenueBasis;
  tiers?: AdminPrizeTier[];
}

export interface AdminPrizePlan {
  model: 'POOL' | 'STAGES';
  eligibleRevenueNgn: number | null;
  revenueShareNgn: number | null;
  poolNgn: number | null;
  fundingShortfallNgn: number;
  tiers: {
    tierNo: number;
    name: string;
    prizePerWinnerNgn: number;
    prizeDescription: string;
    allocationNgn: number | null;
    winners: number;
    roundingNgn: number;
  }[];
  totalWinners: number;
  totalPrizeNgn: number;
  roundingNgn: number;
}

export interface AdminPrizePreview {
  valid: boolean;
  errors: string[];
  payoutRatio?: string | null;
  breakEvenRevenueNgn: number | null;
  scenarios: AdminPrizePlan[];
  current: { eligibleRevenueNgn: number; ticketsSold: number; plan: AdminPrizePlan } | null;
}

export interface AdminDrawWinner {
  winnerId: string;
  pickIndex: number;
  tierNo: number;
  tierName: string;
  unitId: string;
  buyerPhone: string;
  prizeNgn: number;
  prizeDescription: string;
  claimId: string | null;
  claimStatus: string | null;
}

export type AdminRetainedPrizeKind = 'ROUNDING' | 'UNAWARDED' | 'UNCLAIMED';

export interface AdminUncollectedPrizeRow {
  retainedId: string;
  recordedAt: string;
  kind: AdminRetainedPrizeKind;
  amountNgn: number;
  drawId: string;
  drawCode: string;
  drawDate: string;
  tierName: string | null;
  note: string | null;
  claim: {
    claimId: string;
    winnerTicketRef: string;
    winnerPhone: string;
    claimDeadlineAt: string;
    prizeDescription: string | null;
  } | null;
}

export interface AdminUncollectedPrizes {
  rows: AdminUncollectedPrizeRow[];
  totals: Record<AdminRetainedPrizeKind | 'all', { count: number; amountNgn: number }>;
  page: number;
  pageSize: number;
  total: number;
}

export interface AdminReleaseCheck {
  code: string;
  label: string;
  ok: boolean;
  blocking: boolean;
  detail: string;
}

export type AdminReleaseStatus = 'CHECKING' | 'CHECKS_FAILED' | 'AWAITING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'INVALIDATED';

export interface AdminDrawApprovals {
  approvalRequired: boolean;
  approvers: { tiers: string[]; roles: string[] };
  escalateMinutes: number;
  setups: { drawId: string; drawCode: string; scheduledAt: string; cutoffAt: string; ticketPriceNgn: number; prizeDescription: string; prizeModel: string }[];
  closedDraws: {
    drawId: string;
    drawCode: string;
    productName: string | null;
    scheduledAt: string;
    cutoffAt: string;
    releaseStatus: AdminReleaseStatus;
    tickets: number | null;
    salesNgn: number | null;
    failedChecks: number;
    escalated: boolean;
  }[];
}

export interface AdminDrawRelease {
  drawId: string;
  drawCode: string;
  productName: string | null;
  status: string;
  scheduledAt: string;
  cutoffAt: string;
  setupApprovedAt: string | null;
  prizeModel: string;
  payoutRatio: string | null;
  poolMinimumNgn: number | null;
  poolRevenueBasis: string | null;
  release: {
    status: Exclude<AdminReleaseStatus, 'CHECKING'>;
    checks: AdminReleaseCheck[];
    snapshotHash: string;
    tickets: number;
    entries: number;
    salesNgn: number;
    checkedAt: string;
    checkRuns: number;
    approvedBy: string | null;
    approvedAt: string | null;
    rejectedBy: string | null;
    rejectedAt: string | null;
    rejectionReason: string | null;
    escalatedAt: string | null;
    invalidatedAt: string | null;
  } | null;
  plan: AdminPrizePlan | null;
}

export interface AdminAccountingPeriodRow {
  period: string;
  status: 'OPEN' | 'CLOSE_PROPOSED' | 'CLOSED';
  ended: boolean;
  proposedBy: string | null;
  proposedAt: string | null;
  closedBy: string | null;
  closedAt: string | null;
  snapshotHash: string | null;
  closeCount: number;
  reopenedAt: string | null;
  reopenReason: string | null;
}

export interface AdminTrialBalanceLine {
  code: string;
  name: string;
  type: string;
  glCode: string | null;
  glName: string | null;
  debitNgn: number;
  creditNgn: number;
}

export interface AdminAccountingPeriod {
  period: string;
  status: 'OPEN' | 'CLOSE_PROPOSED' | 'CLOSED';
  proposedBy: string | null;
  closedBy: string | null;
  closedAt: string | null;
  snapshotHash: string | null;
  matchesFrozen: boolean | null;
  trialBalance: AdminTrialBalanceLine[];
  totals: { debitNgn: number; creditNgn: number; balanced: boolean };
}

export interface AdminGlMapping {
  internalKey: string;
  name: string;
  type: string;
  scope: string;
  glCode: string | null;
  glName: string | null;
  pending: { glCode: string | null; glName: string | null; proposedBy: string | null; proposedAt: string } | null;
  approvedAt: string | null;
}

export interface AdminProductPnl {
  period: string;
  rows: {
    product: string;
    ledger: { salesRevenueNgn: number; commissionNgn: number; prizeExpenseNgn: number; feesNgn: number; otherExpenseNgn: number; netNgn: number };
    draws: { draws: number; tickets: number; salesNgn: number; prizesAwardedNgn: number; companyTopUpNgn: number; keptRoundingNgn: number; keptUnawardedNgn: number; keptUnclaimedNgn: number; ggrNgn: number };
  }[];
  totals: { salesRevenueNgn: number; commissionNgn: number; prizeExpenseNgn: number; feesNgn: number; netNgn: number; prizesAwardedNgn: number; companyTopUpNgn: number; keptNgn: number; ggrNgn: number };
}

export interface AdminDrawDetail {
  draw: {
    drawId: string;
    drawCode: string;
    drawType: 'DAILY_STANDARD' | 'SATURDAY_JACKPOT';
    prizeDescription: string;
    prizeValueNgn: number;
    prizeImageUrl: string | null;
    ticketPriceNgn: number;
    ticketQuota: number | null;
    scheduledAt: string;
    cutoffAt: string;
    status: string;
    createdAt: string;
    prizeModel: AdminPrizeModel;
    poolPayoutBp: number | null;
    poolMinimumNgn: number | null;
    poolRevenueBasis: AdminPoolRevenueBasis | null;
    prizeConfigLockedAt: string | null;
    tiers: AdminPrizeTier[];
  };
  winners: AdminDrawWinner[];
  retained: { kind: 'ROUNDING' | 'UNAWARDED' | 'UNCLAIMED'; tierNo: number | null; amountNgn: number; note: string | null; recordedAt: string }[];
  sales: { ticketsSold: number; grossSalesNgn: number; agentTickets: number };
  seed: { seedHash: string; committedAt: string | null; revealed: boolean } | null;
  result: {
    winnerTicketRef: string;
    executedAt: string;
    rngSeed: string;
    rngSeedHash: string;
    merkleRoot: string;
    engineVersion: string;
    engineSignature: string;
    totalTicketsSold: number;
    totalEligibleParticipants: number;
    zeroInterventionConfirmed: boolean;
    stateBreakdown: unknown;
    prizeModel: AdminPrizeModel;
    eligibleRevenueNgn: number | null;
    prizePoolNgn: number | null;
    fundingShortfallNgn: number;
    retainedNgn: number;
    totalWinners: number;
    awardedNgn: number;
    certificate: unknown;
  } | null;
}

export interface AdminDrawPreChecks {
  drawId: string;
  drawCode: string;
  status: string;
  scheduledAt: string;
  cutoffAt: string;
  executed: boolean;
  readyToRun: boolean;
  blockingIssues: string[];
  checks: {
    key: string;
    label: string;
    detail: string;
    ok: boolean;
    blocking: boolean;
  }[];
}

export interface AdminProductTerms {
  name: string;
  ticketLabel: string;
  ticketPriceNgn: number;
  prizeDescription: string;
  poolPayoutBp?: number | null;
  poolMinimumNgn?: number | null;
  poolRevenueBasis?: AdminPoolRevenueBasis | null;
  // Daily: always POOL. Jackpot (weekend): POOL (winners grow with players)
  // or STAGES. Absent on a change: the product keeps its current model.
  prizeModel?: 'POOL' | 'STAGES';
  tiers: AdminPrizeTier[];
}

export interface AdminProduct extends AdminProductTerms {
  productId: string;
  code: string;
  kind: 'DAILY_STANDARD' | 'SATURDAY_JACKPOT';
  active: boolean;
  approved: boolean;
  prizeModel: 'POOL' | 'STAGES';
  version: number;
  pending: {
    isNewProduct: boolean;
    change: AdminProductTerms | null;
    proposedBy: string | null;
    proposedAt: string | null;
  } | null;
  approvedByAdminId: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export interface AdminDrawTemplate {
  templateId: string;
  templateType: 'DAILY_STANDARD' | 'SATURDAY_JACKPOT';
  productId: string | null;
  slotCode: string | null;
  salesOpenMinutesWat: number | null;
  salesOpenPreviousDay: boolean;
  label: string;
  prizeDescription: string;
  prizeValueNgn: number;
  ticketPriceNgn: number;
  ticketQuota: number | null;
  cutoffMinutesWat: number;
  scheduledMinutesWat: number;
  weekdays: number[];
  version: number;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'ACTIVE' | 'SUPERSEDED' | 'REJECTED';
  effectiveFrom: string;
  effectiveTo: string | null;
  createdByAdminId: string;
  approvedByAdminId: string | null;
  approvedAt: string | null;
  rejectionNote: string | null;
  supersedesId: string | null;
  createdAt: string;
}

export interface AdminDailyReport {
  reportDate: string;
  generatedAt: string;
  draws: {
    drawCode: string;
    drawType: string;
    executedAt: string | null;
    seedCommittedAt: string | null;
    integrity: {
      winnerTicketRef: string;
      participants: number;
      ticketsSold: number;
      prizeValueNgn: number;
      rngSeedHash: string;
      merkleRoot: string;
      engineVersion: string;
      engineSignature: string;
      zeroInterventionConfirmed: boolean;
    } | null;
  }[];
  salesByChannel: {
    gateway: string;
    amountNgn: number;
    tickets: number;
    transactions: number;
  }[];
  totalSalesNgn: number;
  prizesSettled: {
    claimId: string;
    winnerTicketRef: string;
    claimType: string | null;
    status: string;
    grossPrizeValueNgn: number;
    whtAmountNgn: number;
    netPrizeValueNgn: number;
  }[];
  totalWhtWithheldNgn: number;
  claimsForfeited: number;
}

export interface AdminLevyReport {
  fromDate: string;
  toDate: string;
  ratePercent: number;
  generatedAt: string;
  states: {
    stateCode: string;
    tickets: number;
    salesNgn: number;
    levyDueNgn: number;
  }[];
  totals: { tickets: number; salesNgn: number; levyDueNgn: number };
}

export interface AdminWhtSchedule {
  fromDate: string;
  toDate: string;
  generatedAt: string;
  deductions: {
    deductionRef: string;
    winnerTicketRef: string;
    winnerPhone: string;
    grossPrizeNgn: number;
    whtRatePercent: number;
    whtAmountNgn: number;
    netPrizeNgn: number;
    deductedAt: string;
  }[];
  totals: { deductions: number; grossPrizeNgn: number; whtPayableNgn: number };
}

export interface AdminSalesReport {
  fromDate: string;
  toDate: string;
  generatedAt: string;
  byGateway: { gateway: string; transactions: number; tickets: number; amountNgn: number }[];
  byState: { stateCode: string; tickets: number; salesNgn: number }[];
  byDay: { day: string; tickets: number; salesNgn: number }[];
  byProduct?: {
    productCode: string | null;
    productName: string;
    tickets: number;
    salesNgn: number;
    bySlot: Record<string, { tickets: number; salesNgn: number }>;
    byChannel: Record<string, { tickets: number; salesNgn: number }>;
  }[];
  byChannel?: { channel: 'DIRECT' | 'AGENT'; tickets: number; salesNgn: number }[];
  topAgents?: {
    rank: number;
    agentCode: string;
    agentName: string;
    stateCode: string;
    superAgentCode: string | null;
    tickets: number;
    salesNgn: number;
  }[];
  totals: { salesNgn: number; tickets: number };
}

export interface AdminFinancialReport {
  fromDate: string;
  toDate: string;
  generatedAt: string;
  revenue: { grossSalesNgn: number; transactions: number };
  costs: {
    prizesGrossNgn: number;
    prizesSettled: number;
    commissionNgn: number;
    commissionCount: number;
    levyAccruedNgn: number;
    levyRatePercent: number;
  };
  memo: { whtWithheldNgn: number };
  net: { grossMarginNgn: number };
}

export interface AdminAgentPerformance {
  fromDate: string;
  toDate: string;
  generatedAt: string;
  agents: {
    agentId: string;
    agentCode: string;
    fullName: string;
    tier: string | null;
    status: string | null;
    stateCode: string | null;
    tickets: number;
    salesNgn: number;
    commissionRatePercent: number;
    estCommissionNgn: number;
  }[];
  totals: { activeSellers: number; tickets: number; salesNgn: number; estCommissionNgn: number };
}

export interface AdminAuditRow {
  logId: string;
  timestamp: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  actorType: 'SYSTEM' | 'CUSTOMER' | 'AGENT' | 'ADMIN' | 'ENGINE';
  actorId: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata: unknown;
  ipAddress: string | null;
}

export interface AdminAuditSearch {
  rows: AdminAuditRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminPayoutAttempt {
  attemptId: string;
  claimId: string;
  attemptNumber: number;

  provider:
    | 'DEV'
    | 'MONNIFY'
    | 'FLUTTERWAVE'
    | 'PAYSTACK';

  amountNgn: number;
  currency: string;

  status:
    | 'REQUESTED'
    | 'SUBMITTED'
    | 'PROCESSING'
    | 'SUCCEEDED'
    | 'FAILED'
    | 'UNKNOWN'
    | 'REVERSED';

  providerReference:
    string | null;

  providerTransactionId:
    string | null;

  rawStatus:
    string | null;

  failureReason:
    string | null;

  destination: {
    bankCode: string;
    accountLast4: string;
  };

  initiatedAt:
    string;

  lastCheckedAt:
    string | null;

  completedAt:
    string | null;

  payoutLedgerTxnId:
    string | null;

  reversalLedgerTxnId:
    string | null;

  createdAt:
    string;
}

export interface AdminPayoutRow {
  claimId: string;

  winnerTicketRef: string;
  winnerPhone: string;

  status: string;
  claimType: string | null;

  grossPrizeValueNgn: number;
  whtAmountNgn: number;
  netPrizeValueNgn: number;

  payoutStatus: string | null;
  payoutProvider: string | null;
  payoutReference: string | null;
  payoutFailureReason: string | null;

  channel:
    | 'AGENT_CASH'
    | 'BANK_TRANSFER';

  payoutInitiatedAt:
    string | null;

  payoutLastCheckedAt:
    string | null;

  accountLast4:
    string | null;

  fulfilledAt:
    string | null;

  attemptCount:
    number;

  canInitiate:
    boolean;

  retryAllowed:
    boolean;

  refreshAllowed:
    boolean;

  needsReview:
    boolean;

  currentAttempt:
    AdminPayoutAttempt | null;
}

export interface AdminPayoutRails {
  paystack: {
    enabled: boolean;
    reason: 'TRANSFERS_DISABLED' | 'CONFIGURATION_INCOMPLETE' |
      'PRODUCTION_ACCEPTANCE_PENDING' | 'SANDBOX_KEY_REQUIRED' | null;
  };
}

export interface AdminPayoutList {
  payouts:
    AdminPayoutRow[];

  totals: {
    count: number;
    grossNgn: number;
    netPaidNgn: number;
  };
}

export interface AdminSeedRow {
  drawId: string;
  drawCode: string;
  drawType: string;
  status: string;
  scheduledAt: string;
  committedHash: string;
  committedAt: string | null;
  revealed: boolean;
  revealedSeed: string | null;
  revealMatches: boolean | null;
  executedAt: string | null;
  engineSignature: string | null;
}

export interface AdminJackpotOverview {
  generatedAt: string;
  upcomingDraws: {
    drawId: string;
    drawCode: string;
    scheduledAt: string;
    status: string;
    prizeValueNgn: number;
    ticketPriceNgn: number;
    entries: { direct: number; accumulated: number; total: number };
  }[];
  accumulation: {
    participants: number;
    totalEntriesEarned: number;
    ticketsCounted: number;
    nearThreshold: {
      buyerPhone: string;
      progress: number;
      entriesEarned: number;
      lastTicketAt: string;
    }[];
  };
}

export interface AdminTicketSearchRow {
  ticketRef: string;
  drawCode: string;
  drawStatus: string;
  prizeDescription: string;
  buyerPhone: string;
  faceValueNgn: number;
  channel: string;
  stateOfPlayCode: string;
  status: string;
  isWinner: boolean;
  agentCode: string | null;
  payment: { txnId: string; gateway: string; status: string; gatewayReference: string };
  createdAt: string;
}

export interface AdminPaymentRow {
  txnId: string;
  gatewayReference: string;
  gateway: string;
  status: string;
  buyerPhone: string;
  amountNgn: number;
  ticketCount: number;
  failureReason: string | null;
  confirmedAt: string | null;
  createdAt: string;
}

export interface AdminClaimDetail {
  claimId: string;
  winnerTicketRef: string;
  winnerPhone: string;
  status: string;
  claimType: string | null;
  claimTypeSelectedAt: string | null;
  grossPrizeValueNgn: number;
  whtAmountNgn: number;
  netPrizeValueNgn: number;
  selectionDeadlineAt: string;
  claimDeadlineAt: string;
  forfeitedAt: string | null;
  createdAt: string;
  draw: {
    drawCode: string;
    drawType: string;
    prizeDescription: string;
    prizeValueNgn: number;
    executedAt: string;
  };
  kyc: {
    bvnVerified: boolean;
    bvnVerifiedAt: string | null;
    hasIdDoc: boolean;
    hasSelfie: boolean;
    bank: { bankCode: string | null; accountLast4: string | null; accountName: string } | null;
    reviewedBy: string | null;
    reviewedAt: string | null;
  };
  payout: { reference: string; initiatedAt: string | null; accountLast4: string | null } | null;
  collection: {
    pointName: string;
    stateCode: string;
    address: string;
    scheduledAt: string | null;
  } | null;
  whtDeduction: { deductionRef: string; whtAmountNgn: number; deductedAt: string } | null;
  fulfilledAt: string | null;
  redemption: {
    codeIssued: boolean;
    codeIssuedAt: string | null;
    // Locks at 5. A locked claim is the usual reason someone rings in.
    attempts: number;
    reissues: number;
    redeemedAt: string | null;
  };
}

export interface AdminSetting {
  key: string;
  value: string;
  description: string;
  updatedByAdminId: string | null;
  updatedAt: string;
}

export interface AdminUserRow {
  adminUserId: string;
  email: string;
  fullName: string;
  role: 'OPERATOR' | 'COMPLIANCE_OFFICER' | 'FINANCE_OFFICER' | 'SUPPORT_AGENT';
  tier: 'BASIC' | 'INTERMEDIATE' | 'SUPER' | 'AUDITOR';
  collectionPointId: string | null;
  isActive: boolean;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  locked: boolean;
  createdAt: string;
}

export interface AdminDisputeRow {
  disputeId: string;
  disputeRef: string;
  category: string;
  status: 'OPEN' | 'UNDER_REVIEW' | 'ESCALATED' | 'RESOLVED' | 'REJECTED';
  customerPhone: string;
  subject: string;
  raisedByType: 'CUSTOMER' | 'ADMIN' | 'SYSTEM';
  assignedToAdminId: string | null;
  eventCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDisputeEvent {
  eventId: string;
  type: string;
  actorType: string;
  actorId: string;
  note: string | null;
  fromStatus: string | null;
  toStatus: string | null;
  createdAt: string;
}

export interface AdminDisputeDetail {
  disputeId: string;
  disputeRef: string;
  category: string;
  status: AdminDisputeRow['status'];
  raisedByType: string;
  raisedByAdminId: string | null;
  customerPhone: string;
  subject: string;
  links: {
    ticketRef: string | null;
    paymentTxnId: string | null;
    claimId: string | null;
    agentCode: string | null;
  };
  assignedToAdminId: string | null;
  resolutionNote: string | null;
  resolvedByAdminId: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  events: AdminDisputeEvent[];
}

export interface AdminAuditIntegrity {
  checkpoints: number;
  intact: boolean;
  brokenWindows: number;
  latestRootHash: string | null;
  results: {
    checkpointId: string;
    fromSeq: number;
    toSeq: number;
    windowEnd: string;
    expectedEntries: number;
    foundEntries: number;
    intact: boolean;
  }[];
}

export interface AdminNotification {
  id: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  title: string;
  detail: string;
  count: number;
  href: string;
}

export interface AdminNotificationList {
  notifications: AdminNotification[];
  total: number;
  generatedAt: string;
}

export class AdminModule {
  constructor(private readonly client: ApiClient) {}

  // Returns either a token, or an MFA challenge when the admin has MFA on.
  async login(email: string, password: string): Promise<AdminLoginResult> {
    return this.client.post(
      '/admin/auth/login',
      { email, password },
      { skipAuth: true },
    );
  }

  // Second stage of login — accepts a TOTP code or a backup code.
  async verifyMfa(challengeId: string, code: string): Promise<AdminAuthResponse> {
    return this.client.post(
      '/admin/auth/mfa/verify',
      { challengeId, code },
      { skipAuth: true },
    );
  }

  // Enrollment: returns the secret + otpauth URI for the QR code.
  async setupMfa(): Promise<{ secret: string; otpauthUri: string }> {
    return this.client.post('/admin/auth/mfa/setup', {});
  }

  // Confirms enrollment with a live code; backup codes are shown once.
  async activateMfa(token: string): Promise<{ backupCodes: string[] }> {
    return this.client.post('/admin/auth/mfa/activate', { token });
  }

  async getMe(): Promise<{
    adminUserId: string;
    email: string;
    fullName: string;
    role: 'OPERATOR' | 'COMPLIANCE_OFFICER' | 'FINANCE_OFFICER' | 'SUPPORT_AGENT';
    tier: 'BASIC' | 'INTERMEDIATE' | 'SUPER' | 'AUDITOR';
    collectionPointId: string | null;
    mfaEnabled: boolean;
    lastLoginAt: string | null;
    mustChangePassword: boolean;
  }> {
    return this.client.get('/admin/auth/me');
  }

  async dashboard(): Promise<AdminDashboard> {
    return this.client.get('/admin/dashboard');
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean }> {
    return this.client.post('/admin/auth/change-password', { currentPassword, newPassword });
  }

    async listAgents(params?: {
    status?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{
    agents: AdminAgentRow[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    return this.client.get('/admin/agents', {
      query: {
        status: params?.status,
        search: params?.search,
        page: params?.page,
        pageSize: params?.pageSize,
      },
    });
  }

  async agentDetail(agentId: string): Promise<Record<string, unknown>> {
    return this.client.get(`/admin/agents/${encodeURIComponent(agentId)}`);
  }

  async agentAction(
    agentId: string,
    action: 'approve' | 'suspend' | 'reactivate' | 'terminate',
    reason?: string,
  ): Promise<{ agentId: string; agentCode: string; status: string }> {
    return this.client.post(
      `/admin/agents/${encodeURIComponent(agentId)}/${action}`,
      reason ? { reason } : {},
    );
  }

  async customerDetail(phoneNumber: string): Promise<AdminCustomerDetail> {
    return this.client.get('/admin/customers/detail', { query: { phoneNumber } });
  }

  async blockCustomer(phoneNumber: string, reason: string): Promise<{ phoneNumber: string; blocked: boolean; reason: string }> {
    return this.client.post('/admin/customers/block', { phoneNumber, reason });
  }

  async unblockCustomer(phoneNumber: string): Promise<{ phoneNumber: string; blocked: boolean }> {
    return this.client.post('/admin/customers/unblock', { phoneNumber });
  }

  async listClaims(status?: string): Promise<{ claims: AdminClaimRow[] }> {
    return this.client.get('/admin/claims', { query: { status } });
  }

  async reviewClaimKyc(
    claimId: string,
    decision: 'APPROVE' | 'REJECT',
    note?: string,
  ): Promise<AdminClaimRow> {
    return this.client.post(`/admin/claims/${encodeURIComponent(claimId)}/kyc/review`, {
      decision,
      ...(note ? { note } : {}),
    });
  }

  async reconciliation(fromDate: string, toDate: string): Promise<AdminReconciliation> {
    return this.client.get('/admin/finance/reconciliation', {
      query: { fromDate, toDate },
    });
  }



  async financeWallets(params?: {
    ownerType?: 'CUSTOMER' | 'AGENT';
    status?: 'ACTIVE' | 'FROZEN' | 'CLOSED';
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{
    wallets: AdminFinanceWalletRow[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    return this.client.get('/admin/finance/wallets', {
      query: {
        ownerType: params?.ownerType,
        status: params?.status,
        search: params?.search,
        page: params?.page,
        pageSize: params?.pageSize,
      },
    });
  }

  async financeWalletOverview(
    walletId: string,
  ): Promise<AdminFinanceWalletDetail> {
    return this.client.get(
      `/admin/finance/wallets/${encodeURIComponent(walletId)}/overview`,
    );
  }

  async financeWalletHistory(
    walletId: string,
    page = 1,
    pageSize = 25,
  ): Promise<WalletHistoryResponse> {
    return this.client.get(
      `/admin/finance/wallets/${encodeURIComponent(walletId)}/history`,
      { query: { page, pageSize } },
    );
  }

  async financeWalletFundingHistory(
    walletId: string,
    page = 1,
    pageSize = 25,
  ): Promise<WalletFundingHistoryResponse> {
    return this.client.get(
      `/admin/finance/wallet-funding/wallet/${encodeURIComponent(walletId)}/history`,
      { query: { page, pageSize } },
    );
  }

  async financeWalletFundingReview(): Promise<{
    fundings: AdminWalletFundingReview[];
  }> {
    return this.client.get('/admin/finance/wallet-funding/review');
  }

  async financeFreezeWallet(
    walletId: string,
    reason: string,
  ): Promise<WalletView> {
    return this.client.post(
      `/admin/finance/wallets/${encodeURIComponent(walletId)}/freeze`,
      { reason },
    );
  }

  async financeUnfreezeWallet(
    walletId: string,
    reason: string,
  ): Promise<WalletView> {
    return this.client.post(
      `/admin/finance/wallets/${encodeURIComponent(walletId)}/unfreeze`,
      { reason },
    );
  }

  async financeCloseWallet(
    walletId: string,
    reason: string,
  ): Promise<WalletView> {
    return this.client.post(
      `/admin/finance/wallets/${encodeURIComponent(walletId)}/close`,
      { reason },
    );
  }

  async treasuryOverview(): Promise<AdminTreasuryOverview> {
    return this.client.get('/admin/finance/treasury/overview');
  }

  async treasurySettlements(
    provider?: 'MONNIFY' | 'FLUTTERWAVE',
  ): Promise<{ settlements: AdminTreasurySettlement[] }> {
    return this.client.get('/admin/finance/treasury/settlements', {
      query: { provider },
    });
  }

  async syncFlutterwaveSettlements(
    fromDate: string,
    toDate: string,
  ): Promise<{
    provider: 'FLUTTERWAVE';
    settlements: number;
    settlementIds: string[];
  }> {
    return this.client.post(
      '/admin/finance/treasury/settlements/flutterwave/sync',
      { fromDate, toDate },
    );
  }

  async runTreasuryReconciliation(
    provider: 'MONNIFY' | 'FLUTTERWAVE',
    fromDate: string,
    toDate: string,
  ): Promise<AdminReconciliationRun> {
    return this.client.post(
      '/admin/finance/treasury/reconciliation/run',
      { provider, fromDate, toDate },
    );
  }

  async cbaWithdrawalQueue(limit = 50, page = 1): Promise<AdminCbaWithdrawalQueue> {
    return this.client.get('/admin/finance/witmango/withdrawals/queue', {
      query: { limit, page },
    });
  }

  async verifyCbaWithdrawal(withdrawalId: string): Promise<AdminCbaWithdrawalVerification> {
    return this.client.get(
      '/admin/finance/witmango/withdrawals/' +
        encodeURIComponent(withdrawalId) + '/verify',
    );
  }

  async treasuryReconciliationRuns(): Promise<{
    runs: AdminReconciliationRun[];
  }> {
    return this.client.get(
      '/admin/finance/treasury/reconciliation/runs',
    );
  }

  async treasuryReconciliationIssues(
    status: 'OPEN' | 'RESOLVED' | 'IGNORED' = 'OPEN',
  ): Promise<{ issues: AdminReconciliationIssue[] }> {
    return this.client.get(
      '/admin/finance/treasury/reconciliation/issues',
      { query: { status } },
    );
  }

  async resolveTreasuryIssue(
    issueId: string,
    status: 'RESOLVED' | 'IGNORED',
    note?: string,
  ): Promise<AdminReconciliationIssue> {
    return this.client.post(
      `/admin/finance/treasury/reconciliation/issues/${encodeURIComponent(
        issueId,
      )}/resolve`,
      { status, note },
    );
  }

  async snapshotTreasuryProviderBalance(
    provider: 'MONNIFY' | 'FLUTTERWAVE',
  ): Promise<Record<string, unknown>> {
    return this.client.post(
      `/admin/finance/treasury/balances/${provider}/snapshot`,
      {},
    );
  }

  async recordTreasuryBankBalance(
    balanceNgn: number,
    externalReference?: string,
  ): Promise<Record<string, unknown>> {
    return this.client.post(
      '/admin/finance/treasury/balances/bank',
      { balanceNgn, externalReference },
    );
  }

  async refundPayment(txnId: string, reason: string): Promise<Record<string, unknown>> {
    return this.client.post(`/admin/finance/payments/${encodeURIComponent(txnId)}/refund`, { reason });
  }

  async retryCommission(disbId: string): Promise<Record<string, unknown>> {
    return this.client.post(`/admin/finance/commissions/${encodeURIComponent(disbId)}/retry`, {});
  }

  async markRemittanceReceived(remittanceId: string): Promise<Record<string, unknown>> {
    return this.client.post(
      `/admin/finance/remittances/${encodeURIComponent(remittanceId)}/mark-received`,
      {},
    );
  }

  async uncollectedPrizes(query: {
    fromDate?: string;
    toDate?: string;
    kind?: AdminRetainedPrizeKind;
    page?: number;
  } = {}): Promise<AdminUncollectedPrizes> {
    return this.client.get('/admin/finance/uncollected-prizes', { query });
  }

  async listRemittances(status?: string): Promise<{ remittances: AdminRemittanceRow[] }> {
    return this.client.get('/admin/finance/remittances', { query: { status } });
  }

  // Draws are separate per state; a Super Admin switches states on and off.
  // Agent app: messages to agents, and the terminals' supervisor PIN.
  async agentMessages(): Promise<{ messages: AdminAgentMessage[] }> {
    return this.client.get('/admin/agent-app/messages');
  }

  async sendAgentMessage(input: { title: string; body: string; stateCode?: string }): Promise<{ broadcastId: string; agents: number }> {
    return this.client.post('/admin/agent-app/messages', input);
  }

  async kioskPinStatus(): Promise<{ set: boolean; updatedAt: string | null }> {
    return this.client.get('/admin/agent-app/kiosk');
  }

  async setKioskPin(pin: string): Promise<{ set: boolean; updatedAt: string | null }> {
    return this.client.put('/admin/agent-app/kiosk/supervisor-pin', { pin });
  }

  async drawStates(): Promise<AdminDrawStates> {
    return this.client.get('/admin/draw-states');
  }

  async setDrawState(stateCode: string, active: boolean, reason: string): Promise<AdminDrawStates> {
    return this.client.post(`/admin/draw-states/${encodeURIComponent(stateCode)}`, { active, reason });
  }

  async listDraws(status?: string): Promise<{ draws: AdminDrawRow[] }> {
    return this.client.get('/admin/draws', { query: { status } });
  }

  async createDraw(input: AdminPrizeSetup & {
    drawType: 'DAILY_STANDARD' | 'SATURDAY_JACKPOT';
    prizeDescription: string;
    prizeValueNgn?: number;
    ticketPriceNgn: number;
    scheduledAt: string;
    cutoffAt: string;
    ticketQuota?: number;
    prizeImageUrl?: string;
  }): Promise<AdminDrawRow> {
    return this.client.post('/admin/draws', input);
  }

  async cancelDraw(drawId: string): Promise<AdminDrawRow> {
    return this.client.post(`/admin/draws/${encodeURIComponent(drawId)}/cancel`, {});
  }

  async drawDetail(drawId: string): Promise<AdminDrawDetail> {
    return this.client.get(`/admin/draws/${encodeURIComponent(drawId)}`);
  }

  async updateDraw(
    drawId: string,
    input: AdminPrizeSetup & Partial<{
      prizeDescription: string;
      prizeValueNgn: number;
      prizeImageUrl: string;
      ticketPriceNgn: number;
      ticketQuota: number;
      scheduledAt: string;
      cutoffAt: string;
    }>,
  ): Promise<unknown> {
    return this.client.patch(`/admin/draws/${encodeURIComponent(drawId)}`, input);
  }

  // Works out what a prize pool or jackpot stage setup would pay. Saves nothing.
  async prizePreview(input: {
    prizeModel: 'POOL' | 'STAGES';
    poolPayoutBp?: number;
    poolMinimumNgn?: number;
    tiers: AdminPrizeTier[];
    revenuesNgn?: number[];
    drawId?: string;
  }): Promise<AdminPrizePreview> {
    return this.client.post('/admin/draws/prize-preview', input);
  }

  async drawPreChecks(drawId: string): Promise<AdminDrawPreChecks> {
    return this.client.get(`/admin/draws/${encodeURIComponent(drawId)}/pre-checks`);
  }

  async listDrawTemplates(status?: string): Promise<{ templates: AdminDrawTemplate[] }> {
    return this.client.get('/admin/draw-templates', { query: { status } });
  }

  // Without productId: an old single-prize schedule. With productId: a
  // product schedule for one slot; price and prizes come from the product.
  async proposeDrawTemplate(input: {
    templateType?: 'DAILY_STANDARD' | 'SATURDAY_JACKPOT';
    productId?: string;
    slotCode?: string;
    label: string;
    prizeDescription?: string;
    prizeValueNgn?: number;
    ticketPriceNgn?: number;
    ticketQuota?: number;
    cutoffMinutesWat: number;
    scheduledMinutesWat: number;
    salesOpenMinutesWat?: number;
    salesOpenPreviousDay?: boolean;
    weekdays: number[];
    effectiveFrom?: string;
  }): Promise<AdminDrawTemplate> {
    return this.client.post('/admin/draw-templates', input);
  }

  async accountingPeriods(): Promise<{ currentMonth: string; periods: AdminAccountingPeriodRow[] }> {
    return this.client.get('/admin/accounting/periods');
  }

  async accountingPeriod(period: string): Promise<AdminAccountingPeriod> {
    return this.client.get(`/admin/accounting/periods/${encodeURIComponent(period)}`);
  }

  async proposePeriodClose(period: string): Promise<AdminAccountingPeriod> {
    return this.client.post(`/admin/accounting/periods/${encodeURIComponent(period)}/propose-close`, {});
  }

  async approvePeriodClose(period: string): Promise<AdminAccountingPeriod> {
    return this.client.post(`/admin/accounting/periods/${encodeURIComponent(period)}/approve-close`, {});
  }

  async rejectPeriodClose(period: string, reason: string): Promise<AdminAccountingPeriod> {
    return this.client.post(`/admin/accounting/periods/${encodeURIComponent(period)}/reject-close`, { reason });
  }

  async reopenPeriod(period: string, reason: string): Promise<AdminAccountingPeriod> {
    return this.client.post(`/admin/accounting/periods/${encodeURIComponent(period)}/reopen`, { reason });
  }

  async accountingJournal(period: string, view: 'summary' | 'detail'): Promise<Blob> {
    return this.client.getBlob(`/admin/accounting/periods/${encodeURIComponent(period)}/journal.csv`, { query: { view } });
  }

  async productPnl(period: string): Promise<AdminProductPnl> {
    return this.client.get(`/admin/accounting/periods/${encodeURIComponent(period)}/pnl`);
  }

  async glMappings(): Promise<{ mappings: AdminGlMapping[]; unmapped: number }> {
    return this.client.get('/admin/accounting/mappings');
  }

  async proposeGlMapping(internalKey: string, glCode: string, glName: string): Promise<{ mappings: AdminGlMapping[]; unmapped: number }> {
    return this.client.post(`/admin/accounting/mappings/${encodeURIComponent(internalKey)}`, { glCode, glName });
  }

  async approveGlMapping(internalKey: string): Promise<{ mappings: AdminGlMapping[]; unmapped: number }> {
    return this.client.post(`/admin/accounting/mappings/${encodeURIComponent(internalKey)}/approve`, {});
  }

  async rejectGlMapping(internalKey: string): Promise<{ mappings: AdminGlMapping[]; unmapped: number }> {
    return this.client.post(`/admin/accounting/mappings/${encodeURIComponent(internalKey)}/reject`, {});
  }

  async drawApprovals(): Promise<AdminDrawApprovals> {
    return this.client.get('/admin/draw-approvals');
  }

  async drawRelease(drawId: string): Promise<AdminDrawRelease> {
    return this.client.get(`/admin/draw-approvals/${encodeURIComponent(drawId)}`);
  }

  async drawReleaseReport(drawId: string): Promise<Blob> {
    return this.client.getBlob(`/admin/draw-approvals/${encodeURIComponent(drawId)}/report.csv`);
  }

  // Needs the approver's password and current two-factor code.
  async approveDrawRelease(drawId: string, password: string, mfaCode: string): Promise<AdminDrawRelease> {
    return this.client.post(`/admin/draw-approvals/${encodeURIComponent(drawId)}/approve`, { password, mfaCode });
  }

  async rejectDrawRelease(drawId: string, reason: string): Promise<AdminDrawRelease> {
    return this.client.post(`/admin/draw-approvals/${encodeURIComponent(drawId)}/reject`, { reason });
  }

  async recheckDrawRelease(drawId: string): Promise<AdminDrawRelease> {
    return this.client.post(`/admin/draw-approvals/${encodeURIComponent(drawId)}/recheck`, {});
  }

  async approveDrawSetup(drawId: string): Promise<{ drawId: string; setupApprovedAt: string }> {
    return this.client.post(`/admin/draw-approvals/${encodeURIComponent(drawId)}/setup/approve`, {});
  }

  async listProducts(): Promise<{ products: AdminProduct[] }> {
    return this.client.get('/admin/products');
  }

  async createProduct(input: AdminProductTerms & { code: string; kind: 'DAILY_STANDARD' | 'SATURDAY_JACKPOT' }): Promise<AdminProduct> {
    return this.client.post('/admin/products', input);
  }

  async proposeProductChange(productId: string, input: AdminProductTerms): Promise<AdminProduct> {
    return this.client.post(`/admin/products/${encodeURIComponent(productId)}/changes`, input);
  }

  async approveProduct(productId: string): Promise<AdminProduct & { updatedDraws: number }> {
    return this.client.post(`/admin/products/${encodeURIComponent(productId)}/approve`, {});
  }

  async rejectProduct(productId: string, note: string): Promise<AdminProduct> {
    return this.client.post(`/admin/products/${encodeURIComponent(productId)}/reject`, { note });
  }

  async setProductActive(productId: string, active: boolean): Promise<AdminProduct> {
    return this.client.patch(`/admin/products/${encodeURIComponent(productId)}/active`, { active });
  }

  async approveDrawTemplate(templateId: string): Promise<AdminDrawTemplate> {
    return this.client.post(`/admin/draw-templates/${encodeURIComponent(templateId)}/approve`, {});
  }

  async rejectDrawTemplate(templateId: string, note: string): Promise<AdminDrawTemplate> {
    return this.client.post(`/admin/draw-templates/${encodeURIComponent(templateId)}/reject`, { note });
  }
  
  async dailyReport(date: string): Promise<AdminDailyReport> {
    return this.client.get('/admin/compliance/reports/daily', { query: { date } });
  }

  async levyReport(fromDate: string, toDate: string): Promise<AdminLevyReport> {
    return this.client.get('/admin/compliance/reports/levy', {
      query: { fromDate, toDate },
    });
  }

  async whtSchedule(fromDate: string, toDate: string): Promise<AdminWhtSchedule> {
    return this.client.get('/admin/compliance/reports/wht', { query: { fromDate, toDate } });
  }

  async salesReport(fromDate: string, toDate: string): Promise<AdminSalesReport> {
    return this.client.get('/admin/compliance/reports/sales', { query: { fromDate, toDate } });
  }

  async financialReport(fromDate: string, toDate: string): Promise<AdminFinancialReport> {
    return this.client.get('/admin/compliance/reports/financial', { query: { fromDate, toDate } });
  }

  async agentPerformance(fromDate: string, toDate: string): Promise<AdminAgentPerformance> {
    return this.client.get('/admin/compliance/reports/agents', { query: { fromDate, toDate } });
  }

  async searchAudit(params?: {
    action?: string;
    actorType?: string;
    actorId?: string;
    resourceType?: string;
    resourceId?: string;
    severity?: string;
    fromDate?: string;
    toDate?: string;
    page?: number;
    pageSize?: number;
  }): Promise<AdminAuditSearch> {
    return this.client.get('/admin/compliance/audit', { query: { ...params } });
  }

  async listPayouts(params?: {
    status?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<AdminPayoutList> {
    return this.client.get('/admin/finance/payouts', { query: { ...params } });
  }

  async prizePayoutRails(): Promise<AdminPayoutRails> {
    return this.client.get('/admin/finance/payout-rails');
  }

  async initiatePrizePayout(
    claimId: string,
    provider:
      | 'MONNIFY'
      | 'FLUTTERWAVE'
      | 'PAYSTACK',
  ): Promise<AdminPayoutAttempt> {
    return this.client.post(
      `/admin/finance/payouts/${encodeURIComponent(
        claimId,
      )}/initiate`,
      {
        provider,
      },
    );
  }

  async refreshPrizePayout(
    claimId: string,
  ): Promise<AdminPayoutAttempt> {
    return this.client.post(
      `/admin/finance/payouts/${encodeURIComponent(
        claimId,
      )}/refresh`,
      {},
    );
  }

  async retryPrizePayout(
    claimId: string,
    provider:
      | 'MONNIFY'
      | 'FLUTTERWAVE'
      | 'PAYSTACK',
  ): Promise<AdminPayoutAttempt> {
    return this.client.post(
      `/admin/finance/payouts/${encodeURIComponent(
        claimId,
      )}/retry`,
      {
        provider,
      },
    );
  }

  async prizePayoutAttempts(
    claimId: string,
  ): Promise<{
    claimId: string;
    winnerTicketRef: string;
    attempts: AdminPayoutAttempt[];
  }> {
    return this.client.get(
      `/admin/finance/payouts/${encodeURIComponent(
        claimId,
      )}/attempts`,
    );
  }
  
  async seedRegistry(status?: string): Promise<{ seeds: AdminSeedRow[] }> {
    return this.client.get('/admin/draws/seeds/list', { query: { status } });
  }

  async jackpotOverview(): Promise<AdminJackpotOverview> {
    return this.client.get('/admin/dashboard/jackpot');
  }

  async searchTickets(q: string): Promise<{ tickets: AdminTicketSearchRow[] }> {
    return this.client.get('/admin/tickets/search', { query: { q } });
  }

  async listPayments(params?: {
    status?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<{ payments: AdminPaymentRow[] }> {
    return this.client.get('/admin/tickets/payments', { query: { ...params } });
  }

  async claimDetail(claimId: string): Promise<AdminClaimDetail> {
    return this.client.get(`/admin/compliance/claims/${encodeURIComponent(claimId)}`);
  }

    // Mints a replacement code and sends it to the winner. The code itself is
  // never returned — an admin who could read it could collect the prize.
  async reissueRedemptionCode(claimId: string): Promise<{
    claimId: string;
    reissued: boolean;
    reissueCount: number;
    sentTo: string;
  }> {
    return this.client.post(
      `/admin/compliance/claims/${encodeURIComponent(claimId)}/redemption/reissue`,
      {},
    );
  }

  // Authed binary fetch: <img src> can't carry the JWT, so we fetch the bytes
  // ourselves and hand the page a Blob to object-URL.
  async fetchClaimEvidence(claimId: string, kind: 'id-doc' | 'selfie'): Promise<Blob> {
    return this.client.getBlob(
      `/admin/compliance/claims/${encodeURIComponent(claimId)}/evidence/${kind}`,
    );
  }

  async listSettings(): Promise<{ settings: AdminSetting[] }> {
    return this.client.get('/admin/settings');
  }

  async updateSetting(key: string, value: string): Promise<AdminSetting> {
    return this.client.patch(`/admin/settings/${encodeURIComponent(key)}`, { value });
  }

  async listAdminUsers(): Promise<{ users: AdminUserRow[] }> {
    return this.client.get('/admin/users');
  }

  async adminUserDetail(adminUserId: string): Promise<AdminUserRow> {
    return this.client.get(`/admin/users/${encodeURIComponent(adminUserId)}`);
  }

  async createAdminUser(input: {
    email: string;
    fullName: string;
    role: string;
    tier: string;
    collectionPointId?: string;
  }): Promise<AdminUserRow & { temporaryPassword: string }> {
    return this.client.post('/admin/users', input);
  }

  async updateAdminUser(
    adminUserId: string,
    input: { role?: string; tier?: string; isActive?: boolean; collectionPointId?: string },
  ): Promise<AdminUserRow> {
    return this.client.patch(`/admin/users/${encodeURIComponent(adminUserId)}`, input);
  }

  async resetAdminPassword(
    adminUserId: string,
  ): Promise<{ adminUserId: string; temporaryPassword: string }> {
    return this.client.post(`/admin/users/${encodeURIComponent(adminUserId)}/reset-password`, {});
  }

  async listDisputes(params?: { status?: string; customerPhone?: string }): Promise<{ disputes: AdminDisputeRow[] }> {
    return this.client.get('/admin/disputes', { query: { ...params } });
  }

  async disputeDetail(disputeId: string): Promise<AdminDisputeDetail> {
    return this.client.get(`/admin/disputes/${encodeURIComponent(disputeId)}`);
  }

  async createDispute(input: {
    category: string;
    subject: string;
    customerPhone: string;
    ticketRef?: string;
    paymentTxnId?: string;
    claimId?: string;
    agentCode?: string;
  }): Promise<AdminDisputeDetail> {
    return this.client.post('/admin/disputes', input);
  }

  async addDisputeNote(disputeId: string, note: string): Promise<AdminDisputeDetail> {
    return this.client.post(`/admin/disputes/${encodeURIComponent(disputeId)}/notes`, { note });
  }

  async transitionDispute(disputeId: string, to: string, note?: string): Promise<AdminDisputeDetail> {
    return this.client.post(`/admin/disputes/${encodeURIComponent(disputeId)}/transition`, { to, note });
  }

  async onboardAgent(input: {
    fullName: string;
    phoneNumber: string;
    email: string;
    registeredStateCode: string;
    nin: string;
    bvn: string;
    idDocType: string;
    onboardingNote?: string;
  }): Promise<{ agentId: string; agentCode: string; status: string, terminalNumber: string | null }> {
    return this.client.post('/admin/agents/onboard', input);
  }

  async approveAgent(agentId: string): Promise<{ agentId: string; agentCode: string; status: string }> {
    return this.client.post(`/admin/agents/${encodeURIComponent(agentId)}/approve`, {});
  }

  async auditIntegrity(): Promise<AdminAuditIntegrity> {
    return this.client.get('/admin/compliance/audit/integrity');
  }

  async notifications(): Promise<AdminNotificationList> {
    return this.client.get('/admin/notifications');
  }

    async verifyRedemption(ticketRef: string, code: string): Promise<{
    claimId: string;
    winnerTicketRef: string;
    winnerPhone: string;
    claimType: 'PRODUCT' | 'CASH';
    prizeDescription: string;
    drawCode: string;
    grossPrizeValueNgn: number;
    whtAmountNgn: number;
    netPrizeValueNgn: number;
    collectionPoint: string | null;
    claimDeadlineAt: string;
    verified: boolean;
  }> {
    return this.client.post('/collection-point/verify', { ticketRef, code });
  }

  async confirmRedemption(ticketRef: string, code: string): Promise<{
    claimId: string;
    winnerTicketRef: string;
    netPrizeValueNgn: number;
    redeemed: boolean;
  }> {
    return this.client.post('/collection-point/confirm', { ticketRef, code });
  }

  async listCollectionPoints(includeInactive = false): Promise<{
    points: AdminCollectionPoint[];
  }> {
    return this.client.get('/admin/collection-points', {
      query: { includeInactive: includeInactive ? 'true' : undefined },
    });
  }

  async createCollectionPoint(input: {
    name: string;
    stateCode: string;
    address: string;
    contactPhone?: string;
    openingHours?: string;
  }): Promise<AdminCollectionPoint> {
    return this.client.post('/admin/collection-points', input);
  }

  async updateCollectionPoint(
    pointId: string,
    input: {
      name?: string;
      stateCode?: string;
      address?: string;
      contactPhone?: string;
      openingHours?: string;
      isActive?: boolean;
    },
  ): Promise<AdminCollectionPoint> {
    return this.client.patch(
      `/admin/collection-points/${encodeURIComponent(pointId)}`,
      input,
    );
  }

  async closeCollectionPoint(pointId: string): Promise<AdminCollectionPoint> {
    return this.updateCollectionPoint(pointId, { isActive: false });
  }
}

export interface AdminAgentMessage {
  broadcastId: string;
  title: string;
  body: string;
  stateCode: string | null;
  sentAt: string;
  agents: number;
  read: number;
}

