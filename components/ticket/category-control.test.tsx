// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type CategoryResult, updateTicketCategory } from "@/app/tickets/actions";
import { CategoryControl } from "@/components/ticket/category-control";

vi.mock("@/app/tickets/actions", () => ({ updateTicketCategory: vi.fn() }));

beforeEach(() => {
  vi.mocked(updateTicketCategory).mockReset().mockResolvedValue({ ok: true });
});
afterEach(cleanup);

const categories = [
  { slug: "bookings", name: "Bookings and changes" },
  { slug: "tech_support", name: "Access and tech support" },
];
const control = (current: string | null = "tech_support", suggestedSlug: string | null = null) => (
  <CategoryControl ticketId="t1" current={current} categories={categories} suggestedSlug={suggestedSlug} />
);

const select = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "Change category" });
const options = () => Array.from(select().options, (o) => [o.value, o.text, o.disabled]);
const choose = (value: string) => act(async () => void fireEvent.change(select(), { target: { value } }));
const save = () => screen.getByRole<HTMLButtonElement>("button");
const press = () => act(async () => void fireEvent.click(save()));

describe("CategoryControl", () => {
  it("offers the categories with the current one selected", () => {
    render(control());

    expect(screen.getByRole("heading", { name: "Category" })).toBeTruthy();
    expect(options()).toEqual([
      ["bookings", "Bookings and changes", false],
      ["tech_support", "Access and tech support", false],
    ]);
    expect(select().value).toBe("tech_support");
    expect(save().textContent).toBe("Save category");
  });

  it("prompts for a category and points out the model's suggestion", () => {
    render(control(null, "bookings"));

    expect(options()).toEqual([
      ["", "Choose a category", true],
      ["bookings", "Bookings and changes (model suggestion)", false],
      ["tech_support", "Access and tech support", false],
    ]);
    expect(select().value).toBe("");
  });

  it.each(["tech_support", null])("saves nothing while the choice is the current one (%j)", async (current) => {
    render(control(current));

    await press();

    expect(updateTicketCategory).not.toHaveBeenCalled();
  });

  it("saves the chosen category once while pending", async () => {
    let finish!: (result: CategoryResult) => void;
    vi.mocked(updateTicketCategory).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(control());
    await choose("bookings");

    await press();

    expect(updateTicketCategory).toHaveBeenCalledExactlyOnceWith("t1", "bookings");
    expect(save().textContent).toBe("Saving…");
    expect(save().ariaDisabled).toBe("true");
    await press();
    expect(updateTicketCategory).toHaveBeenCalledTimes(1);
    await act(async () => finish({ ok: true }));
    expect(save().textContent).toBe("Save category");
    expect(select().value).toBe("bookings");
  });

  it("follows the category the page brings", () => {
    const { rerender } = render(control());

    rerender(control("bookings"));

    expect(select().value).toBe("bookings");
  });

  it.each([
    ["The category could not be saved.", "The category could not be saved."],
    ["Only the admin can do this.", "Only the admin can do this."],
    ["Ticket not found.", "Ticket not found."],
    ["Invalid request.", "Invalid request."],
  ])("goes back to the current category on %j", async (error, message) => {
    vi.mocked(updateTicketCategory).mockResolvedValue({ ok: false, error });
    render(control());
    await choose("bookings");

    await press();

    expect(select().value).toBe("tech_support");
    expect(screen.getByRole("alert").textContent).toBe(message);
  });

  it("reports a request that fails", async () => {
    vi.mocked(updateTicketCategory).mockRejectedValue(new Error("offline"));
    render(control(null));
    await choose("bookings");

    await press();

    expect(select().value).toBe("");
    expect(screen.getByRole("alert").textContent).toBe("The category could not be saved.");
  });
});
