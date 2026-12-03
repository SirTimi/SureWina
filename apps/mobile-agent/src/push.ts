import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { api, authorized } from './api';

// Push notifications to this terminal (top-ups, results, messages from
// SureWina). Everything also lands in the in-app inbox, so a terminal
// without push (no Firebase set up yet, or notifications turned off)
// still gets every notice when the app is open.

const TOKEN_KEY = 'surewina.agent.push-token.v1';

// Shown even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type PushResult = 'registered' | 'denied' | 'unavailable';

// Ask once, get this device's Expo push token and tell SureWina. Safe to
// call on every start: the server keeps one row per token.
export async function registerForPush(): Promise<PushResult> {
  if (!Device.isDevice) return 'unavailable';
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'SureWina',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 250, 250, 250],
      });
    }

    const current = await Notifications.getPermissionsAsync();
    const status = current.granted ? current.status : (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return 'denied';

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: pushToken } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);

    await authorized(() => api.agents.registerDevice({
      pushToken,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      appVersion: Constants.expoConfig?.version,
    }));
    await SecureStore.setItemAsync(TOKEN_KEY, pushToken);
    return 'registered';
  } catch {
    // Most often: Firebase is not set up for this build yet. The inbox
    // still works; pushes start once it is.
    return 'unavailable';
  }
}

// On sign-out: stop pushes for this agent on this device.
export async function unregisterPush(): Promise<void> {
  try {
    const pushToken = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!pushToken) return;
    await authorized(() => api.agents.removeDevice(pushToken));
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // Best effort; the token moves to whoever signs in next anyway.
  }
}

// Tapping a notification opens the inbox.
export function onNotificationTap(handler: () => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener(() => handler());
  return () => sub.remove();
}
