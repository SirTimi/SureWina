import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Icon } from './icons';
import { colors } from './theme';
import { extractTicketRef } from './ticket-ref';
import { PrimaryButton, TextButton } from './ui';

// Full-screen QR scanner for SureWina tickets. Reads the ticket reference
// out of the code and hands it back once; anything that is not a ticket
// is ignored with a hint, so a stray code does not end the scan.
export function TicketScanner({ visible, onResult, onClose }: {
  visible: boolean;
  onResult: (ticketRef: string) => void;
  onClose: () => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const done = useRef(false);

  const handle = (data: string) => {
    if (done.current) return;
    const ref = extractTicketRef(data);
    if (!ref) {
      setHint('That code is not a SureWina ticket. Scan the QR on the ticket.');
      return;
    }
    done.current = true;
    onResult(ref);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onShow={() => { done.current = false; setHint(null); }}
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        {!permission ? null : !permission.granted ? (
          <SafeAreaView style={styles.ask}>
            <Icon name="camera-outline" size={48} color={colors.white} />
            <Text style={styles.askTitle}>Camera needed to scan tickets</Text>
            <Text style={styles.askText}>SureWina only uses the camera while this scanner is open.</Text>
            {permission.canAskAgain ? (
              <PrimaryButton label="Allow camera" onPress={() => { void requestPermission(); }} />
            ) : (
              <Text style={styles.askText}>Camera access is off. Turn it on for SureWina Agent in the terminal's Settings, or type the ticket reference instead.</Text>
            )}
            <TextButton label="Type the reference instead" onPress={onClose} />
          </SafeAreaView>
        ) : (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torch}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={visible ? ({ data }) => handle(data) : undefined}
            />
            <SafeAreaView style={styles.overlay} pointerEvents="box-none">
              <View style={styles.topBar}>
                <Pressable accessibilityRole="button" accessibilityLabel="Close scanner" onPress={onClose} style={styles.round}>
                  <Icon name="close" color={colors.white} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={torch ? 'Turn light off' : 'Turn light on'}
                  onPress={() => setTorch((t) => !t)}
                  style={styles.round}
                >
                  <Icon name={torch ? 'flashlight-off' : 'flashlight'} color={colors.white} />
                </Pressable>
              </View>
              <View style={styles.frame} pointerEvents="none" />
              <View style={styles.caption}>
                <Text style={styles.captionText}>{hint ?? 'Point at the QR code on the ticket'}</Text>
              </View>
            </SafeAreaView>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  ask: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14, backgroundColor: colors.blueDark },
  askTitle: { color: colors.white, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  askText: { color: '#D6E2FF', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  overlay: { flex: 1, justifyContent: 'space-between', alignItems: 'center' },
  topBar: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', padding: 16 },
  round: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center', justifyContent: 'center',
  },
  frame: { width: 250, height: 250, borderRadius: 24, borderWidth: 3, borderColor: colors.yellow },
  caption: { marginBottom: 40, marginHorizontal: 24, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 16, paddingVertical: 12 },
  captionText: { color: colors.white, fontSize: 15, fontWeight: '700', textAlign: 'center' },
});
