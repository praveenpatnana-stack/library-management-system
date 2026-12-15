import crypto from 'crypto';

export function generateBookCode(): string {
  const random = crypto.randomBytes(2).toString('hex').toUpperCase();
  const stamp = Date.now().toString().slice(-4);
  return `BK-${stamp}${random}`;
}

export function generateMemberCode(): string {
  const random = crypto.randomBytes(2).toString('hex').toUpperCase();
  const stamp = Date.now().toString().slice(-4);
  return `MEM-${stamp}${random}`;
}

export function generateTransactionCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const random = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `TXN-${y}${m}${d}-${random}`;
}
