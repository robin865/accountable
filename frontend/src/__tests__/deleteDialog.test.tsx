import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { crmApi } from "../api/crm";
import { DeleteConfirmDialog } from "../components/common/DeleteConfirmDialog";

describe("DeleteConfirmDialog", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("displays exact cascade counts for organizations", async () => {
    vi.spyOn(crmApi, "getOrganizationDeleteImpact").mockResolvedValue({
      contacts_to_delete: 3,
      deals_to_delete: 4,
      activities_to_delete: 9,
    });
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();

    render(
      <DeleteConfirmDialog
        open={true}
        resource="organization"
        recordId={1}
        recordName="Acme Corp"
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByText(
          "Deleting Acme Corp will also delete 3 contacts, 4 deals, and 9 activities.",
        ),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("displays exact unlink and shared-activity counts for contacts", async () => {
    vi.spyOn(crmApi, "getContactDeleteImpact").mockResolvedValue({
      deals_to_unlink: 2,
      activities_to_delete: 1,
      activities_to_unlink: 1,
    });

    render(
      <DeleteConfirmDialog
        open={true}
        resource="contact"
        recordId={10}
        recordName="Jane Doe"
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByText(
          "Deleting Jane Doe will unlink 2 deals (the deals will be kept), delete 1 contact-only activity, and keep 1 shared activity on their deals.",
        ),
      ).toBeInTheDocument();
    });
  });

  it("clears stale impact text and disables Delete when loading impact fails", async () => {
    const spy = vi
      .spyOn(crmApi, "getDealDeleteImpact")
      .mockResolvedValueOnce({
        activities_to_delete: 2,
        activities_to_unlink: 0,
      })
      .mockRejectedValueOnce(new Error("Backend unreachable"));

    const { rerender } = render(
      <DeleteConfirmDialog
        open={true}
        resource="deal"
        recordId={1}
        recordName="First Deal"
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Deleting First Deal/i)).toBeInTheDocument();
    });

    rerender(
      <DeleteConfirmDialog
        open={true}
        resource="deal"
        recordId={2}
        recordName="Second Deal"
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Backend unreachable")).toBeInTheDocument();
    });
    expect(screen.queryByText(/Deleting First Deal/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
