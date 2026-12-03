import type {
  GetAgentMeResponse,
  RequestAgentOtpRequest,
  RequestAgentOtpResponse,
  VerifyAgentOtpRequest,
  VerifyAgentOtpResponse,
  DrawPublic,
} from '@surewina/types';
import type { ApiClient } from '../client.js';
import type {
  InitiateWalletFundingRequest,
  InitiateWalletFundingResponse,
  WalletFundingHistoryResponse,
  WalletFundingView,
  WalletHistoryResponse,
  WalletView,
} from './wallet.js';

type PeriodAgg = { grossSalesNgn: number; ticketsSold: number; saleCount: number };

export interface AgentSalePrint {
  saleReference: string;
  terminal: string;
  drawNumber: string;
  drawType: 'DAILY_STANDARD' | 'SATURDAY_JACKPOT';
  drawName: string;
  drawShortCode: string;
  productName: string | null;
  ticketLabel: string | null;
  scheduledAt: string;
  cutoffAt: string;
  soldAt: string;
  ticketPriceNgn: number;
  amountNgn: number;
  tickets: string[];
}

// One agent's immutable record for one closed day. Mirrors
// AgentRemittanceService.toView — keep the two in step.
export interface AgentNotificationView {
  notificationId: string;
  // TOP_UP, RESULTS, MESSAGE, WITHDRAWAL
  kind: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  read: boolean;
  createdAt: string;
}

export interface AgentDailyRecord {
  remittanceId: string;
  periodDate: string;
  ticketCount: number;
  standardTicketCount: number;
  jackpotTicketCount: number;
  grossSalesNgn: number;
  standardSalesNgn: number;
  jackpotSalesNgn: number;
  commissionNgn: number;
  winningsPaidOutNgn: number;
  amountDueNgn: number;
  status: string;
  bankTransferRef: string | null;
}

export class AgentsModule {
  constructor(private readonly client: ApiClient) {}

  async requestOtp(req: RequestAgentOtpRequest): Promise<RequestAgentOtpResponse> {
    return this.client.post<RequestAgentOtpResponse>(
      '/agents/auth/otp/request',
      { phoneE164: req.phoneE164 },
      { skipAuth: true },
    );
  }

  async verifyOtp(req: VerifyAgentOtpRequest): Promise<VerifyAgentOtpResponse> {
    return this.client.post<VerifyAgentOtpResponse>(
      '/agents/auth/otp/verify',
      { challengeId: req.challengeId, otp: req.otp },
      { skipAuth: true },
    );
  }

  async getMe(): Promise<GetAgentMeResponse> {
    const res = await this.client.get<any>('/agents/auth/me');
    return (res.agent ? res : {agent: res }) as GetAgentMeResponse;
  }

  async refresh(refreshToken: string): Promise<VerifyAgentOtpResponse> {
    return this.client.post<VerifyAgentOtpResponse>(
      '/agents/auth/refresh', { refreshToken }, { skipAuth: true },
    );
  }

  async signOut(refreshToken?: string): Promise<void> {
    await this.client.post('/agents/auth/sign-out', { refreshToken });
  }

  // Agent app: this device's push token, the inbox, and kiosk unlock.
  async registerDevice(input: { pushToken: string; platform: 'android' | 'ios'; appVersion?: string }): Promise<{ registered: boolean }> {
    return this.client.post('/agent/devices', input);
  }

  async removeDevice(pushToken: string): Promise<{ removed: boolean }> {
    return this.client.post('/agent/devices/remove', { pushToken });
  }

  async notifications(page = 1, pageSize = 20): Promise<{
    notifications: AgentNotificationView[];
    total: number; unread: number; page: number; pageSize: number;
  }> {
    return this.client.get('/agent/notifications', { query: { page, pageSize } });
  }

  async unreadNotifications(): Promise<{ unread: number }> {
    return this.client.get('/agent/notifications/unread');
  }

  async markNotificationsRead(ids: string[] | 'all'): Promise<{ updated: number }> {
    return this.client.post('/agent/notifications/read', ids === 'all' ? { all: true } : { ids });
  }

  async reportAppError(input: { message: string; stack?: string; appVersion?: string; updateId?: string; fatal?: boolean }): Promise<void> {
    await this.client.post('/agent/app-errors', input);
  }

  async kioskUnlock(pin: string, terminal?: string): Promise<{ unlocked: boolean; minutes: number; until: string }> {
    return this.client.post('/agent/kiosk/unlock', { pin, ...(terminal ? { terminal } : {}) });
  }

  async dashboard(): Promise<{
    agent: {
      agentCode: string; fullName: string; tier: string;
      commissionRate: number; status: string;
    };
    today: {
      grossSalesNgn: number; ticketsSold: number; saleCount: number;
      commissionNgn: number; winningsPaidOutNgn: number;
    };
    selling: { isOpen: boolean; closesAt: string | null };
    wallet: { availableNgn: number };
    legacyRemittance: {
      totalOwedNgn: number;
      openCount: number;
      oldest: {
        periodDate: string; amountDueNgn: number; status: string;
        deadlineAt: string; overdue: boolean;
      } | null;
    };
  }> {
    return this.client.get('/agent/dashboard');
  }

  async sales(page = 1, pageSize = 20): Promise<{
    sales: { saleReference: string; amountNgn: number; ticketCount: number; buyerPhone: string; soldAt: string | null }[];
    total: number; page: number; pageSize: number;
  }> {
    return this.client.get('/agent/sales', { query: { page, pageSize } });
  }

  async performance(): Promise<{
    today: PeriodAgg; week: PeriodAgg; month: PeriodAgg; allTime: PeriodAgg;
  }> {
    return this.client.get('/agent/performance');
  }

  // The public list of open draws (one per product per slot, plus jackpots).
  // With the agent's state: only that state's draws (and national ones).
  async activeDraws(stateCode?: string): Promise<{ draws: DrawPublic[] }> {
    return this.client.get('/draws/active', { skipAuth: true, query: stateCode ? { state: stateCode } : undefined });
  }

  async sell(input: {
    drawCode: string;
    quantity: number;
    stateOfPlayCode: string;
    customerPhone?: string;
    // Made once per sale on the device and resent on every retry of it:
    // a retry of a sale that already went through returns that sale.
    clientSaleId?: string;
  }): Promise<{
    saleReference: string; drawCode: string; quantity: number;
    amountNgn: number; commissionNgn: number; walletChargeNgn: number;
    ticketRefs: string[]; customerNotified: boolean; soldAt: string;
    // True when this is an earlier sale returned again (nothing new sold).
    replayed?: boolean;
  }> {
    return this.client.post('/agent/tickets/sell', {
      drawCode: input.drawCode,
      quantity: input.quantity,
      stateOfPlayCode: input.stateOfPlayCode,
      ...(input.customerPhone ? { customerPhone: input.customerPhone } : {}),
      ...(input.clientSaleId ? { clientSaleId: input.clientSaleId } : {}),
    });
  }

  async remittanceCurrent(): Promise<{
    totalOwedNgn: number;
    walletBalanceNgn: number;
    remittances: AgentDailyRecord[];
  }> {
    return this.client.get('/agent/remittance/current');
  }

  async remittanceHistory(page = 1, pageSize = 20): Promise<{
    remittances: AgentDailyRecord[];
    total: number; page: number; pageSize: number;
  }> {
    return this.client.get('/agent/remittance/history', { query: { page, pageSize } });
  }

  async confirmRemittance(remittanceId: string, bankTransferRef: string): Promise<{
    remittanceId: string; status: string; bankTransferRef: string | null;
  }> {
    return this.client.post(
      `/agent/remittance/${encodeURIComponent(remittanceId)}/confirm-payment`,
      { bankTransferRef },
    );
  }

  async settleFromWallet(remittanceId: string): Promise<AgentDailyRecord> {
    return this.client.post(
      `/agent/remittance/${encodeURIComponent(remittanceId)}/settle-from-wallet`,
      {},
    );
  }

  // Same six figures per day as AgentDailyRecord, minus the remittance id and
  // with the status renamed — kept as its own shape rather than forcing both
  // endpoints into one type with optional fields.
  async commissionSummary(): Promise<{
    totalEarnedNgn: number;
    periods: {
      periodDate: string;
      ticketCount: number;
      standardTicketCount: number;
      jackpotTicketCount: number;
      grossSalesNgn: number;
      standardSalesNgn: number;
      jackpotSalesNgn: number;
      commissionNgn: number;
      winningsPaidOutNgn: number;
      amountDueNgn: number;
      remittanceStatus: string;
    }[];
  }> {
    return this.client.get('/agent/commission/summary');
  }

  async prizeLookup(ticketRef: string): Promise<{
    ticketRef: string;
    isWinner: boolean;
    prizeDescription: string | null;
    grossPrizeValueNgn: number | null;
    netPrizeValueNgn: number | null;
    claimStatus: string | null;
    agentPayableMaxNgn: number;
    agentPayable: boolean;
    alreadyPaid?: boolean;
    paidAt?: string | null;
    drawStatus?: string;
    drawScheduledAt?: string;
    reason: string | null;
  }> {
    return this.client.post('/agent/prizes/lookup', { ticketRef });
  }

  async prizeLogPayment(ticketRef: string): Promise<{
    paid: boolean;
    reference: string;
    ticketRef: string;
    amountNgn: number;
    walletCreditedNgn: number;
    walletBalanceNgn: number;
    paidAt?: string | null;
    // True when this agent had already paid it: the earlier payment,
    // returned again; nothing new was paid or credited.
    replayed?: boolean;
  }> {
    return this.client.post('/agent/prizes/log-payment', { ticketRef });
  }

  async saleForPrint(reference: string): Promise<AgentSalePrint> {
    return this.client.get(`/agent/tickets/sale/${encodeURIComponent(reference)}`);
  }

  async wallet(): Promise<WalletView> {
    return this.client.get<WalletView>('/agent/wallet');
  }

  async walletHistory(page = 1, pageSize = 20): Promise<WalletHistoryResponse> {
    return this.client.get<WalletHistoryResponse>('/agent/wallet/history', {
      query: { page, pageSize },
    });
  }

  async initiateWalletFunding(
    input: InitiateWalletFundingRequest,
  ): Promise<InitiateWalletFundingResponse> {
    return this.client.post<InitiateWalletFundingResponse>(
      '/agent/wallet/funding/initiate',
      input,
    );
  }

  async walletFundingStatus(
    reference: string,
    transactionId?: string,
  ): Promise<WalletFundingView> {
    return this.client.get<WalletFundingView>('/agent/wallet/funding/status', {
      query: { reference, transactionId },
    });
  }

  async walletFundingHistory(
    page = 1,
    pageSize = 20,
  ): Promise<WalletFundingHistoryResponse> {
    return this.client.get<WalletFundingHistoryResponse>(
      '/agent/wallet/funding/history',
      {
        query: { page, pageSize },
      },
    );
  }
}
