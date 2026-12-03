import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import type {
  AgentCbaWalletView, WalletFundingView, WalletLedgerTransaction, WalletView,
} from '@surewina/api-client';
import { api, authorized, SessionExpiredError } from '../api';
import { InAppCheckout } from '../checkout';
import { useAuth } from '../auth';
import { messageOf, naira } from '../format';
import { Chips, Field, Notice, Page, Pill, Section, layout } from '../layout';
import type { HomeStackProps } from '../routes';
import { colors } from '../theme';
import { ErrorText, PrimaryButton, TextButton, shared } from '../ui';
import {
  QUICK_TOP_UPS, fundingStatusLabel, humanizeKind, isBvn, lagosTime, parseWholeNaira, walletDelta,
} from '../wallet-logic';

const STATEMENT_PAGE = 15;

// The agent's wallet: balance, top-up by Monnify, the statement, and (for
// agents moved onto it) the bank-transfer Float with withdrawals.
export function WalletScreen({ navigation }: HomeStackProps<'Wallet'>) {
  const { expire } = useAuth();
  const [wallet, setWallet] = useState<WalletView | null>(null);
  const [float, setFloat] = useState<AgentCbaWalletView | null>(null);
  const [fundings, setFundings] = useState<WalletFundingView[]>([]);
  const [statement, setStatement] = useState<WalletLedgerTransaction[]>([]);
  const [statementTotal, setStatementTotal] = useState(0);
  const [statementPage, setStatementPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fail = useCallback((cause: unknown, fallback: string) => {
    if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
    setError(messageOf(cause, fallback));
  }, [expire]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [w, f, h] = await Promise.all([
        authorized(() => api.agents.wallet()),
        authorized(() => api.agents.walletFundingHistory(1, 5)),
        authorized(() => api.agents.walletHistory(1, STATEMENT_PAGE)),
      ]);
      setWallet(w);
      setFundings(f.fundings);
      setStatement(h.transactions);
      setStatementTotal(h.total);
      setStatementPage(1);
    } catch (cause) {
      fail(cause, 'Could not load your wallet. Check the connection and try again.');
    } finally {
      setLoading(false);
    }
    // Float is separate: most agents are not on it, and it must not block
    // the main wallet if the bank cannot be reached.
    try {
      setFloat(await authorized(() => api.cba.agentWallet()));
    } catch {
      setFloat(null);
    }
  }, [fail]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const moreStatement = async () => {
    try {
      const next = await authorized(() => api.agents.walletHistory(statementPage + 1, STATEMENT_PAGE));
      setStatement((prev) => [...prev, ...next.transactions]);
      setStatementPage(statementPage + 1);
      setStatementTotal(next.total);
    } catch (cause) {
      fail(cause, 'Could not load more of your statement.');
    }
  };

  return (
    <Page
      eyebrow="AGENT WALLET"
      title="Wallet"
      onBack={() => navigation.goBack()}
      backLabel="Home"
      refreshing={loading}
      onRefresh={() => { void load(); }}
    >
      {!wallet ? (
        <View style={styles.center}>
          {loading ? <ActivityIndicator color={colors.blue} /> : null}
          <ErrorText message={error} />
          {!loading ? <TextButton label="Try again" onPress={() => { void load(); }} /> : null}
        </View>
      ) : (
        <>
          <View style={styles.hero}>
            <Text style={styles.heroLabel}>AVAILABLE TO SELL</Text>
            <Text style={styles.heroAmount}>{naira(wallet.availableNgn)}</Text>
            {wallet.heldNgn > 0 ? (
              <Text style={styles.heroNote}>{naira(wallet.heldNgn)} set aside for sales in progress</Text>
            ) : (
              <Text style={styles.heroNote}>Each ticket you sell is paid from here, less your commission.</Text>
            )}
            {wallet.status !== 'ACTIVE' ? (
              <Text style={styles.heroWarn}>This wallet is {wallet.status.toLowerCase()}. Contact SureWina.</Text>
            ) : null}
          </View>
          <ErrorText message={error} />

          <TopUp onChanged={() => { void load(); }} />

          {float && float.state !== 'NONE' ? (
            <FloatSection
              view={float}
              onChanged={() => { void load(); }}
              onWithdraw={() => navigation.navigate('Withdraw')}
            />
          ) : null}

          {fundings.length > 0 ? (
            <Section title="Recent top-ups">
              <View style={shared.card}>
                {fundings.map((f, i) => {
                  const label = fundingStatusLabel(f.status);
                  return (
                    <View key={f.fundingId} style={[layout.row, i < fundings.length - 1 && layout.divider]}>
                      <View style={layout.rowMain}>
                        <Text style={layout.rowTitle}>{naira(f.amountNgn)}</Text>
                        <Text style={layout.rowMeta}>{f.gateway === 'MONNIFY' ? 'Monnify' : 'Flutterwave'} · {lagosTime(f.initiatedAt)}</Text>
                      </View>
                      <Pill text={label.text} tone={label.tone} />
                    </View>
                  );
                })}
              </View>
            </Section>
          ) : null}

          <Section title="Statement">
            <View style={shared.card}>
              {statement.length === 0 ? <Text style={layout.empty}>Nothing here yet.</Text> : null}
              {statement.map((t, i) => {
                const delta = walletDelta(t);
                return (
                  <View key={t.ledgerTxnId} style={[layout.row, i < statement.length - 1 && layout.divider]}>
                    <View style={layout.rowMain}>
                      <Text style={layout.rowTitle} numberOfLines={2}>{t.description ?? humanizeKind(t.kind)}</Text>
                      <Text style={layout.rowMeta}>{humanizeKind(t.kind)} · {lagosTime(t.occurredAt)}</Text>
                    </View>
                    <Text style={delta > 0 ? layout.amountIn : layout.amountOut}>
                      {delta === 0 ? 'Moved' : `${delta > 0 ? '+' : '−'}${naira(Math.abs(delta))}`}
                    </Text>
                  </View>
                );
              })}
            </View>
            {statement.length < statementTotal ? (
              <TextButton label="Load more" onPress={() => { void moreStatement(); }} />
            ) : null}
          </Section>
        </>
      )}
    </Page>
  );
}

// Top-up by card, transfer or USSD through Monnify's checkout, shown
// inside the app. When Monnify finishes, the page closes itself and the app
// checks the payment; the agent never leaves the app.
function TopUp({ onChanged }: { onChanged: () => void }) {
  const { expire } = useAuth();
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ reference: string; amountNgn: number; url: string } | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [status, setStatus] = useState<WalletFundingView | null>(null);
  const checking = useRef(false);

  const check = useCallback(async (reference: string) => {
    if (checking.current) return;
    checking.current = true;
    try {
      const result = await authorized(() => api.agents.walletFundingStatus(reference));
      setStatus(result);
      if (result.status === 'CREDITED' || result.status === 'FAILED') onChanged();
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      setError(messageOf(cause, 'Could not check the payment yet. Try again shortly.'));
    } finally {
      checking.current = false;
    }
  }, [expire, onChanged]);

  // Coming back from the browser: check straight away.
  useEffect(() => {
    if (!pending) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check(pending.reference);
    });
    return () => sub.remove();
  }, [pending, check]);

  // The server holds the limits (WALLET_FUNDING_MIN_NGN / _MAX_NGN) and
  // says so in plain words when an amount is outside them.
  const amountNgn = parseWholeNaira(amount);

  const start = async () => {
    if (!amountNgn || busy) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const funding = await authorized(() => api.agents.initiateWalletFunding({ gateway: 'MONNIFY', amountNgn }));
      setPending({ reference: funding.reference, amountNgn: funding.amountNgn, url: funding.authorizationUrl });
      setAmount('');
      setCheckoutOpen(true);
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      setError(messageOf(cause, 'Could not start the top-up. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const done = status && (status.status === 'CREDITED' || status.status === 'FAILED');

  return (
    <Section title="Top up">
      {pending && !done ? (
        <View style={[shared.card, styles.pendingCard]}>
          <Text style={layout.rowTitle}>Top-up of {naira(pending.amountNgn)}</Text>
          <Text style={layout.rowMeta}>
            {status?.status === 'REVIEW_REQUIRED'
              ? 'SureWina is checking this payment. It will be added once confirmed.'
              : 'Waiting for Monnify to confirm the payment. If you have paid, check again in a moment.'}
          </Text>
          <TextButton label="Check payment" onPress={() => { void check(pending.reference); }} />
          <TextButton label="Continue paying" onPress={() => setCheckoutOpen(true)} />
        </View>
      ) : null}
      {status?.status === 'CREDITED' ? <Notice tone="good" text={`${naira(status.amountNgn)} was added to your wallet.`} /> : null}
      {status?.status === 'FAILED' ? (
        <Notice tone="bad" text={status.failureReason ? `The payment failed: ${status.failureReason}` : 'The payment failed. Nothing was charged to your wallet.'} />
      ) : null}

      <Chips
        values={QUICK_TOP_UPS}
        selected={amountNgn}
        format={(v) => naira(v)}
        onSelect={(v) => setAmount(String(v))}
      />
      <Field
        label="Amount"
        value={amount}
        onChangeText={(t) => setAmount(t.replace(/\D/g, ''))}
        keyboardType="number-pad"
        placeholder="Other amount"
        maxLength={9}
        hint="Pay by card, bank transfer or USSD, right here in the app."
      />
      <ErrorText message={error} />
      <InAppCheckout
        url={checkoutOpen && pending ? pending.url : null}
        amountNgn={pending?.amountNgn ?? 0}
        onFinished={() => { setCheckoutOpen(false); if (pending) void check(pending.reference); }}
        onCancel={() => { setCheckoutOpen(false); if (pending) void check(pending.reference); }}
      />
      <PrimaryButton
        label={amountNgn ? `Top up ${naira(amountNgn)}` : 'Top up'}
        loading={busy}
        disabled={!amountNgn}
        onPress={() => { void start(); }}
      />
    </Section>
  );
}

// The bank-transfer wallet: Float pays for tickets, Earnings can be
// withdrawn. Only shown to agents who have been moved onto it.
function FloatSection({
  view, onChanged, onWithdraw,
}: {
  view: AgentCbaWalletView; onChanged: () => void; onWithdraw: () => void;
}) {
  const { expire } = useAuth();
  const [bvn, setBvn] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  if (view.state !== 'READY') {
    return (
      <Section title="Bank-transfer wallet">
        <Notice text="Your Float and Earnings accounts are being set up by SureWina. Keep selling from your wallet meanwhile." />
      </Section>
    );
  }

  const floatNgn = view.accounts.find((a) => a.purpose === 'FLOAT')?.availableNgn ?? 0;
  const earningsNgn = view.accounts.find((a) => a.purpose === 'EARNINGS')?.availableNgn ?? 0;

  const issue = async () => {
    if (!isBvn(bvn) || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await authorized(() => api.cba.agentFundingAccount(bvn));
      setBvn('');
      if (result.status === 'NOT_AVAILABLE') setError('Funding by bank transfer is not available yet.');
      onChanged();
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      setError(messageOf(cause, 'We could not issue your account number.'));
    } finally {
      setBusy(false);
    }
  };

  const copy = async (accountNumber: string) => {
    await Clipboard.setStringAsync(accountNumber);
    setCopied(accountNumber);
  };

  return (
    <Section title="Bank-transfer wallet">
      <View style={styles.floatCard}>
        {!view.available ? (
          <Text style={styles.floatNote}>Balances are temporarily unavailable. Your money is safe; try again shortly.</Text>
        ) : (
          <View style={styles.floatRow}>
            <View style={styles.floatCell}>
              <Text style={styles.floatLabel}>FLOAT</Text>
              <Text style={styles.floatAmount}>{naira(floatNgn)}</Text>
              <Text style={styles.floatNote}>Pays for tickets you sell</Text>
            </View>
            <View style={styles.floatCell}>
              <Text style={styles.floatLabel}>EARNINGS</Text>
              <Text style={styles.floatAmount}>{naira(earningsNgn)}</Text>
              <Text style={styles.floatNote}>Commission and repaid prizes</Text>
            </View>
          </View>
        )}
      </View>

      {view.funding.status === 'READY' && view.funding.accounts.length > 0 ? (
        <View style={shared.card}>
          <Text style={layout.rowMeta}>Send money from any bank app to fund your Float. It usually arrives within minutes.</Text>
          {view.funding.accounts.map((a) => (
            <View key={a.accountNumber} style={[layout.row, styles.accountRow]}>
              <View style={layout.rowMain}>
                <Text style={styles.accountNumber} selectable>{a.accountNumber}</Text>
                <Text style={layout.rowMeta}>{a.bankName} · {a.accountName}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => { void copy(a.accountNumber); }} style={styles.copy}>
                <Text style={styles.copyText}>{copied === a.accountNumber ? 'Copied' : 'Copy'}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : view.funding.status === 'BEING_SET_UP' ? (
        <Notice text="Your account number is being issued. Check back shortly." />
      ) : (
        <View style={[shared.card, styles.gap]}>
          <Text style={layout.rowTitle}>Get your own account number</Text>
          <Text style={layout.rowMeta}>Enter the BVN you gave when you were onboarded. It is checked and never stored.</Text>
          <Field
            label="Your BVN"
            value={bvn}
            onChangeText={(t) => setBvn(t.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={11}
            secureTextEntry
          />
          <ErrorText message={error} />
          <PrimaryButton label="Get account number" loading={busy} disabled={!isBvn(bvn)} onPress={() => { void issue(); }} />
        </View>
      )}

      <PrimaryButton label="Withdraw earnings" onPress={onWithdraw} />
    </Section>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: 30, gap: 8 },
  hero: { padding: 22, borderRadius: 22, backgroundColor: colors.blue, gap: 6 },
  heroLabel: { color: '#C8D8FF', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  heroAmount: { color: colors.white, fontSize: 34, fontWeight: '900', letterSpacing: -0.6 },
  heroNote: { color: '#E1EAFE', fontSize: 12, lineHeight: 18 },
  heroWarn: { color: colors.yellow, fontSize: 13, fontWeight: '800' },
  pendingCard: { gap: 6, borderColor: '#F3D77A', backgroundColor: '#FFF9DC' },
  floatCard: { padding: 18, borderRadius: 18, backgroundColor: colors.blueDark },
  floatRow: { flexDirection: 'row', gap: 12 },
  floatCell: { flex: 1, gap: 4 },
  floatLabel: { color: '#C8D8FF', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  floatAmount: { color: colors.white, fontSize: 22, fontWeight: '900' },
  floatNote: { color: '#D6E2FF', fontSize: 11, lineHeight: 16 },
  accountRow: { paddingBottom: 0 },
  accountNumber: { fontSize: 22, fontWeight: '900', letterSpacing: 1.5, color: colors.blueDark },
  copy: { borderRadius: 10, backgroundColor: '#E8EFFB', paddingHorizontal: 14, paddingVertical: 9 },
  copyText: { color: colors.blue, fontWeight: '800' },
  gap: { gap: 10 },
});
