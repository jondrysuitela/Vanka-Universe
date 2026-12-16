// @vitest-environment jsdom
import "../../../__tests__/jsdom-stubs";

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));

import AdminLoginPage from "@/app/admin/login/page";

afterEach(() => {
  cleanup();
});

function card(): HTMLElement {
  return screen.getByRole("heading", { name: "Masuk Admin", hidden: true }).closest(".lamp-card") as HTMLElement;
}

describe("admin login lamp", () => {
  it("keeps the login form inert until the lamp is switched on", () => {
    render(<AdminLoginPage />);
    expect(card().hasAttribute("inert")).toBe(true);
    expect(screen.getByRole("button", { name: "Tarik tali untuk menyalakan lampu" })).toBeTruthy();
  });

  it("switches on with the cord from the keyboard, and off again", () => {
    render(<AdminLoginPage />);
    const cord = screen.getByRole("button", { name: "Tarik tali untuk menyalakan lampu" });
    fireEvent.click(cord, { detail: 0 });
    expect(card().hasAttribute("inert")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Tarik tali untuk mematikan lampu" }), { detail: 0 });
    expect(card().hasAttribute("inert")).toBe(true);
  });

  it("switches on with Enter pressed anywhere", () => {
    render(<AdminLoginPage />);
    fireEvent.keyDown(window, { key: "Enter" });
    expect(card().hasAttribute("inert")).toBe(false);
    expect(screen.getByRole("textbox", { name: "Email" })).toBeTruthy();
  });
});
