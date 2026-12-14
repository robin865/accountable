import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { crmApi } from "../api/crm";
import { AppShell } from "../components/layout/AppShell";
import { Modal } from "../components/common/Modal";

describe("AppShell keyboard ergonomics and API error banner", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it("focuses global search on / and Ctrl+K", () => {
    render(
      <MemoryRouter>
        <AppShell title="Dashboard">
          <div>Body</div>
        </AppShell>
      </MemoryRouter>,
    );

    const searchInput = screen.getByLabelText("Global search");
    expect(document.activeElement).not.toBe(searchInput);

    fireEvent.keyDown(window, { key: "/" });
    expect(document.activeElement).toBe(searchInput);

    (searchInput as HTMLInputElement).blur();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(document.activeElement).toBe(searchInput);
  });

  it("renders Raspberry API error banner with Retry action", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <MemoryRouter>
        <AppShell
          title="Dashboard"
          error="Could not reach the Accountable backend."
          onRetry={onRetry}
        >
          <div>Body</div>
        </AppShell>
      </MemoryRouter>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not reach the Accountable backend.",
    );
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("closes Modal on Escape key", () => {
    const onClose = vi.fn();
    render(
      <Modal open={true} title="Test Dialog" onClose={onClose}>
        <div>Content</div>
      </Modal>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("shows an error alert instead of empty results when global search fails", async () => {
    vi.spyOn(crmApi, "search").mockRejectedValue(
      new Error("Could not reach the Accountable backend."),
    );
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AppShell title="Dashboard">
          <div>Body</div>
        </AppShell>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Global search"), "northstar");
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Could not reach the Accountable backend.",
      );
    });
    expect(screen.queryByText("No matching records")).not.toBeInTheDocument();
  });
});
