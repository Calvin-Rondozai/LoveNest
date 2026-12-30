/**
 * EcoCash send-money USSD. Whole-dollar totals are included without decimals,
 * while totals with cents open with the merchant number only.
 */

export function merchantLocal(raw: string | undefined): string | null {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (/^07[1-8]\d{7}$/.test(digits)) return digits;
  if (/^2637[1-8]\d{7}$/.test(digits)) return `0${digits.slice(3)}`;
  return null;
}

export function ussdCode(merchant: string, amountCents: number) {
  const amount = amountCents % 100 === 0 ? `*${amountCents / 100}` : '';
  return `*153*1*1*${merchant}${amount}#`;
}
