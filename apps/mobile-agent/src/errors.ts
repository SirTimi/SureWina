// Every error shown to an agent passes through here, so a technical message
// from the server or the network never reaches the screen. Known messages
// are rewritten in plain words; anything still technical falls back to the
// screen's own friendly message.

type Rule = [RegExp, string];

// Messages from the SureWina server, rewritten for an agent at the counter.
const KNOWN: Rule[] = [
  // Signing in
  [/OTP challenge expired or not found/i, 'That code has expired. Ask for a new code and try again.'],
  [/^Invalid OTP$/i, 'That code is not right. Check the SMS and try again.'],
  [/Too many OTP attempts/i, 'Too many wrong codes. Wait a few minutes, then ask for a new code.'],
  [/Enter your registered phone number/i, 'Enter the phone number SureWina registered you with.'],
  [/not allowed to sign in|Agent not found/i, 'This phone number cannot sign in as an agent. Contact SureWina support.'],
  [/session has been revoked|Refresh session expired|Invalid or expired (refresh )?token|Invalid refresh|Missing (bearer|refresh) token|Invalid (refresh )?token type/i,
    'You have been signed out. Please sign in again.'],
  [/Agent account is not active/i, 'Your agent account is not active right now. Contact SureWina support.'],

  // Selling
  [/Draw is not open for ticket sales/i, 'Sales for this draw have closed. Pick another draw.'],
  [/Insufficient wallet balance/i, 'Not enough money in your wallet for this sale. Top up your wallet first.'],
  [/Draw not found/i, 'This draw is no longer available. Pick another draw.'],
  [/Sale not found/i, 'This sale could not be found. Pull down to refresh your sales.'],
  [/This sale ID belongs to another sale/i, 'Something went wrong with this sale. Start a new sale.'],

  // Paying prizes
  [/Ticket not found/i, 'No ticket with that number. Check the number on the ticket and try again.'],
  [/No claim found for this ticket|Claim not found/i, 'There is no prize to pay on this ticket.'],
  [/Prize exceeds the agent-payable limit/i, 'This prize is too big for an agent to pay. The customer should claim it on the SureWina website or app.'],
  [/can no longer be paid by an agent/i, 'This prize can no longer be paid here. It may already be paid or being claimed another way.'],
  [/values do not balance/i, 'This prize needs a check by SureWina before it can be paid. Contact SureWina support.'],

  // Wallet, PIN and withdrawals
  [/A BVN must be exactly 11 digits/i, 'A BVN is 11 digits. Check it and try again.'],
  [/A PIN must be exactly 4 digits/i, 'Your PIN must be 4 digits.'],
  [/Choose a PIN that is harder to guess/i, 'That PIN is too easy to guess (like 1234 or 0000). Choose another.'],
  [/That BVN does not match/i, 'That BVN does not match your account. Use the BVN you gave when you were registered.'],
  [/Set a withdrawal PIN first|No withdrawal PIN is set/i, 'Set your withdrawal PIN first.'],
  [/withdrawal PIN is already set/i, 'You already have a withdrawal PIN. Use "Change PIN" instead.'],
  [/Invalid bank code/i, 'Choose your bank from the list.'],
  [/account has not been verified|failed verification/i, 'This bank account could not be confirmed in your name. Check the number and bank.'],
  [/account is already saved/i, 'This bank account is already saved.'],
  [/Withdrawal account not found/i, 'That bank account is no longer saved. Choose another.'],
  [/wallet is not ready for withdrawals|cannot make withdrawals|cannot save withdrawal accounts|wallet account is not active|^Wallet is \w+$/i,
    'Withdrawals are not available on your wallet right now. Contact SureWina support.'],
  [/CBA (withdrawal )?tenant|must be configured/i, 'This service is not available yet. Try again later.'],
  [/^Remittance/i, 'This settlement cannot be changed now. Pull down to refresh.'],
  [/Nothing to settle/i, 'There is nothing to settle for that day.'],
];

// Validation messages (from the server's field checks).
const FIELDS: Rule[] = [
  [/customerPhone/i, "The customer's phone number is not right. Use a number like 08031234567."],
  [/amountNgn|amount/i, 'Enter the amount in whole naira.'],
  [/quantity/i, 'Choose between 1 and 50 tickets.'],
  [/ticketRef/i, 'A ticket number looks like SW-XXXX-XXXX.'],
  [/accountNumber/i, 'An account number is 10 digits.'],
  [/phone/i, 'Check the phone number and try again.'],
];

// Signs that a message was written for developers, not people.
const TECHNICAL = /exception|prisma|\bP\d{4}\b|ECONN|ETIMEDOUT|ENOTFOUND|socket|JSON|SyntaxError|TypeError|undefined|null|\bSQL\b|stack|tenant|\$\{|Cannot (GET|POST|PUT|DELETE)|Internal server error|Forbidden resource|Unauthorized|Bad Request|must be (a|an) |should not be|E\.164|\bUUID\b|\bdto\b/i;

export function friendlyError(error: unknown, fallback: string): string {
  const status = typeof (error as { status?: unknown })?.status === 'number' ? (error as { status: number }).status : null;
  const raw = error instanceof Error ? error.message.trim() : typeof error === 'string' ? error.trim() : '';

  // No answer at all.
  if (status === 0 || /network request failed|failed to fetch|network error/i.test(raw)) {
    if (/timed out|timeout/i.test(raw)) {
      return 'SureWina is taking too long to answer. Check the internet connection and try again.';
    }
    if (/cancel/i.test(raw)) return fallback;
    return 'No internet connection. Check the terminal\'s data or Wi-Fi and try again.';
  }
  if (status === 429 || /too many requests|ThrottlerException/i.test(raw)) {
    return 'Too many tries in a short time. Wait a minute and try again.';
  }
  if (status !== null && status >= 500) {
    return 'SureWina is having a problem right now. Try again in a few minutes.';
  }

  for (const [pattern, text] of KNOWN) if (pattern.test(raw)) return text;

  // Field checks come as "<field> must be ..." (one or several, joined).
  if (status === 400 && /must|should|valid/i.test(raw)) {
    for (const [pattern, text] of FIELDS) if (pattern.test(raw)) return text;
    return 'Some details are not right. Check them and try again.';
  }

  if (!raw || TECHNICAL.test(raw)) {
    if (status === 401) return 'You have been signed out. Please sign in again.';
    if (status === 403) return 'Your account cannot do this. Contact SureWina support.';
    if (status === 404) return 'That could not be found. Pull down to refresh and try again.';
    return fallback;
  }

  // Our own messages, already written for people.
  return raw;
}
