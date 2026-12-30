import { describe, expect, it } from 'vitest';
import { ussdCode } from '../src/lib/ecocash.js';

describe('EcoCash USSD', () => {
  it('includes whole-dollar amounts without decimals', () => {
    expect(ussdCode('0771234567', 1500)).toBe('*153*1*1*0771234567*15#');
    expect(ussdCode('0771234567', 100)).toBe('*153*1*1*0771234567*1#');
  });

  it('skips the amount when the total has cents', () => {
    expect(ussdCode('0771234567', 450)).toBe('*153*1*1*0771234567#');
    expect(ussdCode('0771234567', 1550)).toBe('*153*1*1*0771234567#');
    expect(ussdCode('0771234567', 455)).toBe('*153*1*1*0771234567#');
  });
});
