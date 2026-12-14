// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TicketHistory } from "@/components/ticket/ticket-history";

afterEach(cleanup);

describe("TicketHistory", () => {
  it("lists the entries in the order given, with their actor and date", () => {
    render(
      <TicketHistory
        entries={[
          { key: "a", text: "Status changed from New to In progress", meta: "Marc Oliver, 11 Feb, 10:00", at: "b" },
          { key: "b", text: "Received", meta: "System, 2 Feb, 10:04", at: "a" },
        ]}
      />,
    );

    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("History");
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Status changed from New to In progressMarc Oliver, 11 Feb, 10:00",
      "ReceivedSystem, 2 Feb, 10:04",
    ]);
  });
});
