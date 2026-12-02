import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, BackHandler, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Crypto from 'expo-crypto';
import type { DrawPublic } from '@surewina/types';
import { api, authorized, SessionExpiredError } from '../api';
import { useAuth } from '../auth';
import { Icon } from '../icons';
import { messageOf, naira } from '../format';
import { normalizeNigerianPhone } from '../phone';
import { ReceiptActions } from '../receipt-actions';
import { clearPendingSale, readPendingSale, savePendingSale, type PendingSale } from '../pending-sale';
import {
  MAX_TICKETS, QUICK_QUANTITIES, clampQuantity, classifySaleFailure, formatDrawTime, saleTotals,
} from '../sale';
import { colors } from '../theme';
import { ErrorText, PrimaryButton, TextButton, shared } from '../ui';

type Step = 'pick' | 'details' | 'confirm' | 'done';
type SaleResult = Awaited<ReturnType<typeof api.agents.sell>> & { drawLabel: string; customerPhone: string | null };

const KEEP_AWAKE_TAG = 'surewina-sell';

function drawLabel(d: DrawPublic): string {
  return d.productName ? d.drawName : d.drawType === 'SATURDAY_JACKPOT' ? 'Sure Jackpot' : "Today's draw";
}

// Selling a ticket: pick the game, how many and the customer's phone, take
// the cash, confirm. The screen stays on while this tab is open.
export function SellScreen() {
  const { agent, expire } = useAuth();
  const [step, setStep] = useState<Step>('pick');
  const [draws, setDraws] = useState<DrawPublic[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [draw, setDraw] = useState<DrawPublic | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [phoneInput, setPhoneInput] = useState('');
  const [walletNgn, setWalletNgn] = useState<number | null>(null);
  const [pending, setPending] = useState<PendingSale | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SaleResult | null>(null);
  // Set synchronously, so a double tap cannot send two sales before the
  // button has re-rendered as busy.
  const inFlight = useRef(false);

  const handleError = useCallback((cause: unknown, fallback: string) => {
    if (cause instanceof SessionExpiredError) {
      expire(cause.message);
      return;
    }
    setError(messageOf(cause, fallback));
  }, [expire]);

  const loadDraws = useCallback(async () => {
    if (!agent) return;
    setLoading(true);
    setError(null);
    try {
      const [open, stillPending] = await Promise.all([
        api.agents.activeDraws(agent.registeredStateCode),
        readPendingSale(),
      ]);
      setDraws(open.draws);
      setPending(stillPending);
    } catch (cause) {
      handleError(cause, 'Could not load the open draws. Check the connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [agent, handleError]);

  const loadWallet = useCallback(async () => {
    setWalletNgn(null);
    try {
      const wallet = await authorized(() => api.agents.wallet());
      setWalletNgn(wallet.availableNgn);
    } catch (cause) {
      handleError(cause, 'Could not load your wallet balance.');
    }
  }, [handleError]);

  // Screen on while selling; fresh draws each time the tab opens.
  useFocusEffect(useCallback(() => {
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    if (step === 'pick') void loadDraws();
    return () => { void deactivateKeepAwake(KEEP_AWAKE_TAG); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadDraws]));

  const reset = useCallback(() => {
    setStep('pick');
    setDraw(null);
    setQuantity(1);
    setPhoneInput('');
    setResult(null);
    setError(null);
    void loadDraws();
  }, [loadDraws]);

  // Android back moves one step back instead of leaving the sale.
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (submitting) return true;
      if (step === 'details') { setStep('pick'); setError(null); return true; }
      if (step === 'confirm') { setStep('details'); setError(null); return true; }
      if (step === 'done') { reset(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [step, submitting, reset]));

  const send = useCallback(async (sale: PendingSale) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      // Written down first: whatever happens next, a retry reuses this ID.
      await savePendingSale(sale);
      setPending(sale);
      const sold = await authorized(() => api.agents.sell({
        drawCode: sale.drawCode,
        quantity: sale.quantity,
        stateOfPlayCode: sale.stateOfPlayCode,
        customerPhone: sale.customerPhone ?? undefined,
        clientSaleId: sale.clientSaleId,
      }));
      await clearPendingSale();
      setPending(null);
      setResult({ ...sold, drawLabel: sale.drawLabel, customerPhone: sale.customerPhone });
      setStep('done');
    } catch (cause) {
      if (cause instanceof SessionExpiredError) {
        // The sale stays saved; it is finished after signing back in.
        expire(cause.message);
        return;
      }
      if (classifySaleFailure(cause) === 'refused') {
        await clearPendingSale();
        setPending(null);
        setError(messageOf(cause, 'The sale was refused. No tickets were issued.'));
      } else {
        setError(
          'No clear answer from SureWina, so this sale is not confirmed yet. Do not hand over tickets. ' +
          'Tap "Retry this sale": it will not charge twice.',
        );
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }, [expire]);

  if (!agent) return null;

  const phone = phoneInput.trim() ? normalizeNigerianPhone(phoneInput) : null;
  const phoneInvalid = phoneInput.trim().length > 0 && !phone;
  const totals = draw ? saleTotals(draw.ticketPriceNgn, quantity, Number(agent.commissionRate)) : null;
  const enoughInWallet = totals && walletNgn !== null ? walletNgn >= totals.walletChargeNgn : false;

  const confirmSale = () => {
    if (!draw || !totals || inFlight.current) return;
    void send({
      clientSaleId: Crypto.randomUUID(),
      drawCode: draw.drawCode,
      drawLabel: drawLabel(draw),
      ticketPriceNgn: draw.ticketPriceNgn,
      quantity,
      customerPhone: phone,
      stateOfPlayCode: agent.registeredStateCode,
      totalNgn: totals.totalNgn,
      startedAt: Date.now(),
    });
  };

  // ── A sale with no clear answer comes first, before anything new ──
  if (pending && step !== 'done') {
    return (
      <Screen title="Finish the last sale" eyebrow="NOT CONFIRMED YET">
        <View style={[shared.card, styles.warnCard]}>
          <Text style={styles.warnTitle}>{pending.drawLabel}</Text>
          <Text style={styles.warnText}>
            {pending.quantity} ticket{pending.quantity > 1 ? 's' : ''} · {naira(pending.totalNgn)}
            {pending.customerPhone ? ` · ${pending.customerPhone}` : ''}
          </Text>
          <Text style={styles.warnText}>
            SureWina did not answer when this sale was sent, so it may or may not have gone through.
            Retrying finds out. It never charges twice.
          </Text>
        </View>
        <ErrorText message={error} />
        <PrimaryButton label="Retry this sale" loading={submitting} onPress={() => { void send(pending); }} />
      </Screen>
    );
  }

  // ── Step 4: sold ──
  if (step === 'done' && result) {
    return (
      <Screen title={result.replayed ? 'Sale already complete' : 'Sale complete'} eyebrow="TICKETS ISSUED">
        <View style={[shared.card, styles.doneCard]}>
          <Text style={styles.doneDraw}>{result.drawLabel}</Text>
          <Text style={styles.doneAmount}>{naira(result.amountNgn)}</Text>
          <Text style={styles.muted}>{result.quantity} ticket{result.quantity > 1 ? 's' : ''} · collected in cash</Text>
          <View style={styles.ticketList}>
            {result.ticketRefs.map((ref) => (
              <Text key={ref} style={styles.ticketRef} selectable>{ref}</Text>
            ))}
          </View>
          <Text style={styles.muted} selectable>Sale {result.saleReference}</Text>
        </View>
        <Text style={styles.note}>
          {result.customerNotified
            ? `The ticket numbers are also sent by SMS to ${result.customerPhone ?? 'the customer'}.`
            : 'No phone number was given: hand over the printed tickets or share them.'}
          {result.replayed ? ' This sale had already gone through; these are its tickets.' : ''}
        </Text>
        {/* Prints straight away on the terminal; a replayed sale was most
            likely printed already, so it waits for a tap and marks REPRINT. */}
        <ReceiptActions
          saleReference={result.saleReference}
          autoPrint={!result.replayed}
          alreadyPrinted={!!result.replayed}
        />
        <TextButton label="New sale" onPress={reset} />
      </Screen>
    );
  }

  // ── Step 3: confirm and take the cash ──
  if (step === 'confirm' && draw && totals) {
    return (
      <Screen title="Confirm the sale" eyebrow="STEP 3 OF 3" onBack={() => { setStep('details'); setError(null); }}>
        <View style={shared.card}>
          <Row label="Game" value={drawLabel(draw)} />
          <Row label="Tickets" value={`${quantity} × ${naira(draw.ticketPriceNgn)}`} />
          <Row label="Customer phone" value={phone ?? 'Not given'} />
          <Row label="Your commission" value={naira(totals.commissionNgn)} />
          <Row label="From your wallet" value={naira(totals.walletChargeNgn)} last />
        </View>
        <View style={styles.collect}>
          <Text style={styles.collectLabel}>COLLECT IN CASH</Text>
          <Text style={styles.collectAmount}>{naira(totals.totalNgn)}</Text>
        </View>
        <Text style={styles.note}>
          Wallet: {walletNgn === null ? 'loading…' : naira(walletNgn)}
          {walletNgn !== null && !enoughInWallet ? '. Not enough for this sale: top up your wallet first.' : ''}
        </Text>
        <ErrorText message={error} />
        <PrimaryButton
          label={`Cash received · confirm ${naira(totals.totalNgn)}`}
          loading={submitting}
          disabled={!enoughInWallet}
          onPress={confirmSale}
        />
        <TextButton label="Refresh wallet balance" disabled={submitting} onPress={() => { void loadWallet(); }} />
      </Screen>
    );
  }

  // ── Step 2: how many, and the customer's phone ──
  if (step === 'details' && draw) {
    return (
      <Screen title={drawLabel(draw)} eyebrow="STEP 2 OF 3" onBack={() => { setStep('pick'); setError(null); }}>
        <Text style={styles.fieldLabel}>Number of tickets</Text>
        <View style={styles.stepper}>
          <StepButton icon="minus" label="One fewer ticket" onPress={() => setQuantity((q) => clampQuantity(q - 1))} disabled={quantity <= 1} />
          <Text style={styles.quantity}>{quantity}</Text>
          <StepButton icon="plus" label="One more ticket" onPress={() => setQuantity((q) => clampQuantity(q + 1))} disabled={quantity >= MAX_TICKETS} />
        </View>
        <View style={styles.chips}>
          {QUICK_QUANTITIES.map((q) => (
            <Pressable
              key={q}
              accessibilityRole="button"
              onPress={() => setQuantity(q)}
              style={[styles.chip, quantity === q && styles.chipOn]}
            >
              <Text style={[styles.chipText, quantity === q && styles.chipTextOn]}>{q}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.fieldLabel}>Customer phone (optional)</Text>
        <TextInput
          value={phoneInput}
          onChangeText={setPhoneInput}
          placeholder="0803 123 4567"
          placeholderTextColor="#9AA0A8"
          keyboardType="phone-pad"
          autoComplete="off"
          maxLength={18}
          style={[styles.input, phoneInvalid && styles.inputError]}
        />
        <Text style={styles.hint}>
          {phoneInvalid
            ? 'Enter a Nigerian number like 08031234567.'
            : 'With a phone number the customer gets the tickets by SMS and can collect prizes easily.'}
        </Text>

        <View style={styles.collect}>
          <Text style={styles.collectLabel}>TOTAL</Text>
          <Text style={styles.collectAmount}>{naira(draw.ticketPriceNgn * quantity)}</Text>
        </View>
        <PrimaryButton
          label="Continue"
          disabled={phoneInvalid}
          onPress={() => { setError(null); setStep('confirm'); void loadWallet(); }}
        />
      </Screen>
    );
  }

  // ── Step 1: pick the game ──
  const daily = (draws ?? []).filter((d) => d.drawType !== 'SATURDAY_JACKPOT');
  const weekend = (draws ?? []).filter((d) => d.drawType === 'SATURDAY_JACKPOT');
  const pick = (d: DrawPublic) => { setDraw(d); setQuantity(1); setError(null); setStep('details'); };

  return (
    <Screen
      title="Sell tickets"
      eyebrow={`STEP 1 OF 3 · ${agent.registeredStateCode}`}
      refreshing={loading}
      onRefresh={() => { void loadDraws(); }}
    >
      {draws === null ? (
        <View style={styles.center}>
          {loading ? <ActivityIndicator color={colors.blue} /> : null}
          <ErrorText message={error} />
          {!loading ? <TextButton label="Try again" onPress={() => { void loadDraws(); }} /> : null}
        </View>
      ) : draws.length === 0 ? (
        <View style={[shared.card, styles.center]}>
          <Text style={shared.sectionTitle}>No draws are open right now</Text>
          <Text style={[shared.bodyCopy, styles.centerText]}>A new draw opens for sale automatically. Pull down to refresh.</Text>
        </View>
      ) : (
        <>
          {daily.length > 0 && <Text style={styles.group}>Daily games</Text>}
          {daily.map((d) => <DrawCard key={d.drawCode} draw={d} onPress={() => pick(d)} />)}
          {weekend.length > 0 && <Text style={styles.group}>Weekend games</Text>}
          {weekend.map((d) => <DrawCard key={d.drawCode} draw={d} onPress={() => pick(d)} featured />)}
          <ErrorText message={error} />
        </>
      )}
    </Screen>
  );
}

function Screen({
  title, eyebrow, onBack, refreshing, onRefresh, children,
}: {
  title: string; eyebrow: string; onBack?: () => void;
  refreshing?: boolean; onRefresh?: () => void; children: React.ReactNode;
}) {
  return (
    <SafeAreaView style={shared.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.blue} /> : undefined}
      >
        {onBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={styles.back}>
            <Icon name="chevron-left" size={24} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
        ) : null}
        <Text style={shared.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

function DrawCard({ draw, onPress, featured = false }: { draw: DrawPublic; onPress: () => void; featured?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Sell ${drawLabel(draw)}, ${naira(draw.ticketPriceNgn)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.drawCard, featured && styles.drawCardFeatured, pressed && styles.pressed]}
    >
      <View style={styles.drawInfo}>
        <Text style={[styles.drawName, featured && styles.white]} numberOfLines={2}>{drawLabel(draw)}</Text>
        <Text style={[styles.drawMeta, featured && styles.whiteSoft]}>Sales close {formatDrawTime(draw.cutoffAt)}</Text>
      </View>
      <View style={[styles.price, featured && styles.priceFeatured]}>
        <Text style={styles.priceText}>{naira(draw.ticketPriceNgn)}</Text>
      </View>
    </Pressable>
  );
}

function StepButton({ icon, label, onPress, disabled }: { icon: 'plus' | 'minus'; label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={[styles.stepButton, disabled && styles.disabled]}
    >
      <Icon name={icon} size={30} />
    </Pressable>
  );
}

function Row({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 40, gap: 10 },
  back: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingRight: 10, marginLeft: -6, marginBottom: 4 },
  backText: { color: colors.blue, fontWeight: '800', fontSize: 15 },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -1, color: colors.blueDark, marginBottom: 8 },
  group: { marginTop: 8, fontSize: 13, fontWeight: '800', color: colors.muted, letterSpacing: 0.4 },
  center: { alignItems: 'center', paddingVertical: 30, gap: 8 },
  centerText: { textAlign: 'center' },
  drawCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, padding: 16,
    borderRadius: 17, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white,
  },
  drawCardFeatured: { backgroundColor: colors.blue, borderColor: colors.blue },
  pressed: { opacity: 0.85 },
  drawInfo: { flex: 1, gap: 4 },
  drawName: { fontSize: 17, fontWeight: '800', color: colors.blueDark },
  drawMeta: { fontSize: 12, color: colors.muted },
  white: { color: colors.white },
  whiteSoft: { color: '#D6E2FF' },
  price: { borderRadius: 12, backgroundColor: '#E8EFFB', paddingHorizontal: 12, paddingVertical: 9 },
  priceFeatured: { backgroundColor: colors.yellow },
  priceText: { fontSize: 16, fontWeight: '900', color: colors.blueDark },
  fieldLabel: { marginTop: 10, fontSize: 13, fontWeight: '800', color: colors.blueDark },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  stepButton: {
    width: 64, height: 64, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1,
    borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  quantity: { flex: 1, textAlign: 'center', fontSize: 44, fontWeight: '900', color: colors.blueDark },
  chips: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.blue, borderColor: colors.blue },
  chipText: { fontSize: 16, fontWeight: '800', color: colors.blueDark },
  chipTextOn: { color: colors.white },
  input: {
    height: 54, borderRadius: 13, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white,
    paddingHorizontal: 15, fontSize: 18, color: colors.text, letterSpacing: 0.5,
  },
  inputError: { borderColor: colors.danger },
  hint: { fontSize: 12, lineHeight: 18, color: colors.muted },
  collect: { marginTop: 8, padding: 18, borderRadius: 17, backgroundColor: '#FFF6D1' },
  collectLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1.4, color: colors.blueDark },
  collectAmount: { fontSize: 36, fontWeight: '900', color: colors.blueDark, marginTop: 4, letterSpacing: -1 },
  note: { fontSize: 13, lineHeight: 20, color: colors.muted },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 11 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLabel: { fontSize: 13, color: colors.muted },
  rowValue: { flexShrink: 1, fontSize: 14, fontWeight: '800', color: colors.blueDark, textAlign: 'right' },
  warnCard: { backgroundColor: '#FFF6D1', borderColor: '#F3D77A', gap: 8 },
  warnTitle: { fontSize: 17, fontWeight: '800', color: colors.blueDark },
  warnText: { fontSize: 13, lineHeight: 20, color: colors.text },
  doneCard: { alignItems: 'center', gap: 6, paddingVertical: 22 },
  doneDraw: { fontSize: 15, fontWeight: '800', color: colors.blue },
  doneAmount: { fontSize: 40, fontWeight: '900', color: colors.blueDark, letterSpacing: -1 },
  muted: { fontSize: 12, color: colors.muted },
  ticketList: { marginVertical: 12, gap: 6, alignItems: 'center' },
  ticketRef: { fontSize: 22, fontWeight: '900', letterSpacing: 1.5, color: colors.blueDark, fontVariant: ['tabular-nums'] },
});
