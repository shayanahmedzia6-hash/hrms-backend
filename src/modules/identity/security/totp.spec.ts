import { describe, expect, it } from 'vitest';
import { base32Encode, matchTotpStep, totpCode } from './totp.js';

describe('TOTP', () => {
  const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

  it('matches the RFC 6238 SHA1 time-step example truncated to 6 digits', () => {
    expect(base32Encode(Buffer.from('12345678901234567890'))).toBe(rfcSecret);
    expect(totpCode(rfcSecret, 1)).toBe('287082');
  });

  it('accepts a small clock skew but never reuses a consumed code', () => {
    const code = totpCode(rfcSecret, 100);
    expect(matchTotpStep(rfcSecret, code, 100 * 30_000)).toBe(100);
    expect(matchTotpStep(rfcSecret, code, 101 * 30_000)).toBe(100);
    expect(matchTotpStep(rfcSecret, code, 100 * 30_000, 100)).toBeNull();
  });
});
