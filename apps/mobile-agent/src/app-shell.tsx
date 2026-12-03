import { Component, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { api, authorized } from './api';
import { Icon } from './icons';
import { useKioskGuard } from './kiosk';
import { colors } from './theme';
import { PrimaryButton } from './ui';

// What wraps the whole app: crash reporting and a restart screen, the
// offline banner, and the kiosk guard.

function report(error: unknown, fatal: boolean) {
  const e = error instanceof Error ? error : new Error(String(error));
  void authorized(() => api.agents.reportAppError({
    message: e.message.slice(0, 500) || 'Unknown error',
    stack: e.stack?.slice(0, 4000),
    appVersion: Constants.expoConfig?.version,
    updateId: Updates.updateId ?? undefined,
    fatal,
  })).catch(() => undefined);
}

// Errors outside React rendering (timers, promises) that would close the app.
const ErrorUtilsGlobal = (globalThis as { ErrorUtils?: {
  getGlobalHandler(): (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler(handler: (error: unknown, isFatal?: boolean) => void): void;
} }).ErrorUtils;
if (ErrorUtilsGlobal) {
  const previous = ErrorUtilsGlobal.getGlobalHandler();
  ErrorUtilsGlobal.setGlobalHandler((error, isFatal) => {
    report(error, !!isFatal);
    previous(error, isFatal);
  });
}

class CrashScreen extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  componentDidCatch(error: unknown) {
    report(error, true);
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <View style={styles.crash}>
        <Icon name="alert-circle-outline" size={48} color={colors.blue} />
        <Text style={styles.crashTitle}>Something went wrong</Text>
        <Text style={styles.crashText}>
          SureWina has been told. Restart the app to carry on; your sales and wallet are safe on SureWina's servers.
        </Text>
        <PrimaryButton label="Restart the app" onPress={() => { void Updates.reloadAsync().catch(() => this.setState({ crashed: false })); }} />
      </View>
    );
  }
}

function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const [offline, setOffline] = useState(false);

  useEffect(() => NetInfo.addEventListener((s) => {
    setOffline(s.isConnected === false || s.isInternetReachable === false);
  }), []);

  if (!offline) return null;
  return (
    <View pointerEvents="none" style={[styles.banner, { bottom: insets.bottom + 70 }]}>
      <Icon name="wifi-off" size={18} color={colors.white} />
      <Text style={styles.bannerText}>No internet. Selling, payouts and top-ups need a connection.</Text>
    </View>
  );
}

function KioskGuard() {
  useKioskGuard();
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <CrashScreen>
      {children}
      <OfflineBanner />
      <KioskGuard />
    </CrashScreen>
  );
}

const styles = StyleSheet.create({
  crash: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14, backgroundColor: colors.white },
  crashTitle: { fontSize: 22, fontWeight: '900', color: colors.blueDark },
  crashText: { fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: 'center', marginBottom: 8 },
  banner: {
    position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: '#B42318',
  },
  bannerText: { flex: 1, color: colors.white, fontSize: 13, fontWeight: '700' },
});
