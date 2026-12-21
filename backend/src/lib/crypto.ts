import crypto from 'crypto';
import { env } from '../config/env';

/**
 * Password hashing using Node's built-in scrypt (zero native C++ deps, free forever).
 * Stored format: "<hex-salt>:<hex-derived-key>"
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

/** SHA-256 hex digest for storing refresh tokens safely (never store raw tokens). */
export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/** Generate an opaque random token (URL-safe base64). */
export function generateOpaqueToken(bytes = 48): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

/** Generate a UUIDv4 (compatible with client-generated IDs). */
export function newId(): string {
  return crypto.randomUUID();
}

/**
 * Generate a human-friendly 6-char uppercase invite code (no ambiguous 0/O/1/I).
 * Shared via WhatsApp by Owner to Munshi/Accountant — zero SMS OTP cost!
 */
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function generateInviteCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return out;
}

/** Derive a 32-byte AES-256 key from the configured passphrase. */
function getEncKey(): Buffer {
  return crypto.createHash('sha256').update(env.fieldEncryptionKey).digest();
}

/**
 * Field-level encryption (AES-256-GCM) for ID numbers and bank account numbers (PRD Section 13).
 * Format: "<iv-b64>.<authTag-b64>.<ciphertext-b64>"
 */
export function encryptField(plainText: string | null | undefined): string | null {
  if (!plainText) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncKey(), iv);
  const enc = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${enc.toString('base64')}`;
}

export function decryptField(encrypted: string | null | undefined): string | null {
  if (!encrypted) return null;
  const parts = encrypted.split('.');
  if (parts.length !== 3) return null;
  const [ivB64, tagB64, dataB64] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncKey(),
    Buffer.from(ivB64, 'base64')
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]);
  return plain.toString('utf8');
}

/** Extract last 4 characters safely (for DPDP-compliant Aadhaar storage). */
export function extractLast4(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\s+/g, '');
  if (!cleaned) return null;
  return cleaned.slice(-4);
}
