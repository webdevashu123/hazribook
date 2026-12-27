import crypto from 'crypto';
import { promisify } from 'util';
import { env } from '../config/env';

const scryptAsync = promisify(crypto.scrypt) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number
) => Promise<Buffer>;

/**
 * Password hashing using Node's built-in scrypt (zero native C++ deps, free forever).
 * Stored format: "<hex-salt>:<hex-derived-key>"
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = (await scryptAsync(password, salt, 64)).toString('hex');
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

export async function verifyPasswordAsync(
  password: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scryptAsync(password, salt, expected.length);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

/** Pre-computed dummy scrypt hash to equalize login timing when a user does not exist (SEC-15). */
const DUMMY_SCRYPT_HASH = hashPassword('hazribook-timing-equalization-dummy');
export async function dummyPasswordVerify(password: string): Promise<void> {
  await verifyPasswordAsync(password, DUMMY_SCRYPT_HASH);
}

/** SHA-256 hex digest for storing refresh tokens & lookup indexes safely. */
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
 * Generate a human-friendly unambiguous uppercase invite code using crypto.randomInt
 * (zero modulo bias — SEC-16). Shared via WhatsApp by Owner to Munshi/Accountant.
 */
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function generateInviteCode(length = 6): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += INVITE_ALPHABET[crypto.randomInt(0, INVITE_ALPHABET.length)];
  }
  return out;
}

/** Generate a uniform 8-char recovery code (XXXX-XXXX) using crypto.randomInt (SEC-16). */
const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function generateRecoveryCodeUniform(): string {
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += RECOVERY_ALPHABET[crypto.randomInt(0, RECOVERY_ALPHABET.length)];
  }
  return `${out.slice(0, 4)}-${out.slice(4, 8)}`;
}

/** Derive a 32-byte AES-256 key via HKDF-SHA256 (SEC-19). */
function getEncKeyV1(): Buffer {
  return Buffer.from(
    crypto.hkdfSync(
      'sha256',
      Buffer.from(env.fieldEncryptionKey, 'utf8'),
      Buffer.from('hazribook-field-enc-salt-v1', 'utf8'),
      Buffer.from('aes-256-gcm-field-key', 'utf8'),
      32
    )
  );
}

/** Legacy unsalted SHA-256 key for reading previously stored rows without data loss. */
function getLegacyEncKey(): Buffer {
  return crypto.createHash('sha256').update(env.fieldEncryptionKey).digest();
}

/**
 * Field-level encryption (AES-256-GCM) for ID numbers and bank account numbers (PRD Section 13).
 * Versioned format: "v1:<iv-b64>.<authTag-b64>.<ciphertext-b64>"
 */
export function encryptField(plainText: string | null | undefined): string | null {
  if (!plainText) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncKeyV1(), iv);
  const enc = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}.${tag.toString('base64')}.${enc.toString('base64')}`;
}

export function decryptField(encrypted: string | null | undefined): string | null {
  if (!encrypted) return null;
  try {
    const isV1 = encrypted.startsWith('v1:');
    const payload = isV1 ? encrypted.slice(3) : encrypted;
    const parts = payload.split('.');
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const key = isV1 ? getEncKeyV1() : getLegacyEncKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64')),
      decipher.final(),
    ]);
    return plain.toString('utf8');
  } catch {
    return null;
  }
}

/** Extract last 4 characters safely (for DPDP-compliant Aadhaar storage). */
export function extractLast4(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\s+/g, '');
  if (!cleaned) return null;
  return cleaned.slice(-4);
}
