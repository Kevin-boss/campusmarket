import crypto from 'node:crypto';

const algorithm = 'aes-256-gcm';

function key() {
  const secret = process.env.SESSION_SECRET || 'local-only-development-secret-change-me';
  return crypto.createHash('sha256').update(secret).digest();
}

export function encrypt(value) {
  if (!value) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(algorithm, key(), iv);
  const ciphertext = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, ciphertext].map((part) => part.toString('base64url')).join('.');
}

export function decrypt(payload) {
  if (!payload) return '';
  try {
    const [ivText, tagText, dataText] = payload.split('.');
    const decipher = crypto.createDecipheriv(algorithm, key(), Buffer.from(ivText, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(dataText, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export function safeEqual(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
