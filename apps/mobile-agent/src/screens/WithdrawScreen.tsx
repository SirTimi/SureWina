import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Crypto from 'expo-crypto';
import type { CbaWithdrawalView, WalletPinStatus, WithdrawalAccountView } from '@surewina/api-client';
import { api, authorized, SessionExpiredError } from '../api';
import { useAuth } from '../auth';
import { messageOf, naira } from '../format';
import { Field, Notice, Page, Pill, Section, layout } from '../layout';
import type { HomeStackProps } from '../routes';
import { classifySaleFailure } from '../sale';
import { colors } from '../theme';
import { ErrorText, PrimaryButton, TextButton, shared } from '../ui';
import { isPin, lagosTime, parseWholeNaira, withdrawalMessage, withdrawalStatusLabel } from '../wallet-logic';

// Withdraw Earnings to a bank account in the agent's own name, with the
// 4-digit withdrawal PIN.
export function WithdrawScreen({ navigation }: HomeStackProps<'Withdraw'>) {
  const { expire } = useAuth();
  const [accounts, setAccounts] = useState<WithdrawalAccountView[]>([]);
  const [history, setHistory] = useState<CbaWithdrawalView[]>([]);
  const [pin, setPin] = useState<WalletPinStatus | null>(null);
  const [withdrawableNgn, setWithdrawableNgn] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [accountId, setAccountId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ tone: 'good' | 'bad' | 'wait'; text: string } | null>(null);
  // One ID per withdrawal, reused on a retry after no answer, so the same
  // withdrawal is never made twice.
  const requestId = useRef<string>(Crypto.randomUUID());
  const inFlight = useRef(false);

  const fail = useCallback((cause: unknown, fallback: string) => {
    if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
    setError(messageOf(cause, fallback));
  }, [expire]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [a, w, p, cba] = await Promise.all([
        authorized(() => api.cba.agentWithdrawalAccounts()),
        authorized(() => api.cba.agentWithdrawals()),
        authorized(() => api.cba.agentPinStatus()),
        authorized(() => api.cba.agentWallet()),
      ]);
      setAccounts(a);
      setHistory(w);
      setPin(p);
      setWithdrawableNgn(cba.available ? cba.withdrawableNgn : null);
      setAccountId((current) => current ?? a.find((x) => x.usable)?.withdrawalAccountId ?? null);
    } catch (cause) {
      fail(cause, 'Could not load withdrawals. Check the connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [fail]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const usable = accounts.filter((a) => a.usable);
  const waiting = accounts.filter((a) => a.status === 'ACTIVE' && !a.usable);
  const amountNgn = parseWholeNaira(amount);
  const overLimit = amountNgn !== null && withdrawableNgn !== null && amountNgn > withdrawableNgn;
  const ready = !!accountId && !!amountNgn && !overLimit && isPin(pinInput);

  const submit = async () => {
    if (!ready || !accountId || !amountNgn || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setResult(null);
    try {
      const w = await authorized(() => api.cba.agentWithdraw({
        withdrawalAccountId: accountId,
        amountNgn,
        requestId: requestId.current,
        pin: pinInput,
      }));
      setResult({ tone: w.status === 'SUCCEEDED' || w.status === 'PAID' ? 'good' : w.status === 'FAILED' ? 'bad' : 'wait', text: withdrawalMessage(w.status) });
      setAmount('');
      requestId.current = Crypto.randomUUID();
      void load();
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      if (classifySaleFailure(cause) === 'refused') {
        // A clear no (wrong PIN, too much): nothing happened; a new try is new.
        requestId.current = Crypto.randomUUID();
        setResult({ tone: 'bad', text: messageOf(cause, 'Your withdrawal could not be made.') });
      } else {
        // No clear answer: keep the same ID so trying again cannot pay twice.
        setResult({
          tone: 'wait',
          text: 'No clear answer from SureWina. Check the list below before trying again; trying again with the same amount will not pay twice.',
        });
        void load();
      }
    } finally {
      setPinInput('');
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const remove = (a: WithdrawalAccountView) => {
    Alert.alert(
      'Remove this account?',
      `${a.bankName ?? a.bankCode} •••• ${a.accountLast4}`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await authorized(() => api.cba.agentRemoveWithdrawalAccount(a.withdrawalAccountId));
                if (accountId === a.withdrawalAccountId) setAccountId(null);
                void load();
              } catch (cause) {
                fail(cause, 'Could not remove the account.');
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <Page
      eyebrow="EARNINGS"
      title="Withdraw"
      onBack={() => navigation.goBack()}
      backLabel="Wallet"
      refreshing={loading}
      onRefresh={() => { void load(); }}
    >
      {pin === null ? (
        <View style={styles.center}>
          {loading ? <ActivityIndicator color={colors.blue} /> : null}
          <ErrorText message={error} />
        </View>
      ) : !pin.set ? (
        <>
          <Notice text="Set a 4-digit withdrawal PIN first. You need it to withdraw and to add a bank account." />
          <PrimaryButton label="Set withdrawal PIN" onPress={() => navigation.navigate('WithdrawalPin')} />
        </>
      ) : (
        <>
          <View style={styles.available}>
            <Text style={styles.availableLabel}>YOU CAN WITHDRAW</Text>
            <Text style={styles.availableAmount}>{withdrawableNgn === null ? '—' : naira(withdrawableNgn)}</Text>
            {withdrawableNgn === null ? <Text style={styles.availableNote}>Balance unavailable right now. Try again shortly.</Text> : null}
          </View>
          {pin.lockedUntil ? (
            <Notice tone="bad" text={`Too many wrong PINs. Withdrawals are locked until ${lagosTime(pin.lockedUntil)}.`} />
          ) : null}
          <ErrorText message={error} />

          <Section title="To">
            {usable.length === 0 ? (
              <Notice text="Add a bank account in your own name to withdraw. New accounts can be used after a short waiting period, for your security." />
            ) : (
              <View style={shared.card}>
                {usable.map((a, i) => (
                  <Pressable
                    key={a.withdrawalAccountId}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: accountId === a.withdrawalAccountId }}
                    onPress={() => setAccountId(a.withdrawalAccountId)}
                    style={[layout.row, i < usable.length - 1 && layout.divider]}
                  >
                    <View style={[styles.radio, accountId === a.withdrawalAccountId && styles.radioOn]} />
                    <View style={layout.rowMain}>
                      <Text style={layout.rowTitle}>{a.bankName ?? a.bankCode} •••• {a.accountLast4}</Text>
                      {a.accountName ? <Text style={layout.rowMeta}>{a.accountName}</Text> : null}
                    </View>
                    <TextButton label="Remove" danger onPress={() => remove(a)} />
                  </Pressable>
                ))}
              </View>
            )}
            {waiting.map((a) => (
              <Text key={a.withdrawalAccountId} style={layout.rowMeta}>
                {a.bankName ?? a.bankCode} •••• {a.accountLast4}: usable from {a.usableFrom ? lagosTime(a.usableFrom) : 'soon'}.
              </Text>
            ))}
            <TextButton label="+ Add bank account" onPress={() => navigation.navigate('AddBankAccount')} />
          </Section>

          {usable.length > 0 ? (
            <Section title="Amount">
              <Field
                label="Amount"
                value={amount}
                onChangeText={(t) => setAmount(t.replace(/\D/g, ''))}
                keyboardType="number-pad"
                placeholder="5000"
                maxLength={9}
                error={overLimit}
                hint={overLimit ? 'That is more than you can withdraw.' : undefined}
              />
              <Field
                label="Withdrawal PIN"
                value={pinInput}
                onChangeText={(t) => setPinInput(t.replace(/\D/g, ''))}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={4}
              />
              {result ? <Notice tone={result.tone} text={result.text} /> : null}
              <PrimaryButton
                label={amountNgn ? `Withdraw ${naira(amountNgn)}` : 'Withdraw'}
                loading={submitting}
                disabled={!ready || !!pin.lockedUntil}
                onPress={() => { void submit(); }}
              />
              <TextButton label="Change or reset PIN" onPress={() => navigation.navigate('WithdrawalPin')} />
            </Section>
          ) : null}

          {history.length > 0 ? (
            <Section title="Recent withdrawals">
              <View style={shared.card}>
                {history.slice(0, 10).map((w, i, list) => {
                  const label = withdrawalStatusLabel(w.status);
                  return (
                    <View key={w.withdrawalId} style={[layout.row, i < list.length - 1 && layout.divider]}>
                      <View style={layout.rowMain}>
                        <Text style={layout.rowTitle}>{naira(w.amountNgn)}</Text>
                        <Text style={layout.rowMeta}>•••• {w.accountLast4} · {lagosTime(w.createdAt)}</Text>
                        {w.failureReason ? <Text style={layout.rowMeta}>{w.failureReason}</Text> : null}
                      </View>
                      <Pill text={label.text} tone={label.tone} />
                    </View>
                  );
                })}
              </View>
            </Section>
          ) : null}
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: 30, gap: 8 },
  available: { padding: 20, borderRadius: 20, backgroundColor: colors.blueDark, gap: 4 },
  availableLabel: { color: '#C8D8FF', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  availableAmount: { color: colors.white, fontSize: 30, fontWeight: '900' },
  availableNote: { color: '#D6E2FF', fontSize: 12 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border },
  radioOn: { borderColor: colors.blue, backgroundColor: colors.blue },
});
