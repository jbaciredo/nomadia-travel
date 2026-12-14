/**
 * Checks that the client build output (`.next/static`) contains neither the names nor the values of the server
 * secrets. Prints only file paths and secret names, never values.
 *
 * Usage: npm run build && npm run check:bundle   (reads .env.local for the values)
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";

import { findSecretLeaks, type BundleFile, type SecretToCheck } from "./bundle-secrets";

const STATIC_DIR = join(process.cwd(), ".next", "static");
const EXTENSIONS = new Set([".js", ".css", ".html", ".json"]);
const SECRET_NAMES = ["SUPABASE_SERVICE_ROLE_KEY", "ANTHROPIC_API_KEY"];

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(path);
    return EXTENSIONS.has(extname(entry.name)) ? [path] : [];
  });
}

if (!existsSync(STATIC_DIR)) {
  console.error('Run "npm run build" first.');
  process.exit(1);
}

const files: BundleFile[] = listFiles(STATIC_DIR).map((path) => ({
  path: relative(process.cwd(), path),
  content: readFileSync(path, "utf8"),
}));
const secrets: SecretToCheck[] = SECRET_NAMES.map((name) => ({ name, value: process.env[name] }));

const leaks = findSecretLeaks(files, secrets);
if (leaks.length === 0) {
  console.log(`No secrets found in ${files.length} client files.`);
} else {
  for (const leak of leaks) console.log(`LEAK ${leak.path}: ${leak.secret} (${leak.match})`);
  process.exit(1);
}
