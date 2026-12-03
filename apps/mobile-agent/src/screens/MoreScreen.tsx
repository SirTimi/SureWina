import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Updates from 'expo-updates';
import { useAuth } from '../auth';
import { Icon } from '../icons';
import { colors } from '../theme';
import { TextButton, shared } from '../ui';

const PACKAGE = Constants.expoConfig?.android?.package ?? 'com.surewina.agent';

// Who is signed in on this terminal, starting the app on power-on, the app
// version (for support calls), and sign-out.
export function MoreScreen() {
  const { agent, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [updateNote, setUpdateNote] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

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
