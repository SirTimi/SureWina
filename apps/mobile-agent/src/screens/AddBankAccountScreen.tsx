import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api, authorized, SessionExpiredError } from '../api';
import { useAuth } from '../auth';
import { messageOf } from '../format';
import { Field, Notice, Page, layout } from '../layout';
import type { HomeStackProps } from '../routes';
import { colors } from '../theme';
import { ErrorText, PrimaryButton, TextButton, shared } from '../ui';
import { isAccountNumber, isBvn, isPin } from '../wallet-logic';

type Bank = { code: string; name: string };

// Save a bank account for withdrawals. It must be in the agent's own name:
// SureWina checks it against the BVN (not stored). Usable after a short wait.
export function AddBankAccountScreen({ navigation }: HomeStackProps<'AddBankAccount'>) {
  const { expire } = useAuth();
  const [banks, setBanks] = useState<Bank[] | null>(null);
  const [search, setSearch] = useState('');
  const [bank, setBank] = useState<Bank | null>(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [bvn, setBvn] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    authorized(() => api.cba.agentBanks())
      .then((r) => setBanks(r.banks))
      .catch((cause) => {
        if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
        setBanks([]);
        setError(messageOf(cause, 'Could not load the list of banks.'));
      });
  }, [expire]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!banks || !q) return [];
    return banks.filter((b) => b.name.toLowerCase().includes(q)).slice(0, 8);
  }, [banks, search]);

  const ready = !!bank && isAccountNumber(accountNumber) && isBvn(bvn) && isPin(pin);

  const save = async () => {
    if (!ready || !bank || busy) return;
    setBusy(true);
    setError(null);
    try {
      await authorized(() => api.cba.agentAddWithdrawalAccount({
        bankCode: bank.code, bankName: bank.name, accountNumber, bvn, pin,
      }));
      navigation.goBack();
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      setError(messageOf(cause, 'We could not save this account.'));
    } finally {
      setPin('');
      setBusy(false);
    }
  };

  return (
    <Page eyebrow="WITHDRAWALS" title="Add bank account" onBack={() => navigation.goBack()} backLabel="Withdraw">
      <Notice text="The account must be in your own name. We check it against your BVN; your BVN is not stored." />

      {bank ? (
        <View style={[shared.card, layout.row]}>
          <View style={layout.rowMain}>
            <Text style={layout.rowMeta}>Bank</Text>
            <Text style={layout.rowTitle}>{bank.name}</Text>
          </View>
          <TextButton label="Change" onPress={() => { setBank(null); setSearch(''); }} />
        </View>
      ) : banks === null ? (
        <ActivityIndicator color={colors.blue} />
      ) : (
        <>
          <Field label="Bank" value={search} onChangeText={setSearch} placeholder="Type your bank's name" autoCapitalize="none" />
          {matches.length > 0 ? (
            <View style={shared.card}>
              {matches.map((b, i) => (
                <Pressable
                  key={b.code}
                  accessibilityRole="button"
                  onPress={() => { setBank(b); setSearch(''); }}
                  style={[styles.bank, i < matches.length - 1 && layout.divider]}
                >
                  <Text style={layout.rowTitle}>{b.name}</Text>
                </Pressable>
              ))}
            </View>
          ) : search.trim() ? <Text style={layout.rowMeta}>No bank matches “{search.trim()}”.</Text> : null}
        </>
      )}

      <Field
        label="Account number"
        value={accountNumber}
        onChangeText={(t) => setAccountNumber(t.replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={10}
        placeholder="10 digits"
      />
      <Field
        label="Your BVN"
        value={bvn}
        onChangeText={(t) => setBvn(t.replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={11}
        secureTextEntry
        placeholder="11 digits"
      />
      <Field
        label="Withdrawal PIN"
        value={pin}
        onChangeText={(t) => setPin(t.replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={4}
        secureTextEntry
      />
      <ErrorText message={error} />
      <PrimaryButton label="Save account" loading={busy} disabled={!ready} onPress={() => { void save(); }} />
    </Page>
  );
}

const styles = StyleSheet.create({
  bank: { paddingVertical: 14 },
});
