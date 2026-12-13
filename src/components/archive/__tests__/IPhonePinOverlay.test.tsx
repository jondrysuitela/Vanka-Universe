// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import IPhonePinOverlay from "@/components/archive/IPhonePinOverlay";

import { installFetchMock } from "./fetch-fixtures";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function type(...keys: string[]) {
  for (const key of keys) fireEvent.keyDown(window, { key });
}

function filledDots(container: HTMLElement) {
  return container.querySelectorAll('[role="group"] > div > div').length;
}

describe("IPhonePinOverlay keyboard entry", () => {
  it("takes digits, Backspace and Enter from a keyboard", async () => {
    const { calls } = installFetchMock(() => ({ status: 200, body: { data: { unlocked: true } } }));
    const onUnlocked = vi.fn();
    render(<IPhonePinOverlay onUnlocked={onUnlocked} />);

    const submit = screen.getByRole("button", { name: "Buka arsip" }) as HTMLButtonElement;
    type("1", "2", "3", "4", "5", "9");
    expect(submit.disabled).toBe(false);

    type("Backspace");
    expect(submit.disabled).toBe(true);
    type("6", "7"); // the seventh digit is ignored

    type("Enter");
    await waitFor(() => expect(onUnlocked).toHaveBeenCalledTimes(1));
    const request = calls.find((call) => call.url === "/api/archive/access");
    expect(JSON.parse(String(request?.init?.body))).toEqual({ pin: "123456" });
  });

  it("ignores letters and shortcuts with Ctrl", () => {
    installFetchMock(() => ({ status: 200 }));
    const { container } = render(<IPhonePinOverlay onUnlocked={vi.fn()} />);

    type("a", "Tab");
    fireEvent.keyDown(window, { key: "1", ctrlKey: true });
    expect((screen.getByRole("button", { name: "Hapus angka" }) as HTMLButtonElement).disabled).toBe(true);
    expect(filledDots(container)).toBe(6);
  });
});
