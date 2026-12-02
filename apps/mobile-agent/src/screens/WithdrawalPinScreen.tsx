import { useCallback, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { WalletPinStatus } from '@surewina/api-client';
import { api, authorized, SessionExpiredError } from '../api';
import { useAuth } from '../auth';
import { messageOf } from '../format';
import { Chips, Field, Notice, Page } from '../layout';
import type { HomeStackProps } from '../routes';
import { colors } from '../theme';
import { ErrorText, PrimaryButton } from '../ui';
import { isBvn, isPin, lagosTime } from '../wallet-logic';

type Mode = 'change' | 'reset';

// Set, change or reset (with BVN) the 4-digit withdrawal PIN.
export function WithdrawalPinScreen({ navigation }: HomeStackProps<'WithdrawalPin'>) {
  const { expire } = useAuth();
  const [status, setStatus] = useState<WalletPinStatus | null>(null);
  const [mode, setMode] = useState<Mode>('change');
  const [current, setCurrent] = useState('');
  const [bvn, setBvn] = useState('');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await authorized(() => api.cba.agentPinStatus()));
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      setError(messageOf(cause, 'Could not load your PIN status.'));
    }
  }, [expire]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const mismatch = confirm.length === 4 && confirm !== pin;
  const ready = !!status && isPin(pin) && pin === confirm && (
    !status.set || (mode === 'change' ? isPin(current) : isBvn(bvn))
  );

  const submit = async () => {
    if (!ready || !status || busy) return;
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const next = !status.set
        ? await authorized(() => api.cba.agentSetPin(pin))
        : mode === 'change'
          ? await authorized(() => api.cba.agentChangePin(current, pin))
          : await authorized(() => api.cba.agentResetPin(bvn, pin));
      setStatus(next);
      setDone(status.set ? 'Your withdrawal PIN has been updated.' : 'Your withdrawal PIN is set.');
      setCurrent(''); setBvn(''); setPin(''); setConfirm('');
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      setError(messageOf(cause, 'Could not save your PIN.'));
    } finally {
      setBusy(false);
    }
  };

  const digits = (set: (v: string) => void) => (t: string) => set(t.replace(/\D/g, ''));

  return (
    <Page eyebrow="SECURITY" title="Withdrawal PIN" onBack={() => navigation.goBack()}>
      {!status ? (
        <View>{error ? <ErrorText message={error} /> : <ActivityIndicator color={colors.blue} />}</View>
      ) : (
        <>
          <Notice
            text={status.set
              ? 'Your PIN protects withdrawals and new bank accounts. Never share it, not even with SureWina staff.'
              : 'Choose a 4-digit PIN. You will need it to withdraw and to add a bank account. Never share it.'}
          />
          {status.lockedUntil ? <Notice tone="bad" text={`Locked after wrong tries until ${lagosTime(status.lockedUntil)}. You can still reset it with your BVN.`} /> : null}
          {done ? <Notice tone="good" text={done} /> : null}

          {status.set ? (
            <Chips
              values={['change', 'reset'] as const}
              selected={mode}
              format={(m) => (m === 'change' ? 'Change PIN' : 'Forgot PIN')}
              onSelect={(m) => { setMode(m); setError(null); setDone(null); }}
            />
          ) : null}

          {status.set && mode === 'change' ? (
            <Field label="Current PIN" value={current} onChangeText={digits(setCurrent)} keyboardType="number-pad" maxLength={4} secureTextEntry />
          ) : null}
          {status.set && mode === 'reset' ? (
            <Field
              label="Your BVN"
              value={bvn}
              onChangeText={digits(setBvn)}
              keyboardType="number-pad"
              maxLength={11}
              secureTextEntry
              hint="The BVN you gave when you were onboarded. Checked, never stored."
            />
          ) : null}
          <Field label={status.set ? 'New PIN' : 'PIN'} value={pin} onChangeText={digits(setPin)} keyboardType="number-pad" maxLength={4} secureTextEntry />
          <Field
            label="Type it again"
            value={confirm}
            onChangeText={digits(setConfirm)}
            keyboardType="number-pad"
            maxLength={4}
            secureTextEntry
            error={mismatch}
            hint={mismatch ? 'The two PINs do not match.' : undefined}
          />
          <ErrorText message={error} />
          <PrimaryButton label={status.set ? 'Save new PIN' : 'Set PIN'} loading={busy} disabled={!ready} onPress={() => { void submit(); }} />
        </>
      )}
    </Page>
  );
}
