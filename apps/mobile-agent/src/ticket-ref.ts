// A ticket reference from whatever the agent scanned or typed: the QR on
// our printed tickets holds the public check link
// (https://surewina.com/lookup?ref=SW-XXXX-XXXX); older tickets and typed
// entries hold the bare reference.

const TICKET_REF = /^SW-[A-Z0-9]{2,5}-[A-Z0-9]{2,5}$/;

export function isTicketRef(value: string): boolean {
  return TICKET_REF.test(value);
}

export function extractTicketRef(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;

  const fromQuery = /[?&]ref=([^&#\s]+)/i.exec(text);
  const candidate = (fromQuery ? decodeURIComponent(fromQuery[1]) : text).trim().toUpperCase();
  if (isTicketRef(candidate)) return candidate;

  // A typed reference with spaces instead of dashes, or none at all.
  const compact = candidate.replace(/[\s-]+/g, '');
  const loose = /^SW([A-Z0-9]{4})([A-Z0-9]{4})$/.exec(compact);
  return loose ? `SW-${loose[1]}-${loose[2]}` : null;
}
