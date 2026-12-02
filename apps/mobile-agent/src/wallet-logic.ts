import type { CbaWithdrawalStatus, WalletFundingStatus, WalletLedgerTransaction } from '@surewina/api-client';

// Wallet rules shared by the wallet screens, free of React Native so they
// can be tested. Mirrors the agent web app.

export const QUICK_TOP_UPS = [5000, 10000, 20000, 50000] as const;

// What one statement line did to this wallet: credits in, debits out.
// Moves between the wallet's own accounts (available to held) net to 0.
export function walletDelta(txn: Pick<WalletLedgerTransaction, 'entries'>): number {
  return txn.entries
    .filter((e) => e.belongsToWallet)
    .reduce((sum, e) => sum + (e.side === 'CREDIT' ? e.amountNgn : -e.amountNgn), 0);
}

export function humanizeKind(kind: string): string {
  return kind
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

// A whole-naira amount typed by the agent, or null when it is not one.
export function parseWholeNaira(input: string): number | null {
  const digits = input.replace(/[\s,₦]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function isPin(value: string): boolean {
  return /^\d{4}$/.test(value);
}

export function isBvn(value: string): boolean {
  return /^\d{11}$/.test(value);
}

export function isAccountNumber(value: string): boolean {
  return /^\d{10}$/.test(value);
}

export function fundingStatusLabel(status: WalletFundingStatus): { text: string; tone: 'good' | 'bad' | 'wait' } {
  switch (status) {
    case 'CREDITED': return { text: 'Added', tone: 'good' };
    case 'FAILED': return { text: 'Failed', tone: 'bad' };
    case 'REVIEW_REQUIRED': return { text: 'Being checked', tone: 'wait' };
    default: return { text: 'Waiting for payment', tone: 'wait' };
  }
}

export function withdrawalMessage(status: CbaWithdrawalStatus): string {
  switch (status) {
    case 'SUCCEEDED':
    case 'PAID':
      return 'Done. The money has been sent to your bank.';
    case 'AWAITING_APPROVAL':
      return 'Your withdrawal is with SureWina for a quick check. The amount is set aside meanwhile.';
    case 'RESTORED':
      return 'Your bank could not receive it, so the money is back in your Earnings.';
    case 'FAILED':
      return 'The withdrawal did not go through. Nothing left your Earnings.';
    case 'REVIEW_REQUIRED':
      return 'SureWina is checking this withdrawal. The amount is set aside meanwhile.';
    default:
      return 'Your withdrawal is on its way. It usually arrives within minutes.';
  }
}

export function withdrawalStatusLabel(status: CbaWithdrawalStatus): { text: string; tone: 'good' | 'bad' | 'wait' } {
  switch (status) {
    case 'SUCCEEDED':
    case 'PAID': return { text: 'Paid', tone: 'good' };
    case 'FAILED': return { text: 'Failed', tone: 'bad' };
    case 'RESTORED': return { text: 'Returned', tone: 'bad' };
    case 'AWAITING_APPROVAL':
    case 'REVIEW_REQUIRED': return { text: 'Being checked', tone: 'wait' };
    default: return { text: 'On its way', tone: 'wait' };
  }
}

// Lagos time (WAT), e.g. "03 Dec, 14:05".
export function lagosTime(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 60 * 60 * 1000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())} ${months[d.getUTCMonth()]}, ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}
