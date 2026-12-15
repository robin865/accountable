import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell } from "../components/layout/AppShell";
import { THEME_STORAGE_KEY, readStoredTheme } from "../hooks/useTheme";

function renderShell() {
  return render(
    <MemoryRouter>
      <AppShell title="Dashboard">
        <div>Body</div>
      </AppShell>
    </MemoryRouter>,
  );
}

describe("Dark mode theme state and AppShell toggle", () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
  });

  it("defaults to light mode when localStorage is empty even if prefers-color-scheme is dark", () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === "(prefers-color-scheme: dark)",
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    renderShell();

    const toggle = screen.getByRole("button", { name: "Dark mode" });
    expect(toggle).not.toHaveAttribute("aria-pressed");
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it("restores dark mode immediately when localStorage contains dark", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");

    renderShell();

    const toggle = screen.getByRole("button", { name: "Light mode" });
    expect(toggle).not.toHaveAttribute("aria-pressed");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("falls back safely to light mode for unrecognized storage values", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    expect(readStoredTheme()).toBe("light");

    renderShell();

    expect(
      screen.getByRole("button", { name: "Dark mode" }),
    ).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("falls back safely to light mode and keeps toggled theme across remounts when localStorage throws", async () => {
    const user = userEvent.setup();
    vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });

    const firstRender = renderShell();

    const toggle = screen.getByRole("button", { name: "Dark mode" });
    expect(document.documentElement.dataset.theme).toBeUndefined();

    await user.click(toggle);
    expect(
      screen.getByRole("button", { name: "Light mode" }),
    ).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("dark");

    // Simulate navigating to another page that mounts a fresh AppShell
    firstRender.unmount();
    renderShell();
    expect(
      screen.getByRole("button", { name: "Light mode" }),
    ).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("toggles between light and dark modes, updates document data-theme, and persists to localStorage", async () => {
    const user = userEvent.setup();
    renderShell();

    await user.click(screen.getByRole("button", { name: "Dark mode" }));

    const lightToggle = screen.getByRole("button", { name: "Light mode" });
    expect(lightToggle).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    await user.click(lightToggle);

    expect(
      screen.getByRole("button", { name: "Dark mode" }),
    ).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });
});
