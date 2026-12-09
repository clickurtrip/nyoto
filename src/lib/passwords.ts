import { randomInt } from 'node:crypto';

// No look-alike characters, so a password is easy to read out over a call.
const CHARS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** A random one-time password to hand to a new account holder. */
export function tempPassword(length = 10): string {
  let out = '';
  for (let i = 0; i < length; i++) out += CHARS[randomInt(CHARS.length)];
  return out;
}
