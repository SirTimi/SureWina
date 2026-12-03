import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import * as Device from 'expo-device';
import { Kiosk } from '../modules/kiosk';
import { api, authorized } from './api';

// Keeps a provisioned terminal (SureWina is its device owner) locked to
// the app. A field supervisor can unlock it for 15 minutes with the
// supervisor PIN (checked by SureWina, audited); it locks itself again
// after that, on restart, or with "Lock now".

const CHECK_MS = 30_000;
let unlockedUntil = 0;
const listeners = new Set<(until: number) => void>();

function setUnlockedUntil(until: number) {
  unlockedUntil = until;
  listeners.forEach((l) => l(until));
}

export function kioskManaged(): boolean {
  return Kiosk.available && Kiosk.isDeviceOwner();
}

async function enforce(): Promise<void> {
  if (!kioskManaged()) return;
  if (Date.now() < unlockedUntil) return;
  if (unlockedUntil !== 0) setUnlockedUntil(0);
  if (Kiosk.lockState() !== 'locked') {
    try {
      await Kiosk.lock();
    } catch {
      // The activity may be between states; the next check tries again.
    }
  }
}

// Mounted once at the app root.
export function useKioskGuard(): void {
  useEffect(() => {
    void enforce();
    const timer = setInterval(() => void enforce(), CHECK_MS);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void enforce(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, []);
}

// For the Account screen: when (if) the terminal is unlocked until.
export function useKioskStatus(): { managed: boolean; unlockedUntil: number } {
  const [until, setUntil] = useState(unlockedUntil);
  useEffect(() => {
    listeners.add(setUntil);
    return () => { listeners.delete(setUntil); };
  }, []);
  return { managed: kioskManaged(), unlockedUntil: until };
}

export async function supervisorUnlock(pin: string): Promise<number> {
  const terminal = [Device.manufacturer, Device.modelName].filter(Boolean).join(' ') || undefined;
  const result = await authorized(() => api.agents.kioskUnlock(pin, terminal));
  setUnlockedUntil(Date.parse(result.until));
  await Kiosk.unlock();
  return unlockedUntil;
}

export async function lockNow(): Promise<void> {
  setUnlockedUntil(0);
  await enforce();
}
