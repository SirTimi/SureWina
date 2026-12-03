import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { AgentNotificationView } from '@surewina/api-client';
import { api, authorized, SessionExpiredError } from '../api';
import { useAuth } from '../auth';
import { messageOf } from '../format';
import { Icon, type IconName } from '../icons';
import { Page, layout } from '../layout';
import type { HomeStackProps } from '../routes';
import { colors } from '../theme';
import { ErrorText, TextButton, shared } from '../ui';
import { lagosTime } from '../wallet-logic';

const PAGE = 20;

const KIND_ICON: Record<string, IconName> = {
  TOP_UP: 'wallet-plus-outline',
  RESULTS: 'trophy-outline',
  MESSAGE: 'bullhorn-outline',
  WITHDRAWAL: 'bank-transfer-out',
};

// Everything SureWina has told this agent: top-ups, results, messages.
// Opening the inbox marks them read.
export function NotificationsScreen({ navigation }: HomeStackProps<'Notifications'>) {
  const { expire } = useAuth();
  const [items, setItems] = useState<AgentNotificationView[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (next: number) => {
    setLoading(true);
    setError(null);
    try {
      const r = await authorized(() => api.agents.notifications(next, PAGE));
      setItems((prev) => (next === 1 || !prev ? r.notifications : [...prev, ...r.notifications]));
      setTotal(r.total);
      setPage(next);
      if (r.unread > 0) void authorized(() => api.agents.markNotificationsRead('all')).catch(() => undefined);
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      setError(messageOf(cause, 'Could not load your notifications. Check the connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, [expire]);

  useFocusEffect(useCallback(() => { void load(1); }, [load]));

  return (
    <Page
      eyebrow="INBOX"
      title="Notifications"
      onBack={() => navigation.goBack()}
      backLabel="Home"
      refreshing={loading && page === 1}
      onRefresh={() => { void load(1); }}
    >
      {items === null ? (
        <View style={styles.center}>
          {loading ? <ActivityIndicator color={colors.blue} /> : null}
          <ErrorText message={error} />
        </View>
      ) : items.length === 0 ? (
        <View style={[shared.card, styles.center]}>
          <Icon name="bell-outline" size={36} color={colors.muted} />
          <Text style={layout.rowMeta}>Nothing yet. Top-ups, results and messages from SureWina show here.</Text>
        </View>
      ) : (
        <>
          {items.map((n) => (
            <View key={n.notificationId} style={[styles.item, !n.read && styles.unread]}>
              <View style={styles.icon}>
                <Icon name={KIND_ICON[n.kind] ?? 'bell-outline'} size={22} />
              </View>
              <View style={styles.text}>
                <Text style={styles.title}>{n.title}</Text>
                <Text style={styles.body}>{n.body}</Text>
                <Text style={layout.rowMeta}>{lagosTime(n.createdAt)}</Text>
              </View>
              {!n.read ? <View style={styles.dot} /> : null}
            </View>
          ))}
          <ErrorText message={error} />
          {items.length < total ? (
            loading ? <ActivityIndicator color={colors.blue} /> : <TextButton label="Load more" onPress={() => { void load(page + 1); }} />
          ) : null}
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: 28, gap: 10 },
  item: {
    flexDirection: 'row', gap: 12, padding: 14, borderRadius: 16,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white,
  },
  unread: { borderColor: colors.blue, backgroundColor: '#F2F6FE' },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#E8EFFB', alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 4 },
  title: { fontSize: 15, fontWeight: '800', color: colors.blueDark },
  body: { fontSize: 13, lineHeight: 19, color: colors.text },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.blue, marginTop: 4 },
});
