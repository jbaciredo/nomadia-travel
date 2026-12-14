// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { retryClassification, type RetryResult } from "@/app/admin/actions";
import { UnclassifiedPanel } from "@/components/admin/unclassified-panel";

vi.mock("@/app/admin/actions", () => ({ retryClassification: vi.fn() }));

beforeEach(() => {
  vi.mocked(retryClassification).mockReset().mockResolvedValue({ ok: true, state: "unclassified", categorySlug: null });
});
afterEach(cleanup);

const categories = [{ slug: "billing", name: "Billing and payments", ownerId: "o1", ownerName: "Test Billing" }];
const ticket = (id: string, classificationError: string | null = "The model call timed out.") => ({
  id,
  subject: `Subject ${id}`,
  fromName: `Sender ${id}`,
  receivedLabel: "4 Feb, 09:12",
  classificationError,
});
const three = [ticket("a"), ticket("b"), ticket("c")];
const panel = (tickets = three) => <UnclassifiedPanel tickets={tickets} categories={categories} />;

const shown = () => screen.getAllByRole("link").map((link) => link.textContent);
const press = (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const next = () => press("Next unclassified ticket");
const previous = () => press("Previous unclassified ticket");
const status = () => screen.getByRole("status").textContent;

describe("UnclassifiedPanel", () => {
  it("shows one ticket at a time with its sender, date, error and link", () => {
    render(panel());

    expect(screen.getByRole("heading", { name: "Unclassified" })).toBeTruthy();
    expect(shown()).toEqual(["Subject a"]);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/tickets/a");
    expect(screen.getByText("Sender a, 4 Feb, 09:12")).toBeTruthy();
    expect(screen.getByText("The model call timed out.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry classification" })).toBeTruthy();
  });

  it("has a generic error for a ticket without one", () => {
    render(panel([ticket("a", null)]));

    expect(screen.getByText("The classifier could not process this email.")).toBeTruthy();
  });

  it("steps through the tickets with the arrows, wrapping around", async () => {
    render(panel());

    await next();
    expect(shown()).toEqual(["Subject b"]);
    await next();
    await next();
    expect(shown()).toEqual(["Subject a"]);
    await previous();
    expect(shown()).toEqual(["Subject c"]);
  });

  it("has no arrows for a single ticket", () => {
    render(panel([ticket("a")]));

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Retry classification"]);
  });

  it("is not shown without tickets", () => {
    const { container } = render(panel([]));

    expect(container.innerHTML).toBe("");
  });

  it("retries the shown ticket once while pending", async () => {
    let finish!: (result: RetryResult) => void;
    vi.mocked(retryClassification).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(panel());
    await next();

    await press("Retry classification");

    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Retrying…" });
    expect(button.ariaDisabled).toBe("true");
    await press("Retrying…");
    expect(retryClassification).toHaveBeenCalledExactlyOnceWith("b");
    await act(async () => finish({ ok: true, state: "unclassified", categorySlug: null }));
    expect(screen.getByRole("button", { name: "Retry classification" }).ariaDisabled).toBe("false");
  });

  it.each([
    [{ ok: true, state: "classified", categorySlug: "billing" }, "Routed to Billing and payments"],
    [{ ok: true, state: "classified", categorySlug: null }, "Routed to its owner"],
    [{ ok: true, state: "classified", categorySlug: "other" }, "Routed to its owner"],
    [{ ok: true, state: "low_confidence", categorySlug: null }, "Pending review — not assigned"],
    [{ ok: true, state: "unclassified", categorySlug: null }, "Still unclassified"],
    [{ ok: false, error: "This ticket is already classified." }, "This ticket is already classified."],
  ] satisfies [RetryResult, string][])("says the outcome of %j", async (result, message) => {
    vi.mocked(retryClassification).mockResolvedValue(result);
    render(panel());

    await press("Retry classification");

    expect(status()).toBe(`“Subject a”: ${message}`);
  });

  it("reports a request that fails", async () => {
    vi.mocked(retryClassification).mockRejectedValue(new Error("offline"));
    render(panel());

    await press("Retry classification");

    expect(status()).toBe("“Subject a”: The classification could not be saved.");
  });

  it("moves to a remaining ticket when the shown one leaves the list", async () => {
    const { rerender } = render(panel());
    await previous();
    expect(shown()).toEqual(["Subject c"]);

    rerender(panel([ticket("a"), ticket("b")]));

    expect(shown()).toEqual(["Subject b"]);
    await next();
    expect(shown()).toEqual(["Subject a"]);
  });

  it("keeps the outcome when the last ticket leaves the list", async () => {
    vi.mocked(retryClassification).mockResolvedValue({ ok: true, state: "classified", categorySlug: "billing" });
    const { rerender } = render(panel([ticket("a")]));
    await press("Retry classification");

    rerender(panel([]));

    expect(screen.getByRole("heading", { name: "Unclassified" })).toBeTruthy();
    expect(status()).toBe("“Subject a”: Routed to Billing and payments");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
