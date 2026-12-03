import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Updates from 'expo-updates';
import { messageOf } from '../format';
import { lockNow, supervisorUnlock, useKioskStatus } from '../kiosk';
import { SessionExpiredError } from '../api';
import { useAuth } from '../auth';
import { Icon } from '../icons';
import { colors } from '../theme';
import { TextButton, shared } from '../ui';

const PACKAGE = Constants.expoConfig?.android?.package ?? 'com.surewina.agent';

// Who is signed in on this terminal, starting the app on power-on, the app
// version (for support calls), and sign-out.
export function MoreScreen() {
  const { agent, signOut, expire } = useAuth();
  const [busy, setBusy] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const kiosk = useKioskStatus();
  const [supervisorPin, setSupervisorPin] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [kioskError, setKioskError] = useState<string | null>(null);
  const [updateNote, setUpdateNote] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const unlock = async () => {
    setUnlocking(true);
    setKioskError(null);
    try {
      await supervisorUnlock(supervisorPin);
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      setKioskError(messageOf(cause, 'Could not unlock the terminal. Try again.'));
    } finally {
      setSupervisorPin('');
      setUnlocking(false);
    }
  };

  const checkUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateNote(null);
    try {
      const found = await Updates.checkForUpdateAsync();
      if (!found.isAvailable) {
        setUpdateNote('You have the latest version.');
      } else {
        setUpdateNote('Downloading the update…');
        await Updates.fetchUpdateAsync();
        await Updates.reloadAsync();
      }
    } catch {
      setUpdateNote('Could not check for updates now. The app checks by itself each time it starts.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const version = Constants.expoConfig?.version ?? 'unknown';

  const openSettings = async (action: string, withPackage: boolean) => {
    setSettingsError(null);
    try {
      await IntentLauncher.startActivityAsync(action, withPackage ? { data: `package:${PACKAGE}` } : undefined);
    } catch {
      setSettingsError('This terminal does not have that setting. Ask SureWina support to set it up.');
    }
  };

  const rows: Array<[string, string]> = agent
    ? [
        ['Name', agent.fullName],
        ['Agent code', agent.agentCode],
        ['Phone', agent.phoneNumber],
        ['State', agent.registeredStateCode],
        ['Status', agent.status.charAt(0) + agent.status.slice(1).replace('_', ' ').toLowerCase()],
      ]
    : [];

  return (
    <SafeAreaView style={shared.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={shared.eyebrow}>ACCOUNT</Text>
        <Text style={styles.title}>Your account</Text>
        <View style={[shared.card, styles.list]}>
          {rows.map(([label, value], index) => (
            <View key={label} style={[styles.row, index < rows.length - 1 && styles.divider]}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.value} numberOfLines={1}>{value}</Text>
            </View>
          ))}
        </View>

        {Platform.OS === 'android' ? (
          <>
            <Text style={[shared.sectionTitle, styles.sectionGap]}>Start on power-on</Text>
            <View style={[shared.card, styles.setup]}>
              <Text style={styles.setupText}>
                So SureWina opens by itself whenever this terminal is switched on, do both once:
              </Text>
              <SetupStep
                icon="home-import-outline"
                title="Make SureWina the home screen"
                detail="Choose SureWina Agent, then Always."
                onPress={() => { void openSettings('android.settings.HOME_SETTINGS', false); }}
              />
              <SetupStep
                icon="power"
                title="Allow it to open on start-up"
                detail="Turn on Display over other apps for SureWina Agent."
                onPress={() => { void openSettings('android.settings.action.MANAGE_OVERLAY_PERMISSION', true); }}
              />
              {settingsError ? <Text style={styles.settingsError}>{settingsError}</Text> : null}
            </View>
          </>
        ) : null}

        {kiosk.managed ? (
          <>
            <Text style={[shared.sectionTitle, styles.sectionGap]}>Supervisor</Text>
            <View style={[shared.card, styles.setup]}>
              {kiosk.unlockedUntil > Date.now() ? (
                <>
                  <Text style={styles.setupText}>
                    Unlocked until {new Date(kiosk.unlockedUntil).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}.
                    The terminal locks itself again after that.
                  </Text>
                  <TextButton label="Lock now" onPress={() => { void lockNow(); }} />
                </>
              ) : (
                <>
                  <Text style={styles.setupText}>
                    This terminal is locked to SureWina. A field supervisor can unlock it for 15 minutes with the supervisor PIN.
                  </Text>
                  <TextInput
                    value={supervisorPin}
                    onChangeText={(t) => setSupervisorPin(t.replace(/\D/g, ''))}
                    placeholder="Supervisor PIN"
                    placeholderTextColor="#9AA0A8"
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={8}
                    style={styles.pin}
                  />
                  {kioskError ? <Text style={styles.settingsError}>{kioskError}</Text> : null}
                  <TextButton
                    label={unlocking ? 'Checking…' : 'Unlock for 15 minutes'}
                    disabled={unlocking || supervisorPin.length < 6}
                    onPress={() => { void unlock(); }}
                  />
                </>
              )}
            </View>
          </>
        ) : null}

        <Text style={[shared.sectionTitle, styles.sectionGap]}>App updates</Text>
        <View style={[shared.card, styles.setup]}>
          <Text style={styles.setupText}>
            Version {version}{Updates.updateId ? ` · update ${Updates.updateId.slice(0, 8)}` : ''}. Updates download by themselves
            and apply the next time the app starts.
          </Text>
          {updateNote ? <Text style={styles.setupText}>{updateNote}</Text> : null}
          <TextButton
            label={checkingUpdate ? 'Checking…' : 'Check for updates now'}
            disabled={checkingUpdate || !Updates.isEnabled}
            onPress={() => { void checkUpdate(); }}
          />
        </View>

        <View style={styles.signOut}>
          <TextButton
            label={busy ? 'Signing out…' : 'Sign out securely'}
            danger
            disabled={busy}
            onPress={() => {
              setBusy(true);
              void signOut().finally(() => setBusy(false));
            }}
          />
        </View>
        <Text style={styles.footer}>SureWina Agent · version {version}</Text>
        <Text style={styles.footer}>Need help? Contact SureWina support.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function SetupStep({ icon, title, detail, onPress }: {
  icon: 'home-import-outline' | 'power'; title: string; detail: string; onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && styles.pressed]}
    >
      <View style={styles.stepIcon}><Icon name={icon} size={22} /></View>
      <View style={styles.stepText}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepDetail}>{detail}</Text>
      </View>
      <Icon name="chevron-right" size={22} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sectionGap: { marginTop: 18 },
  setup: { gap: 4 },
  setupText: { fontSize: 13, lineHeight: 19, color: colors.muted, paddingVertical: 6 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  pressed: { opacity: 0.7 },
  stepIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#E8EFFB', alignItems: 'center', justifyContent: 'center' },
  stepText: { flex: 1, gap: 2 },
  stepTitle: { fontSize: 14, fontWeight: '800', color: colors.blueDark },
  stepDetail: { fontSize: 12, color: colors.muted },
  settingsError: { fontSize: 12, color: colors.danger, paddingVertical: 6 },
  pin: {
    height: 50, borderRadius: 13, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white,
    paddingHorizontal: 15, fontSize: 18, letterSpacing: 4, color: colors.text,
  },
  body: { padding: 20, paddingBottom: 40, gap: 8 },
  title: { fontSize: 29, fontWeight: '800', letterSpacing: -1, color: colors.blueDark, marginBottom: 12 },
  list: { paddingVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 52, gap: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  label: { fontSize: 13, color: colors.muted },
  value: { flexShrink: 1, fontSize: 14, fontWeight: '700', color: colors.blueDark },
  signOut: { marginTop: 24 },
  footer: { textAlign: 'center', color: colors.muted, fontSize: 11, paddingTop: 4 },
});
