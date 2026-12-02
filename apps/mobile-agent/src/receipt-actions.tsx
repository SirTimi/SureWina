import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, Text, View } from 'react-native';
import type { AgentSalePrint } from '@surewina/api-client';
import { api, authorized, SessionExpiredError } from './api';
import { useAuth } from './auth';
import { messageOf } from './format';
import { printReceipts, printerReady } from './printer';
import { buildSaleReceipts, saleShareText } from './receipt';
import { colors } from './theme';
import { ErrorText, PrimaryButton, TextButton } from './ui';

// Print and share for one sale. Used right after a sale (prints at once)
// and from Sales (reprints, marked REPRINT on the slip).
export function ReceiptActions({
  saleReference,
  autoPrint = false,
  alreadyPrinted = false,
  onLoaded,
}: {
  saleReference: string;
  autoPrint?: boolean;
  // From Sales: the tickets were printed at the sale, so any print is a reprint.
  alreadyPrinted?: boolean;
  onLoaded?: (sale: AgentSalePrint) => void;
}) {
  const { agent, expire } = useAuth();
  const [sale, setSale] = useState<AgentSalePrint | null>(null);
  const [hasPrinter, setHasPrinter] = useState<boolean | null>(null);
  const [printing, setPrinting] = useState(false);
  const [printedCount, setPrintedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const autoPrinted = useRef(false);
  const busy = useRef(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [data, ready] = await Promise.all([
        authorized(() => api.agents.saleForPrint(saleReference)),
        printerReady(),
      ]);
      setSale(data);
      setHasPrinter(ready);
      onLoaded?.(data);
    } catch (cause) {
      if (cause instanceof SessionExpiredError) { expire(cause.message); return; }
      setError(messageOf(cause, 'Could not load the receipt. Check the connection and try again.'));
    }
  }, [saleReference, expire, onLoaded]);

  useEffect(() => { void load(); }, [load]);

  const print = useCallback(async () => {
    if (!sale || !agent || busy.current) return;
    busy.current = true;
    setPrinting(true);
    setError(null);
    setNotice(null);
    try {
      const reprint = alreadyPrinted || printedCount > 0;
      await printReceipts(buildSaleReceipts(sale, agent.agentCode, reprint));
      setPrintedCount((n) => n + 1);
      setNotice(`${sale.tickets.length === 1 ? 'Ticket' : `${sale.tickets.length} tickets`} printed. Hand ${sale.tickets.length === 1 ? 'it' : 'them'} to the customer.`);
    } catch (cause) {
      setError(messageOf(cause, 'Printing failed. Try again.'));
      // The printer may have gone away (paper, cover): check again.
      setHasPrinter(await printerReady());
    } finally {
      busy.current = false;
      setPrinting(false);
    }
  }, [sale, agent, alreadyPrinted, printedCount]);

  // Right after a sale: print without a tap.
  useEffect(() => {
    if (autoPrint && sale && hasPrinter && !autoPrinted.current) {
      autoPrinted.current = true;
      void print();
    }
  }, [autoPrint, sale, hasPrinter, print]);

  const share = useCallback(async () => {
    if (!sale || !agent) return;
    try {
      await Share.share({ message: saleShareText(sale, agent.agentCode) });
    } catch (cause) {
      setError(messageOf(cause, 'Could not open sharing.'));
    }
  }, [sale, agent]);

  if (!sale) {
    return (
      <View style={styles.loading}>
        {error ? (
          <>
            <ErrorText message={error} />
            <TextButton label="Try again" onPress={() => { void load(); }} />
          </>
        ) : (
          <ActivityIndicator color={colors.blue} />
        )}
      </View>
    );
  }

  const printLabel = printing
    ? 'Printing…'
    : alreadyPrinted || printedCount > 0 ? 'Reprint tickets' : 'Print tickets';

  return (
    <View style={styles.actions}>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      <ErrorText message={error} />
      {hasPrinter === false && !error ? (
        <Text style={styles.hint}>No printer on this device. Share the tickets with the customer instead.</Text>
      ) : null}
      {hasPrinter !== false ? (
        <PrimaryButton label={printLabel} loading={printing} onPress={() => { void print(); }} />
      ) : (
        <TextButton label="Check the printer again" onPress={() => { void printerReady().then(setHasPrinter); }} />
      )}
      <TextButton label="Share tickets (WhatsApp, SMS)" disabled={printing} onPress={() => { void share(); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 16, alignItems: 'center', gap: 8 },
  actions: { gap: 8 },
  notice: { fontSize: 13, lineHeight: 20, color: colors.success, fontWeight: '700' },
  hint: { fontSize: 13, lineHeight: 20, color: colors.muted },
});
