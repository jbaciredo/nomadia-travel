import { describe, expect, it } from "vitest";

import { findSecretLeaks, type BundleFile, type SecretToCheck } from "./bundle-secrets";

const SERVICE_VALUE = "test-service-role-value-123";
const MODEL_VALUE = "test-model-key-value-456";

const secrets: SecretToCheck[] = [
  { name: "SUPABASE_SERVICE_ROLE_KEY", value: SERVICE_VALUE },
  { name: "ANTHROPIC_API_KEY", value: MODEL_VALUE },
];

describe("findSecretLeaks", () => {
  it("returns nothing for clean files", () => {
    const files: BundleFile[] = [{ path: "a.js", content: "console.log('hello')" }];
    expect(findSecretLeaks(files, secrets)).toEqual([]);
  });

  it("finds a secret's name", () => {
    const files: BundleFile[] = [{ path: "a.js", content: "process.env.ANTHROPIC_API_KEY" }];
    expect(findSecretLeaks(files, secrets)).toEqual([{ path: "a.js", secret: "ANTHROPIC_API_KEY", match: "name" }]);
  });

  it("finds a secret's value", () => {
    const files: BundleFile[] = [{ path: "a.js", content: `const k = "${SERVICE_VALUE}";` }];
    expect(findSecretLeaks(files, secrets)).toEqual([
      { path: "a.js", secret: "SUPABASE_SERVICE_ROLE_KEY", match: "value" },
    ]);
  });

  it("does not search values that are missing, empty or shorter than 8 characters", () => {
    const files: BundleFile[] = [{ path: "a.js", content: "short abc1234 x" }];
    const weak: SecretToCheck[] = [
      { name: "SUPABASE_SERVICE_ROLE_KEY", value: "abc1234" },
      { name: "ANTHROPIC_API_KEY", value: undefined },
      { name: "OTHER_SECRET", value: "" },
    ];
    expect(findSecretLeaks(files, weak)).toEqual([]);
  });

  it("reports one leak per path, secret and match, in file order then secret order", () => {
    const files: BundleFile[] = [
      { path: "first.js", content: `${MODEL_VALUE} ${MODEL_VALUE} SUPABASE_SERVICE_ROLE_KEY` },
      { path: "second.js", content: `ANTHROPIC_API_KEY=${MODEL_VALUE}` },
    ];
    expect(findSecretLeaks(files, secrets)).toEqual([
      { path: "first.js", secret: "SUPABASE_SERVICE_ROLE_KEY", match: "name" },
      { path: "first.js", secret: "ANTHROPIC_API_KEY", match: "value" },
      { path: "second.js", secret: "ANTHROPIC_API_KEY", match: "name" },
      { path: "second.js", secret: "ANTHROPIC_API_KEY", match: "value" },
    ]);
  });

  it("never includes the secret value in the result", () => {
    const files: BundleFile[] = [{ path: "a.js", content: `${SERVICE_VALUE}${MODEL_VALUE}` }];
    const serialized = JSON.stringify(findSecretLeaks(files, secrets));
    expect(serialized).not.toContain(SERVICE_VALUE);
    expect(serialized).not.toContain(MODEL_VALUE);
  });
});
