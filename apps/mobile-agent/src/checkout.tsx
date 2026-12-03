import { useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { naira } from './format';
import { Icon } from './icons';
import { colors } from './theme';

// Monnify's payment page, shown inside the app. When Monnify finishes it
// sends the payer to SureWina's funding callback; we stop there, close the
// page and let the wallet check the result, so the agent never leaves the
// app or lands on a website.

const CALLBACK_PATH = '/wallet/funding/callback';

export function isFundingCallback(url: string): boolean {
  return url.includes(CALLBACK_PATH);
}

export function InAppCheckout({ url, amountNgn, onFinished, onCancel }: {
  url: string | null;
  amountNgn: number;
  onFinished: () => void;
  onCancel: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  return (
    <Modal visible={!!url} animationType="slide" onRequestClose={onCancel} onShow={() => { setLoading(true); setFailed(false); }}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.bar}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close payment" onPress={onCancel} style={styles.close}>
            <Icon name="close" color={colors.blueDark} />
          </Pressable>
          <View style={styles.barText}>
            <Text style={styles.barTitle}>Top up {naira(amountNgn)}</Text>
            <View style={styles.secure}>
              <Icon name="lock" size={13} color={colors.success} />
              <Text style={styles.secureText}>Secure payment by Monnify</Text>
            </View>
          </View>
        </View>
        {url ? (
          <WebView
            source={{ uri: url }}
            style={styles.web}
            originWhitelist={['https://*', 'http://*']}
            onShouldStartLoadWithRequest={(req) => {
              if (isFundingCallback(req.url)) {
                onFinished();
                return false;
              }
              // Bank apps and USSD open in their own app, then come back.
              if (!/^https?:/i.test(req.url)) {
                void Linking.openURL(req.url).catch(() => undefined);
                return false;
              }
              return true;
            }}
            onLoadEnd={() => setLoading(false)}
            onError={() => { setLoading(false); setFailed(true); }}
            setSupportMultipleWindows={false}
            javaScriptEnabled
            domStorageEnabled
            thirdPartyCookiesEnabled
          />
        ) : null}
        {loading && !failed ? (
          <View style={styles.overlay} pointerEvents="none">
            <ActivityIndicator size="large" color={colors.blue} />
          </View>
        ) : null}
        {failed ? (
          <View style={styles.overlay}>
            <Icon name="wifi-off" size={40} color={colors.muted} />
            <Text style={styles.failText}>The payment page did not load. Check the internet connection, close this and try again.</Text>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  barText: { flex: 1, gap: 2 },
  barTitle: { fontSize: 16, fontWeight: '800', color: colors.blueDark },
  secure: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  secureText: { fontSize: 12, color: colors.success, fontWeight: '700' },
  web: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFillObject, top: 61, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28, backgroundColor: 'rgba(255,255,255,0.92)' },
  failText: { fontSize: 14, lineHeight: 21, color: colors.text, textAlign: 'center' },
});
