// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { signIn } from "@/app/auth-actions";

import { LoginForm } from "./login-form";

vi.mock("@/app/auth-actions", () => ({ signIn: vi.fn() }));

function emailInput() {
  return screen.getByLabelText("Email") as HTMLInputElement;
}

function passwordInput() {
  return screen.getByLabelText("Password") as HTMLInputElement;
}

function fillAndSubmit(email: string, password: string) {
  fireEvent.change(emailInput(), { target: { value: email } });
  fireEvent.change(passwordInput(), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("LoginForm", () => {
  afterEach(() => {
    cleanup();
    vi.mocked(signIn).mockReset();
  });

  it("shows the sign-in error as an alert linked to both fields", async () => {
    vi.mocked(signIn).mockResolvedValue({ error: "Invalid email or password." });
    render(<LoginForm />);

    fillAndSubmit("owner@nomadia.example", "wrong-test");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Invalid email or password.");
    expect(alert.id).toBe("sign-in-error");
    expect(emailInput().getAttribute("aria-describedby")).toBe("sign-in-error");
    expect(passwordInput().getAttribute("aria-describedby")).toBe("sign-in-error");
  });

  it("keeps the typed email after a failed sign-in", async () => {
    vi.mocked(signIn).mockResolvedValue({ error: "Invalid email or password." });
    render(<LoginForm />);

    fillAndSubmit("owner@nomadia.example", "wrong-test");

    await screen.findByRole("alert");
    expect(emailInput().value).toBe("owner@nomadia.example");
  });

  it("disables the button and shows progress while signing in", async () => {
    vi.mocked(signIn).mockReturnValue(new Promise(() => {}));
    render(<LoginForm />);

    fillAndSubmit("owner@nomadia.example", "secret-test");

    const button = await screen.findByRole("button", { name: "Signing in…" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });
});
