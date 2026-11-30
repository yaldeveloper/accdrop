// Prints an ADMIN_PASSWORD_HASH for the environment: `npm run hash-password` and type the password when asked.
import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline";

const rl = createInterface({ input: process.stdin, output: process.stderr, terminal: true });
rl.stdoutMuted = true;
rl._writeToOutput = (s) => { if (!rl.stdoutMuted || s.includes("Password")) process.stderr.write(s); };
rl.question("Password (12+ characters): ", (pw) => {
  rl.close();
  process.stderr.write("\n");
  if (pw.length < 12) { console.error("Too short: use at least 12 characters for the admin password."); process.exit(1); }
  const N = 16384, r = 8, p = 1, salt = randomBytes(16);
  const key = scryptSync(pw.normalize("NFKC"), salt, 32, { N, r, p, maxmem: 64 * 1024 * 1024 });
  console.log(`scrypt:${N}:${r}:${p}:${salt.toString("base64")}:${key.toString("base64")}`);
});
