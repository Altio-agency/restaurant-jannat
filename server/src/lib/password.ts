import { randomBytes } from "node:crypto";
import argon2 from "argon2";

// argon2id with OWASP's recommended minimum cost (19 MiB, 2 passes).
const OPTIONS = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string) => argon2.hash(password, OPTIONS);

export const verifyPassword = (hash: string, password: string) => argon2.verify(hash, password).catch(() => false);

/** A real hash of a random value, checked when the email is unknown so both cases take the same time. */
let dummyHash: Promise<string> | undefined;
export const dummyVerify = async (password: string) => {
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  await verifyPassword(await dummyHash, password);
  return false;
};

/** Readable temporary password, e.g. "kz7p-m3qa-x9tf" (no 0/o/1/l to avoid typos). */
export function temporaryPassword() {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(12);
  const chars = [...bytes].map((byte) => alphabet[byte % alphabet.length]);
  return [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8, 12)].map((group) => group.join("")).join("-");
}

/** Rules for passwords people choose: long enough, not only one kind of character. */
export function passwordProblem(password: string): string | null {
  if (password.length < 12) return "Le mot de passe doit faire au moins 12 caractères.";
  if (password.length > 200) return "Le mot de passe est trop long.";
  if (new Set(password).size < 6) return "Le mot de passe est trop simple.";
  return null;
}
