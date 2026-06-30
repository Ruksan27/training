import crypto from 'crypto';
import { cookies } from 'next/headers';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const KEY_LENGTH = 32;

// Get a 32-byte key from the session secret
function getSessionSecret(): Buffer {
  const secret = process.env.SESSION_SECRET || 'sanga_super_secret_session_encryption_key_32_bytes_long_!';
  return crypto.scryptSync(secret, 'sanga-salt-string', KEY_LENGTH);
}

/**
 * Hash a password using scrypt
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Verify a password against a stored hash
 */
export function verifyPassword(password: string, storedValue: string): boolean {
  const [salt, originalHash] = storedValue.split(':');
  if (!salt || !originalHash) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return hash === originalHash;
}

/**
 * Encrypt session data into a secure token
 */
export function encryptSession(data: any): string {
  const key = getSessionSecret();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const tag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${tag}:${encrypted}`;
}

/**
 * Decrypt a session token
 */
export function decryptSession(token: string): any | null {
  try {
    const [ivHex, tagHex, encryptedHex] = token.split(':');
    if (!ivHex || !tagHex || !encryptedHex) return null;
    
    const key = getSessionSecret();
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    
    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return JSON.parse(decrypted);
  } catch (error) {
    return null;
  }
}

/**
 * Get the current logged in user from cookies (Server Component / Route Handler helper)
 */
export async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('sanga_session');
  if (!sessionCookie) return null;
  return decryptSession(sessionCookie.value);
}
