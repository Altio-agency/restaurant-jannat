// Creates (or resets) a dashboard owner account in the JSON store:
//   npm run admin:owner -- you@example.com "Your name" "a-password-of-12+-chars"
// Uses Vercel Blob when BLOB_READ_WRITE_TOKEN is set (e.g. after `vercel env pull`), else data/admin-users.json.
import { hashPassword, passwordProblem } from "../server/src/lib/password.ts";
import { newUser, updateUsers } from "../lib/admin/users.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No local file: use the real environment.
}

const [email, name, password] = process.argv.slice(2);
if (!email || !name || !password) {
  console.error('Usage: npm run admin:owner -- email "Name" "password"');
  process.exit(1);
}
const problem = passwordProblem(password);
if (problem) {
  console.error(problem);
  process.exit(1);
}

const passwordHash = await hashPassword(password);
const created = await updateUsers((users) => {
  const existing = users.find((user) => user.email === email.toLowerCase());
  if (existing) {
    Object.assign(existing, { name, role: "OWNER", passwordHash, mustChangePassword: false, disabled: false, failedLogins: 0, lockedUntil: null });
    existing.sessionVersion += 1;
    return false;
  }
  users.push(newUser({ email: email.toLowerCase(), name, role: "OWNER", passwordHash, mustChangePassword: false }));
  return true;
});
console.log(`${created ? "Created" : "Updated"} owner ${email.toLowerCase()} (${process.env.BLOB_READ_WRITE_TOKEN ? "Vercel Blob" : "data/"}).`);
