/**
 * Pure search for server secrets in client build files. Used by `npm run check:bundle`.
 * Results name the file and the secret, never the secret's value.
 */

export type SecretToCheck = { name: string; value: string | undefined };
export type BundleFile = { path: string; content: string };
export type SecretLeak = { path: string; secret: string; match: "name" | "value" };

// Shorter values are not searched: they would match by chance, and real keys are far longer.
const MIN_VALUE_LENGTH = 8;

export function findSecretLeaks(files: BundleFile[], secrets: SecretToCheck[]): SecretLeak[] {
  const leaks: SecretLeak[] = [];
  for (const file of files) {
    for (const secret of secrets) {
      if (file.content.includes(secret.name)) {
        leaks.push({ path: file.path, secret: secret.name, match: "name" });
      }
      const value = secret.value;
      if (value && value.length >= MIN_VALUE_LENGTH && file.content.includes(value)) {
        leaks.push({ path: file.path, secret: secret.name, match: "value" });
      }
    }
  }
  return leaks;
}
