import { AppError } from './errors';

/**
 * Normalize Indian mobile numbers to E.164 format (+91XXXXXXXXXX).
 * Accepts: "9876543210", "09876543210", "919876543210", "+91 98765-43210".
 */
export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  let local10 = '';

  if (digits.length === 10) {
    local10 = digits;
  } else if (digits.length === 11 && digits.startsWith('0')) {
    local10 = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    local10 = digits.slice(2);
  } else {
    throw AppError.badRequest(
      'INVALID_PHONE',
      'Enter a valid 10-digit Indian mobile number (+91).'
    );
  }

  if (!/^[6-9]\d{9}$/.test(local10)) {
    throw AppError.badRequest(
      'INVALID_PHONE',
      'Indian mobile number must start with 6, 7, 8, or 9.'
    );
  }

  return `+91${local10}`;
}

export function isValidIndianPhone(raw: string): boolean {
  try {
    normalizeIndianPhone(raw);
    return true;
  } catch {
    return false;
  }
}
