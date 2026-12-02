import { NativeModules, Platform } from 'react-native';
import NyxPrinter, { BitmapType, PrintAlign } from 'nyx-printer-react-native';
import { printable, type Align, type ReceiptCommand } from './receipt';
import { RECEIPT_LOGO_PNG_BASE64 } from './receipt-logo';

// The terminal's built-in thermal printer (Noryox printer service). On a
// phone without it every call fails cleanly and the app offers Share.

const ALIGN: Record<Align, PrintAlign> = {
  left: PrintAlign.LEFT,
  center: PrintAlign.CENTER,
  right: PrintAlign.RIGHT,
};

// Text styles in the printer service: 0 normal, 1 bold (exposed by our
// patch, patches/nyx-printer-react-native@1.0.2.patch).
const STYLE_BOLD = 1;
const RULE = '--------------------------------';

// The printer's own status codes, in words an agent can act on.
const STATUS_MESSAGES: Record<number, string> = {
  [-1201]: 'The printer cover is open. Close it and try again.',
  [-1202]: 'The printer could not take this receipt. Try again.',
  [-1203]: 'The printer is out of paper. Load a new roll and reprint.',
  [-1204]: 'The printer is too hot. Wait a minute and reprint.',
  [-1206]: 'The printer is still busy. Wait a moment and reprint.',
  [-1209]: 'The battery is too low to print. Charge the terminal and reprint.',
};

export class PrinterError extends Error {}

function hasNativePrinter(): boolean {
  return Platform.OS === 'android' && !!NativeModules.NyxPrinter;
}

function explain(error: unknown): PrinterError {
  const code = Number((error as { code?: unknown })?.code);
  if (Number.isFinite(code) && STATUS_MESSAGES[code]) return new PrinterError(STATUS_MESSAGES[code]);
  const message = error instanceof Error ? error.message : '';
  if (/not bind|service/i.test(message)) {
    return new PrinterError('No printer found on this device. Use Share to send the tickets instead.');
  }
  return new PrinterError(message ? `Printing failed: ${message}` : 'Printing failed. Try again.');
}

// True when this device has a working printer service right now.
export async function printerReady(): Promise<boolean> {
  if (!hasNativePrinter()) return false;
  try {
    const status = await NyxPrinter.getPrinterStatus();
    return status === 0;
  } catch {
    return false;
  }
}

async function checkStatus(): Promise<void> {
  if (!hasNativePrinter()) {
    throw new PrinterError('No printer found on this device. Use Share to send the tickets instead.');
  }
  let status: number;
  try {
    status = await NyxPrinter.getPrinterStatus();
  } catch (error) {
    throw explain(error);
  }
  if (status !== 0) throw new PrinterError(STATUS_MESSAGES[status] ?? 'The printer is not ready. Try again.');
}

async function send(command: ReceiptCommand): Promise<void> {
  switch (command.kind) {
    case 'logo':
      await NyxPrinter.printBitmap(RECEIPT_LOGO_PNG_BASE64, BitmapType.BLACK_WHITE, PrintAlign.CENTER);
      return;
    case 'text':
      await NyxPrinter.printText(printable(command.text), {
        textSize: command.size ?? 24,
        align: ALIGN[command.align ?? 'left'],
        ...(command.bold ? { style: STYLE_BOLD } : {}),
      });
      return;
    case 'pair':
      await NyxPrinter.printTableText(
        [printable(command.label), printable(command.value)],
        [2, 3],
        [{ textSize: 22, align: PrintAlign.LEFT }, { textSize: 22, align: PrintAlign.RIGHT }],
      );
      return;
    case 'rule':
      await NyxPrinter.printText(RULE, { textSize: 24, align: PrintAlign.CENTER });
      return;
    case 'qr':
      await NyxPrinter.printQrCode(command.data, command.size, command.size, PrintAlign.CENTER);
      return;
    case 'feed':
      await NyxPrinter.printEndAutoOut();
      return;
  }
}

// Prints the slips in order. Stops at the first failure and says which
// slip it was on, so the agent knows where to reprint from.
export async function printReceipts(slips: ReceiptCommand[][]): Promise<void> {
  await checkStatus();
  for (let i = 0; i < slips.length; i++) {
    try {
      for (const command of slips[i]) await send(command);
    } catch (error) {
      const reason = explain(error);
      throw new PrinterError(
        slips.length > 1 ? `Stopped at ticket ${i + 1} of ${slips.length}. ${reason.message}` : reason.message,
      );
    }
  }
}
