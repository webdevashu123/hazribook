import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIndianPhone } from '../src/lib/phone';
import {
  decryptField,
  encryptField,
  extractLast4,
  generateInviteCode,
  hashPassword,
  verifyPassword,
} from '../src/lib/crypto';
import { getPermissions } from '../src/lib/rbac';
import { SlidingWindowRateLimiter } from '../src/lib/rateLimit';

describe('Security, Phone, Crypto & RBAC Utils', () => {
  it('normalizes valid Indian mobile numbers to +91XXXXXXXXXX', () => {
    assert.equal(normalizeIndianPhone('9876543210'), '+919876543210');
    assert.equal(normalizeIndianPhone('09876543210'), '+919876543210');
    assert.equal(normalizeIndianPhone('919876543210'), '+919876543210');
    assert.equal(normalizeIndianPhone('+91 98765-43210'), '+919876543210');
    assert.throws(() => normalizeIndianPhone('12345'));
    assert.throws(() => normalizeIndianPhone('5123456789'));
  });

  it('hashes and verifies passwords with scrypt', () => {
    const hash = hashPassword('MySecurePass@2026');
    assert.ok(hash.includes(':'));
    assert.equal(verifyPassword('MySecurePass@2026', hash), true);
    assert.equal(verifyPassword('wrong-password', hash), false);
    assert.equal(verifyPassword('anything', null), false);
  });

  it('encrypts and decrypts sensitive fields with AES-256-GCM', () => {
    const secret = '1234-5678-9012';
    const enc = encryptField(secret);
    assert.ok(enc && enc !== secret);
    assert.equal(decryptField(enc), secret);
    assert.equal(extractLast4(secret), '9012');
  });

  it('generates unambiguous 6-char invite codes', () => {
    const code = generateInviteCode(6);
    assert.equal(code.length, 6);
    assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  });

  it('enforces exact PRD permission matrix', () => {
    const owner = getPermissions('owner');
    assert.equal(owner.canEditLockedEntries, true);
    assert.equal(owner.canSoftDelete, true);
    assert.equal(owner.canManageUsersAndSites, true);

    const munshiDefault = getPermissions('munshi', false);
    assert.equal(munshiDefault.canMarkAttendance, true);
    assert.equal(munshiDefault.canViewRatesAndBalances, false);
    assert.equal(munshiDefault.canRecordMoney, false);
    assert.equal(munshiDefault.canSoftDelete, false);

    const munshiWithRates = getPermissions('munshi', true);
    assert.equal(munshiWithRates.canViewRatesAndBalances, true);

    const accountant = getPermissions('accountant');
    assert.equal(accountant.canMarkAttendance, false);
    assert.equal(accountant.canRecordMoney, true);
    assert.equal(accountant.canManageSettlements, true);
    assert.equal(accountant.canEditLockedEntries, false);
  });

  it('limits requests cleanly in SlidingWindowRateLimiter', () => {
    const lim = new SlidingWindowRateLimiter(3, 1000);
    assert.equal(lim.check('u1', 100).allowed, true);
    assert.equal(lim.check('u1', 200).allowed, true);
    assert.equal(lim.check('u1', 300).allowed, true);
    assert.equal(lim.check('u1', 400).allowed, false);
    assert.equal(lim.check('u2', 400).allowed, true);
    assert.equal(lim.check('u1', 1200).allowed, true);
  });
});
