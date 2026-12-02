import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api, authorized, SessionExpiredError } from '../api';
import { useAuth } from '../auth';
import { messageOf, naira } from '../format';
import { Icon } from '../icons';
import { Field, Notice, Page, layout } from '../layout';
import { printReceipts, printerReady } from '../printer';
import { buildPayoutReceipt, watStamp } from '../receipt';
import { classifySaleFailure } from '../sale';
import { TicketScanner } from '../scanner';
import { colors } from '../theme';
import { extractTicketRef } from '../ticket-ref';
import { ErrorText, PrimaryButton, TextButton, shared } from '../ui';

type Lookup = Awaited<ReturnType<typeof api.agents.prizeLookup>>;
type Paid = Awaited<ReturnType<typeof api.agents.prizeLogPayment>> & { prizeDescription: string | null };

// Paying a winner in cash: scan the ticket (or type it), check it is a
// winner the agent may pay, check the customer, pay, and SureWina
// reimburses the agent's wallet. Each prize can be paid once.
export function PayoutScreen() {
  const { agent, expire } = useAuth();
  const [scanning, setScanning] = useState(false);
  const [typed, setTyped] = useState('');
  const [looking, setLooking] = useState(false);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [checks, setChecks] = useState({ ticket: false, cash: false });
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState<Paid | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [printNote, setPrintNote] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const inFlight = useRef(false);

  const reset = useCallback(() => {
    setLookup(null);
    setPaid(null);
    setTyped('');
    setChecks({ ticket: false, cash: false });
    setError(null);
    setPrintNote(null);
  }, []);

  // Android back leaves the current ticket before leaving the tab.
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (paying) return true;
      if (lookup || paid) { reset(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [lookup, paid, paying, reset]));

  const find = useCallback(async (ticketRef: string) => {
    setLooking(true);
    setError(null);
    setLookup(null);
    setPaid(null);
    setChecks({ ticket: false, cash: false });
    try {
      setLookup(await authorized(() => api.agents.prizeLookup(ticketRef)));
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      setError(messageOf(cause, 'Could not check this ticket. Check the connection and try again.'));
    } finally {
      setLooking(false);
    }
  }, [expire]);

  const submitTyped = () => {
    const ref = extractTicketRef(typed);
    if (!ref) { setError('A ticket reference looks like SW-XXXX-XXXX.'); return; }
    void find(ref);
  };

  const printSlip = useCallback(async (p: Paid, copy: boolean) => {
    if (!agent) return;
    setPrinting(true);
    setPrintNote(null);
    try {
      await printReceipts([buildPayoutReceipt({
        ticketRef: p.ticketRef,
        amountNgn: p.amountNgn,
        reference: p.reference,
        paidAt: p.paidAt ?? new Date().toISOString(),
        agentCode: agent.agentCode,
        prizeDescription: p.prizeDescription,
        reprint: copy,
      })]);
      setPrintNote('Slip printed. Ask the customer to sign it and keep it with your records.');
    } catch (cause) {
      setPrintNote(messageOf(cause, 'Printing failed.'));
    } finally {
      setPrinting(false);
    }
  }, [agent]);

  const pay = async () => {
    if (!lookup?.agentPayable || inFlight.current) return;
    inFlight.current = true;
    setPaying(true);
    setError(null);
    try {
      const result = await authorized(() => api.agents.prizeLogPayment(lookup.ticketRef));
      const done = { ...result, prizeDescription: lookup.prizeDescription };
      setPaid(done);
      setLookup(null);
      if (await printerReady()) void printSlip(done, !!result.replayed);
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      if (classifySaleFailure(cause) === 'unconfirmed') {
        setError(
          'No clear answer from SureWina, so this payment is not confirmed. Do not hand over the cash yet. ' +
          'Tap "Confirm payment" again: if it already went through you will see it, and it is never paid twice.',
        );
      } else {
        setError(messageOf(cause, 'This prize could not be paid.'));
        void find(lookup.ticketRef);
      }
    } finally {
      inFlight.current = false;
      setPaying(false);
    }
  };

  if (!agent) return null;

  // ── Paid ──
  if (paid) {
    return (
      <Page eyebrow="PRIZE PAID" title={paid.replayed ? 'Already paid' : 'Prize paid'}>
        <View style={[shared.card, styles.paidCard]}>
          <Icon name="check-circle" size={44} color={colors.success} />
          <Text style={styles.paidAmount}>{naira(paid.amountNgn)}</Text>
          <Text style={layout.rowMeta}>Cash to the customer for {paid.ticketRef}</Text>
          {paid.paidAt ? <Text style={layout.rowMeta}>Paid {watStamp(paid.paidAt, true)}</Text> : null}
          <Text style={layout.rowMeta} selectable>{paid.reference}</Text>
        </View>
        {paid.replayed ? (
          <Notice text="You had already paid this prize. Nothing new was paid or credited; this is the earlier payment." />
        ) : paid.walletCreditedNgn > 0 ? (
          <Notice tone="good" text={`${naira(paid.walletCreditedNgn)} was credited back to your wallet. Balance: ${naira(paid.walletBalanceNgn)}.`} />
        ) : (
          <Notice text="Your reimbursement is on its way and will reach your Earnings shortly." />
        )}
        {printNote ? <Text style={styles.printNote}>{printNote}</Text> : null}
        <PrimaryButton label={printing ? 'Printing…' : 'Print payout slip'} loading={printing} onPress={() => { void printSlip(paid, true); }} />
        <TextButton label="Pay another prize" onPress={reset} />
      </Page>
    );
  }

  // ── Checked ticket ──
  if (lookup) {
    const winner = lookup.isWinner;
    const prize = lookup.netPrizeValueNgn ?? lookup.grossPrizeValueNgn;
    const ready = lookup.agentPayable && checks.ticket && checks.cash;
    return (
      <Page eyebrow="PAY OUT" title={lookup.ticketRef} onBack={reset} backLabel="Another ticket">
        <View style={[styles.verdict, lookup.agentPayable ? styles.verdictGood : winner && !lookup.alreadyPaid ? styles.verdictWait : styles.verdictBad]}>
          <Icon
            name={lookup.agentPayable ? 'trophy-outline' : lookup.alreadyPaid ? 'cash-check' : winner ? 'shield-alert-outline' : 'close-circle-outline'}
            size={34}
            color={colors.white}
          />
          <View style={styles.verdictText}>
            <Text style={styles.verdictTitle}>
              {lookup.agentPayable ? 'Winning ticket' : lookup.alreadyPaid ? 'Already paid' : winner ? 'Winner, but not payable here' : 'No prize'}
            </Text>
            <Text style={styles.verdictReason}>
              {lookup.agentPayable
                ? lookup.prizeDescription ?? 'Cash prize'
                : lookup.alreadyPaid && lookup.paidAt
                  ? `Paid ${watStamp(lookup.paidAt)}. It cannot be paid again.`
                  : lookup.drawStatus && lookup.drawStatus !== 'COMPLETED' && lookup.drawScheduledAt
                    ? `The draw is at ${watStamp(lookup.drawScheduledAt)}. Check again after it.`
                    : lookup.reason ?? ''}
            </Text>
          </View>
        </View>

        {lookup.agentPayable && prize !== null ? (
          <>
            <View style={styles.collect}>
              <Text style={styles.collectLabel}>PAY IN CASH</Text>
              <Text style={styles.collectAmount}>{naira(prize)}</Text>
              {lookup.grossPrizeValueNgn !== null && lookup.netPrizeValueNgn !== null && lookup.grossPrizeValueNgn !== lookup.netPrizeValueNgn ? (
                <Text style={layout.rowMeta}>Prize {naira(lookup.grossPrizeValueNgn)} less tax withheld</Text>
              ) : null}
            </View>
            <Text style={shared.sectionTitle}>Before you pay</Text>
            <Check
              label="I have the original ticket and the number matches"
              checked={checks.ticket}
              onToggle={() => setChecks((c) => ({ ...c, ticket: !c.ticket }))}
            />
            <Check
              label={`I am handing over ${naira(prize)} in cash now`}
              checked={checks.cash}
              onToggle={() => setChecks((c) => ({ ...c, cash: !c.cash }))}
            />
            <Text style={layout.rowMeta}>
              Keep the ticket. SureWina credits the prize back to your wallet as soon as you confirm.
            </Text>
            <ErrorText message={error} />
            <PrimaryButton
              label={`Confirm payment · ${naira(prize)}`}
              loading={paying}
              disabled={!ready}
              onPress={() => { void pay(); }}
            />
          </>
        ) : (
          <>
            {winner && !lookup.alreadyPaid ? (
              <Notice text={`Agents can pay prizes up to ${naira(lookup.agentPayableMaxNgn)}. Ask the customer to claim this one on the SureWina website or app.`} />
            ) : null}
            <ErrorText message={error} />
            <PrimaryButton label="Check another ticket" onPress={reset} />
          </>
        )}
      </Page>
    );
  }

  // ── Find the ticket ──
  return (
    <Page eyebrow="PAY OUT" title="Pay a winner">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Scan ticket QR code"
        onPress={() => { setError(null); setScanning(true); }}
        style={({ pressed }) => [styles.scan, pressed && styles.pressed]}
      >
        <Icon name="qrcode-scan" size={44} color={colors.blueDark} />
        <Text style={styles.scanTitle}>Scan ticket</Text>
        <Text style={styles.scanText}>Point the camera at the QR code on the ticket</Text>
      </Pressable>

      <Text style={styles.or}>or type the ticket number</Text>
      <Field
        label="Ticket number"
        value={typed}
        onChangeText={(t) => { setTyped(t.toUpperCase()); setError(null); }}
        placeholder="SW-XXXX-XXXX"
        autoCapitalize="characters"
        maxLength={16}
        onSubmitEditing={submitTyped}
        returnKeyType="search"
      />
      <ErrorText message={error} />
      {looking ? <ActivityIndicator color={colors.blue} /> : (
        <PrimaryButton label="Check ticket" disabled={!typed.trim()} onPress={submitTyped} />
      )}

      <TicketScanner
        visible={scanning}
        onClose={() => setScanning(false)}
        onResult={(ref) => { setScanning(false); void find(ref); }}
      />
    </Page>
  );
}

function Check({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={[styles.check, checked && styles.checkOn]}
    >
      <Icon name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'} size={26} color={checked ? colors.blue : colors.muted} />
      <Text style={styles.checkText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scan: {
    alignItems: 'center', gap: 8, paddingVertical: 34, borderRadius: 22,
    backgroundColor: colors.yellow,
  },
  pressed: { opacity: 0.85 },
  scanTitle: { fontSize: 22, fontWeight: '900', color: colors.blueDark },
  scanText: { fontSize: 13, color: colors.blueDark },
  or: { textAlign: 'center', color: colors.muted, fontSize: 13, marginVertical: 6 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: 18 },
  verdictGood: { backgroundColor: colors.success },
  verdictWait: { backgroundColor: colors.blue },
  verdictBad: { backgroundColor: '#5B6472' },
  verdictText: { flex: 1, gap: 4 },
  verdictTitle: { color: colors.white, fontSize: 19, fontWeight: '900' },
  verdictReason: { color: colors.white, fontSize: 13, lineHeight: 19 },
  collect: { padding: 18, borderRadius: 17, backgroundColor: '#FFF6D1', gap: 4 },
  collectLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1.4, color: colors.blueDark },
  collectAmount: { fontSize: 36, fontWeight: '900', color: colors.blueDark, letterSpacing: -1 },
  check: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white,
  },
  checkOn: { borderColor: colors.blue, backgroundColor: '#EEF3FD' },
  checkText: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.blueDark },
  paidCard: { alignItems: 'center', gap: 6, paddingVertical: 22 },
  paidAmount: { fontSize: 40, fontWeight: '900', color: colors.blueDark, letterSpacing: -1 },
  printNote: { fontSize: 13, lineHeight: 20, color: colors.muted },
});
