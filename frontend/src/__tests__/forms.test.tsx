import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OrganizationFormModal } from "../components/forms/OrganizationFormModal";
import { ContactFormModal } from "../components/forms/ContactFormModal";
import { DealFormModal } from "../components/forms/DealFormModal";
import { ActivityFormModal } from "../components/forms/ActivityFormModal";
import { ActivityTimeline } from "../components/timeline/ActivityTimeline";
import type { Activity, Contact, Deal, Organization } from "../types/crm";

const sampleOrgs: Organization[] = [
  {
    id: 1,
    name: "Northstar Logistics",
    website: null,
    industry: "Logistics",
    notes: null,
    created_at: "",
    updated_at: "",
    contact_count: 1,
    deal_count: 1,
    open_deal_count: 1,
    open_deal_value: 10000,
  },
  {
    id: 2,
    name: "Harborview Health",
    website: null,
    industry: "Healthcare",
    notes: null,
    created_at: "",
    updated_at: "",
    contact_count: 1,
    deal_count: 0,
    open_deal_count: 0,
    open_deal_value: 0,
  },
];

const sampleContacts: Contact[] = [
  {
    id: 10,
    name: "Elena Vasquez",
    email: "elena@northstar.example",
    phone: null,
    job_title: "VP Ops",
    organization_id: 1,
    organization_name: "Northstar Logistics",
    status: "customer",
    deal_count: 1,
    created_at: "",
    updated_at: "",
  },
  {
    id: 20,
    name: "Dr. Hannah Brooks",
    email: "hannah@harborview.example",
    phone: null,
    job_title: "COO",
    organization_id: 2,
    organization_name: "Harborview Health",
    status: "customer",
    deal_count: 0,
    created_at: "",
    updated_at: "",
  },
];

describe("Form modals validation, duplicate warnings, and deal rules", () => {
  it("shows required validation and non-blocking duplicate warning on OrganizationFormModal", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <OrganizationFormModal
        open={true}
        existingOrganizations={sampleOrgs}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(
      screen.getByText("Organization name is required."),
    ).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Name"), "  northstar logistics ");
    expect(
      screen.getByText(
        /An organization named "Northstar Logistics" already exists/i,
      ),
    ).toBeInTheDocument();

    // Unsafe website URL blocked inline
    await user.type(screen.getByLabelText("Website"), "javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(
      screen.getByText("Website must be a valid http:// or https:// URL."),
    ).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    // Clearing invalid website still allows saving despite duplicate warning
    await user.clear(screen.getByLabelText("Website"));
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ name: "northstar logistics", website: null }),
    );
  });

  it("shows duplicate email warning on ContactFormModal while allowing save", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <ContactFormModal
        open={true}
        organizations={sampleOrgs}
        existingContacts={sampleContacts}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "Elena Clone");
    await user.type(
      screen.getByLabelText("Email"),
      " ELENA@NORTHSTAR.EXAMPLE ",
    );
    expect(
      screen.getByText(/A contact with email "elena@northstar.example"/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add contact" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Elena Clone",
        email: "ELENA@NORTHSTAR.EXAMPLE",
      }),
    );
  });

  it("filters DealFormModal main contact by organization, clears on change, and updates stage probability", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <DealFormModal
        open={true}
        organizations={sampleOrgs}
        contacts={sampleContacts}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    await user.type(screen.getByLabelText("Name"), "Grid License");
    await user.selectOptions(screen.getByLabelText("Organization"), "1");

    const contactSelect = screen.getByLabelText(
      "Main contact",
    ) as HTMLSelectElement;
    expect(contactSelect.options).toHaveLength(2); // "No main contact" + Elena
    await user.selectOptions(contactSelect, "10");
    expect(contactSelect.value).toBe("10");

    // Changing organization clears main contact and switches available contacts
    await user.selectOptions(screen.getByLabelText("Organization"), "2");
    expect(contactSelect.value).toBe("");
    expect(
      screen.getByRole("option", { name: "Dr. Hannah Brooks" }),
    ).toBeInTheDocument();

    // Changing stage auto-populates default probability
    await user.selectOptions(screen.getByLabelText("Stage"), "Negotiation");
    expect(
      (screen.getByLabelText("Probability (%)") as HTMLInputElement).value,
    ).toBe("75");

    await user.type(screen.getByLabelText("Value (USD)"), "40000");
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Grid License",
        organization_id: 2,
        contact_id: null,
        stage: "Negotiation",
        value: 40000,
        probability: 75,
      }),
    );
  });

  it("validates required description and record link on ActivityFormModal", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const sampleDeals: Deal[] = [
      {
        id: 100,
        name: "Annual Grid Platform",
        organization_id: 1,
        organization_name: "Northstar Logistics",
        contact_id: 10,
        contact_name: "Elena Vasquez",
        value: 24000,
        stage: "Negotiation",
        probability: 75,
        expected_revenue: 18000,
        close_date: "2026-12-20",
        position: 0,
        is_overdue: false,
        created_at: "",
        updated_at: "",
      },
    ];

    render(
      <ActivityFormModal
        open={true}
        contacts={sampleContacts}
        deals={sampleDeals}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(screen.getByText("Description is required.")).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("Description"),
      "  Follow up on MSA  ",
    );
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(
      screen.getByText("Link the activity to a contact, a deal, or both."),
    ).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.selectOptions(screen.getByLabelText("Deal"), "100");
    expect(
      screen.queryByLabelText("Follow-up completed"),
    ).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Follow-up date"), "2027-01-15");
    expect(screen.getByLabelText("Follow-up completed")).toBeInTheDocument();

    expect(
      (screen.getByLabelText("Occurred at") as HTMLInputElement).value,
    ).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(onSave).toHaveBeenCalledWith({
      type: "note",
      description: "Follow up on MSA",
      contact_id: null,
      deal_id: 100,
      follow_up_date: "2027-01-15",
      is_done: false,
    });

    // Editing Occurred at explicitly sends ISO-8601 UTC timestamp
    onSave.mockClear();
    const { rerender } = render(
      <ActivityFormModal
        open={true}
        initial={{
          id: 9,
          type: "call",
          is_system: false,
          contact_id: 10,
          contact_name: "Elena Vasquez",
          deal_id: null,
          deal_name: null,
          organization_id: 1,
          organization_name: "Northstar Logistics",
          description: "Initial call",
          occurred_at: "2026-12-10T10:15:42Z",
          follow_up_date: null,
          is_done: false,
          is_overdue: false,
          is_due_today: false,
          created_at: "",
          updated_at: "",
        }}
        contacts={sampleContacts}
        deals={sampleDeals}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );

    const editDialogs = screen.getAllByRole("dialog");
    const editDialog = editDialogs[editDialogs.length - 1];
    const editSaveBtn = editDialog.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    // Untouched Occurred at on edit preserves existing seconds by omitting occurred_at
    await user.click(editSaveBtn);
    expect(onSave).toHaveBeenCalledWith({
      type: "call",
      description: "Initial call",
      contact_id: 10,
      deal_id: null,
      follow_up_date: null,
      is_done: false,
    });

    // Explicitly changing Occurred at sends the updated UTC timestamp
    onSave.mockClear();
    rerender(
      <ActivityFormModal
        open={true}
        initial={{
          id: 9,
          type: "call",
          is_system: false,
          contact_id: 10,
          contact_name: "Elena Vasquez",
          deal_id: null,
          deal_name: null,
          organization_id: 1,
          organization_name: "Northstar Logistics",
          description: "Initial call",
          occurred_at: "2026-12-10T10:15:42Z",
          follow_up_date: null,
          is_done: false,
          is_overdue: false,
          is_due_today: false,
          created_at: "",
          updated_at: "",
        }}
        contacts={sampleContacts}
        deals={sampleDeals}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    );
    const occurredInput = editDialog.querySelector(
      "#act-occurred-at",
    ) as HTMLInputElement;
    await user.clear(occurredInput);
    await user.type(occurredInput, "2026-12-10T11:30");
    await user.click(editSaveBtn);
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        occurred_at: expect.stringMatching(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/,
        ),
      }),
    );
  });

  it("renders user controls vs read-only system entries and empty state in ActivityTimeline", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const onToggleDone = vi.fn();
    const items: Activity[] = [
      {
        id: 1,
        type: "call",
        is_system: false,
        contact_id: 10,
        contact_name: "Elena Vasquez",
        deal_id: null,
        deal_name: null,
        organization_id: 1,
        organization_name: "Northstar Logistics",
        description: "Kickoff call",
        occurred_at: "2026-12-10T10:00:00Z",
        follow_up_date: "2026-12-15",
        is_done: false,
        is_overdue: false,
        is_due_today: false,
        created_at: "",
        updated_at: "",
      },
      {
        id: 2,
        type: "stage_change",
        is_system: true,
        contact_id: null,
        contact_name: null,
        deal_id: 100,
        deal_name: "Annual Grid Platform",
        description: "Moved from Proposal to Negotiation",
        occurred_at: "2026-12-09T10:00:00Z",
        follow_up_date: null,
        is_done: false,
        is_overdue: false,
        is_due_today: false,
        created_at: "",
        updated_at: "",
      },
    ];

    const { rerender } = render(
      <MemoryRouter>
        <ActivityTimeline
          items={items}
          showOrganization
          onLogNew={vi.fn()}
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleDone={onToggleDone}
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("link", { name: "Northstar Logistics" }),
    ).toHaveAttribute("href", "/organizations/1");

    // Only the 1 user activity should expose Edit, Delete, and Mark-done buttons
    expect(
      screen.getAllByRole("button", { name: "Edit activity" }),
    ).toHaveLength(1);
    expect(
      screen.getAllByRole("button", { name: "Delete activity" }),
    ).toHaveLength(1);

    await user.click(
      screen.getByRole("button", { name: "Mark follow-up done" }),
    );
    expect(onToggleDone).toHaveBeenCalledWith(items[0]);
    await user.click(screen.getByRole("button", { name: "Edit activity" }));
    expect(onEdit).toHaveBeenCalledWith(items[0]);
    await user.click(screen.getByRole("button", { name: "Delete activity" }));
    expect(onDelete).toHaveBeenCalledWith(items[0]);

    rerender(
      <MemoryRouter>
        <ActivityTimeline
          items={[]}
          onLogNew={vi.fn()}
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleDone={onToggleDone}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText("No activity recorded yet")).toBeInTheDocument();
  });
});
