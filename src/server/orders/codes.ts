import { randomBytes } from "crypto";

/**
 * Human-readable order codes like ORD-24A7K9.
 * Alphabet excludes easily-confused characters (0/O, 1/I/L).
 */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

export function generateOrderCode(): string {
  const bytes = randomBytes(CODE_LENGTH);
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `ORD-${code}`;
}
