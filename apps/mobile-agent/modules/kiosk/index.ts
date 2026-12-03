import { requireOptionalNativeModule } from 'expo';

// Kiosk mode (Android). Missing on builds without the native module (and
// on iOS): every call then does nothing, so the app still runs.

type LockState = 'locked' | 'pinned' | 'none';

interface KioskNative {
  isDeviceOwner(): boolean;
  lockState(): LockState;
  canDrawOverlays(): boolean;
  lock(): Promise<boolean>;
  unlock(): Promise<boolean>;
}

const native = requireOptionalNativeModule<KioskNative>('Kiosk');

export const Kiosk = {
  available: !!native,
  isDeviceOwner: (): boolean => native?.isDeviceOwner() ?? false,
  lockState: (): LockState => native?.lockState() ?? 'none',
  canDrawOverlays: (): boolean => native?.canDrawOverlays() ?? false,
  lock: async (): Promise<boolean> => (native ? native.lock() : false),
  unlock: async (): Promise<boolean> => (native ? native.unlock() : false),
};
