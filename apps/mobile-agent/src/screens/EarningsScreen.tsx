import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api, authorized, SessionExpiredError } from '../api';
import { useAuth } from '../auth';
import { messageOf, naira } from '../format';
import { Chips, Notice, Page, Pill, Section, layout } from '../layout';
import type { HomeStackProps } from '../routes';
import { colors } from '../theme';
import { ErrorText, TextButton, shared } from '../ui';

type Performance = Awaited<ReturnType<typeof api.agents.performance>>;
type Commission = Awaited<ReturnType<typeof api.agents.commissionSummary>>;
type AgentDailyRecord = Awaited<ReturnType<typeof api.agents.remittanceCurrent>>['remittances'][number];
type Period = 'today' | 'week' | 'month' | 'allTime';

const PERIODS: readonly Period[] = ['today', 'week', 'month', 'allTime'];
const PERIOD_LABEL: Record<Period, string> = { today: 'Today', week: 'Week', month: 'Month', allTime: 'All time' };

// "Sat 05 Dec" from "2026-12-05".
function dayLabel(periodDate: string): string {
  const d = new Date(`${periodDate.slice(0, 10)}T12:00:00Z`);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[d.getUTCDay()]} ${String(d.getUTCDate()).padStart(2, '0')} ${months[d.getUTCMonth()]}`;
}

function settlementLabel(status: string): { text: string; tone: 'good' | 'bad' | 'wait' } {
  switch (status) {
    case 'RECEIVED':
    case 'CREDITED_TO_WALLET': return { text: 'Settled', tone: 'good' };
    case 'AGENT_CONFIRMED': return { text: 'Being checked', tone: 'wait' };
    case 'LATE': return { text: 'Overdue', tone: 'bad' };
    case 'WRITTEN_OFF': return { text: 'Closed', tone: 'wait' };
    case 'PENDING': return { text: 'To settle', tone: 'wait' };
    default: return { text: 'Prepaid', tone: 'good' };
  }
}

// What the agent has sold and earned, day by day, and any balance left
// from the old pay-after-selling model (settled from the wallet here).
export function EarningsScreen({ navigation }: HomeStackProps<'Earnings'>) {
  const { expire } = useAuth();
  const [performance, setPerformance] = useState<Performance | null>(null);
  const [commission, setCommission] = useState<Commission | null>(null);
  const [owed, setOwed] = useState<{ totalOwedNgn: number; walletBalanceNgn: number; remittances: AgentDailyRecord[] } | null>(null);
  const [period, setPeriod] = useState<Period>('today');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settling, setSettling] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fail = useCallback((cause: unknown, fallback: string) => {
    if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
    setError(messageOf(cause, fallback));
  }, [expire]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, c, r] = await Promise.all([
        authorized(() => api.agents.performance()),
        authorized(() => api.agents.commissionSummary()),
        authorized(() => api.agents.remittanceCurrent()),
      ]);
      setPerformance(p);
      setCommission(c);
      setOwed(r);
    } catch (cause) {
      fail(cause, 'Could not load your earnings. Check the connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [fail]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const settle = (r: AgentDailyRecord) => {
    Alert.alert(
      'Settle from wallet?',
      `${naira(r.amountDueNgn)} for ${dayLabel(r.periodDate)} will be taken from your wallet.`,
      [
        { text: 'Not now', style: 'cancel' },
        {
          text: 'Settle',
          onPress: () => {
            void (async () => {
              setSettling(r.remittanceId);
              setNotice(null);
              setError(null);
              try {
                await authorized(() => api.agents.settleFromWallet(r.remittanceId));
                setNotice(`${dayLabel(r.periodDate)} is settled.`);
                void load();
              } catch (cause) {
                fail(cause, 'Could not settle this day. Try again.');
              } finally {
                setSettling(null);
              }
            })();
          },
        },
      ],
    );
  };

  const selected = performance?.[period];
  const open = (owed?.remittances ?? []).filter((r) => r.status === 'PENDING' || r.status === 'LATE');
  const days = (commission?.periods ?? []).slice(0, 30);

  return (
    <Page
      eyebrow="RECORDS"
      title="Earnings"
      onBack={() => navigation.goBack()}
      backLabel="Home"
      refreshing={loading}
      onRefresh={() => { void load(); }}
    >
      {!performance || !commission ? (
        <View style={styles.center}>
          {loading ? <ActivityIndicator color={colors.blue} /> : null}
          <ErrorText message={error} />
          {!loading ? <TextButton label="Try again" onPress={() => { void load(); }} /> : null}
        </View>
      ) : (
        <>
          <View style={styles.hero}>
            <Text style={styles.heroLabel}>COMMISSION EARNED, ALL TIME</Text>
            <Text style={styles.heroAmount}>{naira(commission.totalEarnedNgn)}</Text>
            <Text style={styles.heroNote}>Your commission is kept from each sale as you sell.</Text>
          </View>

          <Section title="Sales">
            <Chips values={PERIODS} selected={period} format={(p) => PERIOD_LABEL[p]} onSelect={setPeriod} />
            {selected ? (
              <View style={styles.stats}>
                <Stat label="Sales" value={naira(selected.grossSalesNgn)} />
                <Stat label="Tickets" value={selected.ticketsSold.toLocaleString('en-NG')} />
                <Stat label="Customers served" value={selected.saleCount.toLocaleString('en-NG')} />
              </View>
            ) : null}
          </Section>

          {owed && owed.totalOwedNgn > 0 ? (
            <Section title="To settle">
              <Notice text={`${naira(owed.totalOwedNgn)} is still owed from days before prepaid selling. Settle it from your wallet (balance ${naira(owed.walletBalanceNgn)}).`} />
              {open.map((r) => (
                <View key={r.remittanceId} style={[shared.card, layout.row]}>
                  <View style={layout.rowMain}>
                    <Text style={layout.rowTitle}>{dayLabel(r.periodDate)} · {naira(r.amountDueNgn)}</Text>
                    <Text style={layout.rowMeta}>Sales {naira(r.grossSalesNgn)}, less commission and prizes paid</Text>
                  </View>
                  <TextButton
                    label={settling === r.remittanceId ? 'Settling…' : 'Settle'}
                    disabled={!!settling || owed.walletBalanceNgn < r.amountDueNgn}
                    onPress={() => settle(r)}
                  />
                </View>
              ))}
              {notice ? <Notice tone="good" text={notice} /> : null}
            </Section>
          ) : null}
          <ErrorText message={error} />

          <Section title="Day by day">
            <View style={shared.card}>
              {days.length === 0 ? <Text style={layout.empty}>No sales recorded yet.</Text> : null}
              {days.map((d, i) => {
                const label = settlementLabel(d.remittanceStatus);
                return (
                  <View key={d.periodDate} style={[styles.day, i < days.length - 1 && layout.divider]}>
                    <View style={styles.dayHead}>
                      <Text style={layout.rowTitle}>{dayLabel(d.periodDate)}</Text>
                      <Pill text={label.text} tone={label.tone} />
                    </View>
                    <View style={styles.dayFigures}>
                      <Figure label="Sales" value={naira(d.grossSalesNgn)} />
                      <Figure label="Tickets" value={String(d.ticketCount)} />
                      <Figure label="Commission" value={naira(d.commissionNgn)} strong />
                      <Figure label="Prizes paid" value={naira(d.winningsPaidOutNgn)} />
                    </View>
                  </View>
                );
              })}
            </View>
          </Section>
        </>
      )}
    </Page>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Figure({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.figure}>
      <Text style={styles.figureLabel}>{label}</Text>
      <Text style={[styles.figureValue, strong && styles.figureStrong]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: 30, gap: 8 },
  hero: { padding: 22, borderRadius: 22, backgroundColor: colors.blueDark, gap: 6 },
  heroLabel: { color: '#C8D8FF', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  heroAmount: { color: colors.white, fontSize: 32, fontWeight: '900' },
  heroNote: { color: '#D6E2FF', fontSize: 12, lineHeight: 18 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, padding: 14, borderRadius: 15, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, gap: 4 },
  statValue: { fontSize: 18, fontWeight: '900', color: colors.blueDark },
  statLabel: { fontSize: 11, color: colors.muted, fontWeight: '700' },
  day: { paddingVertical: 12, gap: 8 },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayFigures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  figure: { width: '50%', gap: 1 },
  figureLabel: { fontSize: 11, color: colors.muted },
  figureValue: { fontSize: 14, fontWeight: '700', color: colors.blueDark },
  figureStrong: { color: colors.success, fontWeight: '900' },
});
