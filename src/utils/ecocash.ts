import { Linking } from 'react-native';

/**
 * EcoCash send-money USSD. Whole-dollar totals are included without decimals, for example
 * *153*1*1*0771234567*15#. Totals with cents skip the amount and open with the merchant number only.
 */
export function ussdCode(merchant: string, amountCents: number) {
  const digits = merchant.replace(/\D/g, '');
  const amount = amountCents % 100 === 0 ? `*${amountCents / 100}` : '';
  return `*153*1*1*${digits}${amount}#`;
}

export function formatMerchant(merchant: string) {
  const d = merchant.replace(/\D/g, '');
  if (d.length !== 10) return merchant;
  return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
}

export async function openEcoCashUssd(merchant: string, amountCents: number) {
  const code = ussdCode(merchant, amountCents);
  const url = `tel:${code.replace(/#/g, '%23')}`;
  try {
    await Linking.openURL(url);
  } catch {
    // User can type the code from the on-screen instructions.
  }
}
