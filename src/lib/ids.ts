import { customAlphabet } from 'nanoid';

const id = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 16);
// No look-alike characters (0/o, 1/l/i) so links are easy to read out over a call.
const tok = customAlphabet('abcdefghjkmnpqrstuvwxyz23456789', 12);

export const newId = () => id();
export const newToken = () => tok();
