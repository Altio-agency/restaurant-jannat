/**
 * The dashboard is on when ADMIN_SESSION_SECRET is set (32+ random characters).
 * ADMIN_TOTP_REQUIRED=false lets accounts sign in without the phone code
 * (temporary exception to the playbook, see docs/decisions.md).
 */
const WEAK = ["change-me", "changeme", "secret", "password", "placeholder"];

export function adminSecret(): string | null {
  const value = process.env.ADMIN_SESSION_SECRET ?? "";
  if (value.length < 32 || WEAK.some((weak) => value.toLowerCase().includes(weak))) return null;
  return value;
}

export const adminEnabled = () => adminSecret() !== null;

export const totpRequired = () => process.env.ADMIN_TOTP_REQUIRED !== "false";
