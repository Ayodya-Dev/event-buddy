import { normalizePhone, whatsappUrl } from './phone';

describe('phone utilities', () => {
  it('normalizes local Sri Lankan numbers to +94', () => {
    expect(normalizePhone('077 123 4567')).toBe('+94771234567');
    expect(normalizePhone('071-987-6543')).toBe('+94719876543');
    expect(normalizePhone('771234567')).toBe('+94771234567');
    expect(normalizePhone('94771234567')).toBe('+94771234567');
    expect(normalizePhone('+94 77 123 4567')).toBe('+94771234567');
  });

  it('preserves explicit international numbers', () => {
    expect(normalizePhone('+44 7700 900077')).toBe('+447700900077');
    expect(normalizePhone('00971501234567')).toBe('+971501234567');
  });

  it('builds a wa.me URL with optional URL-encoded message', () => {
    expect(whatsappUrl('0771234567')).toBe('https://wa.me/94771234567');
    expect(whatsappUrl('0771234567', 'Hello Royal Award!')).toBe(
      'https://wa.me/94771234567?text=Hello%20Royal%20Award!',
    );
  });
});
