import { useCallback, useState } from 'react';
import {
  ActivityIndicator, BackHandler, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { AgentSalePrint } from '@surewina/api-client';
import { api, authorized, SessionExpiredError } from '../api';
import { useAuth } from '../auth';
import { Icon } from '../icons';
import { messageOf, naira } from '../format';
import { ReceiptActions } from '../receipt-actions';
import { watStamp } from '../receipt';
import type { HomeStackProps } from '../routes';
import { colors } from '../theme';
import { ErrorText, TextButton, shared } from '../ui';

type SaleRow = Awaited<ReturnType<typeof api.agents.sales>>['sales'][number];
const PAGE_SIZE = 20;

// Every sale from this agent, newest first. Tap one to see its tickets,
// reprint them or share them.
export function SalesScreen({ navigation }: HomeStackProps<'Sales'>) {
  const { expire } = useAuth();
  const [rows, setRows] = useState<SaleRow[] | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<SaleRow | null>(null);

  const load = useCallback(async (nextPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const result = await authorized(() => api.agents.sales(nextPage, PAGE_SIZE));
      setRows((prev) => (nextPage === 1 || !prev ? result.sales : [...prev, ...result.sales]));
      setPage(nextPage);
      setTotal(result.total);
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      setError(messageOf(cause, 'Could not load your sales. Check the connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [expire]);

  useFocusEffect(useCallback(() => { if (!open) void load(1); }, [load, open]));

  // Android back closes the open sale first.
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (open) { setOpen(null); return true; }
      return false;
    });
    return () => sub.remove();
  }, [open]));

  if (open) return <SaleDetail row={open} onBack={() => setOpen(null)} />;

  const more = rows !== null && rows.length < total;

  return (
    <SafeAreaView style={shared.safe} edges={['top']}>
      <FlatList
        data={rows ?? []}
        keyExtractor={(r) => r.saleReference}
        contentContainerStyle={styles.body}
        refreshControl={<RefreshControl refreshing={loading && page === 1} onRefresh={() => { void load(1); }} tintColor={colors.blue} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back to Home" onPress={() => navigation.goBack()} style={styles.back}>
              <Icon name="chevron-left" size={24} />
              <Text style={styles.backText}>Home</Text>
            </Pressable>
            <Text style={shared.eyebrow}>HISTORY</Text>
            <Text style={styles.title}>Sales</Text>
            <Text style={shared.bodyCopy}>Tap a sale to reprint or share its tickets.</Text>
          </View>
        }
        ListEmptyComponent={
          rows === null ? (
            <View style={styles.center}>
              {loading ? <ActivityIndicator color={colors.blue} /> : null}
              <ErrorText message={error} />
            </View>
          ) : (
            <Text style={styles.empty}>No sales yet.</Text>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Sale of ${item.ticketCount} tickets, ${naira(item.amountNgn)}`}
            onPress={() => setOpen(item)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowInfo}>
              <Text style={styles.rowTitle}>
                {item.ticketCount} ticket{item.ticketCount > 1 ? 's' : ''} · {naira(item.amountNgn)}
              </Text>
              <Text style={styles.rowMeta} numberOfLines={1}>
                {item.soldAt ? watStamp(item.soldAt) : 'Time not recorded'} · {item.buyerPhone}
              </Text>
            </View>
            <Icon name="chevron-right" size={24} color={colors.muted} />
          </Pressable>
        )}
        ListFooterComponent={
          rows && rows.length > 0 ? (
            <View style={styles.footer}>
              {rows !== null && error ? <ErrorText message={error} /> : null}
              {more ? (
                loading ? <ActivityIndicator color={colors.blue} /> : (
                  <TextButton label="Load more" onPress={() => { void load(page + 1); }} />
                )
              ) : null}
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

function SaleDetail({ row, onBack }: { row: SaleRow; onBack: () => void }) {
  const [sale, setSale] = useState<AgentSalePrint | null>(null);

  return (
    <SafeAreaView style={shared.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.body}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to sales" onPress={onBack} style={styles.back}>
          <Icon name="chevron-left" size={24} />
          <Text style={styles.backText}>Sales</Text>
        </Pressable>
        <Text style={shared.eyebrow}>SALE</Text>
        <Text style={styles.title}>{sale ? sale.drawName : `${row.ticketCount} ticket${row.ticketCount > 1 ? 's' : ''}`}</Text>

        <View style={shared.card}>
          <Line label="Amount" value={naira(row.amountNgn)} />
          <Line label="Sold" value={row.soldAt ? watStamp(row.soldAt, true) : '—'} />
          <Line label="Customer" value={row.buyerPhone} />
          {sale ? <Line label="Draw" value={`${sale.drawNumber} · ${watStamp(sale.scheduledAt)}`} /> : null}
          <Line label="Sale" value={row.saleReference} last />
        </View>

        {sale ? (
          <View style={styles.tickets}>
            {sale.tickets.map((ref) => (
              <Text key={ref} style={styles.ticketRef} selectable>{ref}</Text>
            ))}
          </View>
        ) : null}

        <ReceiptActions saleReference={row.saleReference} alreadyPrinted onLoaded={setSale} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Line({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.line, !last && styles.lineDivider]}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={styles.lineValue} numberOfLines={1} selectable>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 40, gap: 10 },
  header: { gap: 4, marginBottom: 8 },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -1, color: colors.blueDark },
  center: { alignItems: 'center', paddingVertical: 30, gap: 8 },
  empty: { textAlign: 'center', color: colors.muted, paddingVertical: 30 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70, paddingHorizontal: 16,
    borderRadius: 15, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white,
  },
  pressed: { opacity: 0.85 },
  rowInfo: { flex: 1, gap: 4 },
  rowTitle: { fontSize: 15, fontWeight: '800', color: colors.blueDark },
  rowMeta: { fontSize: 12, color: colors.muted },
  footer: { paddingVertical: 12, alignItems: 'center', gap: 8 },
  back: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingRight: 10, marginLeft: -6, marginBottom: 4 },
  backText: { color: colors.blue, fontWeight: '800', fontSize: 15 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 11 },
  lineDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  lineLabel: { fontSize: 13, color: colors.muted },
  lineValue: { flexShrink: 1, fontSize: 13, fontWeight: '800', color: colors.blueDark, textAlign: 'right' },
  tickets: { alignItems: 'center', gap: 6, paddingVertical: 10 },
  ticketRef: { fontSize: 22, fontWeight: '900', letterSpacing: 1.5, color: colors.blueDark },
});
