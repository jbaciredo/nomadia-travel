import { vi } from "vitest";

// `server-only` throws when imported outside a React Server Components build. Unit tests import server modules
// directly, so the guard is replaced with an empty module here.
vi.mock("server-only", () => ({}));
