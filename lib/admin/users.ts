import { randomUUID } from "node:crypto";
import { readJson, updateJson } from "./store.ts";

/** One dashboard account, stored in admin-users.json (private: it holds password hashes). */
export type User = {
  id: string;
  email: string;
  name: string;
  role: "OWNER" | "STAFF";
  /** argon2id hash, never the password itself. */
  passwordHash: string;
  totpSecret: string | null;
  totpEnabled: boolean;
  /** Last accepted phone-code time step, so a code cannot be used twice. */
  totpLastStep: number;
  mustChangePassword: boolean;
  failedLogins: number;
  lockedUntil: string | null;
  disabled: boolean;
  /** Raised on logout and password change: every older session cookie stops working. */
  sessionVersion: number;
  createdAt: string;
};

type UsersFile = { users: User[] };

const KEY = "admin-users.json";

export async function listUsers(): Promise<User[]> {
  return (await readJson<UsersFile>(KEY, () => ({ users: [] }))).users;
}

export async function findUser(predicate: (user: User) => boolean) {
  return (await listUsers()).find(predicate) ?? null;
}

/** Changes the users file safely (concurrent saves are retried, not lost). */
export function updateUsers<R>(change: (users: User[]) => R | Promise<R>): Promise<R> {
  return updateJson<UsersFile, R>(KEY, () => ({ users: [] }), (file) => change(file.users));
}

export function newUser(fields: Pick<User, "email" | "name" | "role" | "passwordHash"> & Partial<User>): User {
  return {
    id: randomUUID(),
    totpSecret: null,
    totpEnabled: false,
    totpLastStep: 0,
    mustChangePassword: true,
    failedLogins: 0,
    lockedUntil: null,
    disabled: false,
    sessionVersion: 1,
    createdAt: new Date().toISOString(),
    ...fields,
  };
}

/** What the dashboard may see of an account (never the hash or the phone-code secret). */
export const publicUser = ({ id, email, name, role, totpEnabled, mustChangePassword, disabled, lockedUntil, createdAt }: User) => ({
  id,
  email,
  name,
  role,
  totpEnabled,
  mustChangePassword,
  disabled,
  lockedUntil,
  createdAt,
});
