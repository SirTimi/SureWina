import { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '../auth';
import { colors } from '../theme';
import { Brand, ErrorText, PrimaryButton, TextButton, shared } from '../ui';

const MARK = require('../../assets/mark.png');

// Matches the native splash (white, gift box 120 wide, centred) so start-up
// moves from one to the other without a jump.
export function LoadingScreen() {
  // Full screen like the native splash (no safe-area padding), so the logo
  // lands in exactly the same place.
  const insets = useSafeAreaInsets();
  return (
    <View style={[shared.safe, styles.splash]}>
      <StatusBar style="dark" />
      <View style={styles.loadingBody}>
        <Image source={MARK} style={styles.loadingLogo} resizeMode="contain" accessibilityLabel="SureWina" />
        <View style={styles.loadingBelow}>
          <Text style={styles.loadingCaption}>YOUR SALES. YOUR BUSINESS.</Text>
          <ActivityIndicator size="large" color={colors.blue} style={styles.loadingSpinner} />
        </View>
        <Text style={[styles.loadingFooter, { bottom: 34 + insets.bottom }]}>Secure agent access</Text>
      </View>
    </View>
  );
}

export function OfflineScreen() {
  const { notice, restore, signOut } = useAuth();
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={shared.safe} edges={['top', 'bottom']}>
      <View style={styles.offlineBody}>
        <Brand />
        <View style={styles.offlineIcon}><Text style={styles.offlineIconText}>!</Text></View>
        <Text style={shared.title}>Connection unavailable</Text>
        <Text style={shared.bodyCopy}>Your account stays protected. We could not validate your session or load live data.</Text>
        <ErrorText message={notice} />
        <PrimaryButton label="Retry connection" loading={busy} onPress={() => { void run(restore); }} />
        <TextButton label="Sign out on this device" disabled={busy} onPress={() => { void run(signOut); }} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  splash: { backgroundColor: colors.white },
  loadingLogo: { width: 120, height: 120 * 642 / 596 },
  loadingBody: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingBelow: { position: 'absolute', top: '58%', left: 0, right: 0, alignItems: 'center' },
  loadingCaption: { color: colors.blueDark, fontSize: 11, letterSpacing: 2, marginTop: 16, fontWeight: '700' },
  loadingSpinner: { marginTop: 40 },
  loadingFooter: { position: 'absolute', color: colors.muted, fontSize: 12 },
  offlineBody: { flex: 1, padding: 25, justifyContent: 'center', gap: 18 },
  offlineIcon: { borderRadius: 18, backgroundColor: '#FFF0DF', width: 60, height: 60, alignItems: 'center', justifyContent: 'center', marginTop: 28 },
  offlineIconText: { fontSize: 32, color: colors.danger, fontWeight: '800' },
});
