import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OrganizationFormModal } from "../components/forms/OrganizationFormModal";
import { ContactFormModal } from "../components/forms/ContactFormModal";
import { DealFormModal } from "../components/forms/DealFormModal";
import type { Contact, Organization } from "../types/crm";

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
      />
    );

    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(screen.getByText("Organization name is required.")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Name"), "  northstar logistics ");
    expect(
      screen.getByText(/An organization named "Northstar Logistics" already exists/i)
    ).toBeInTheDocument();

    // Still allows saving despite warning
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ name: "northstar logistics" })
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
      />
    );

    await user.type(screen.getByLabelText("Name"), "Elena Clone");
    await user.type(screen.getByLabelText("Email"), " ELENA@NORTHSTAR.EXAMPLE ");
    expect(
      screen.getByText(/A contact with email "elena@northstar.example"/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add contact" }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Elena Clone",
        email: "ELENA@NORTHSTAR.EXAMPLE",
      })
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
      />
    );

    await user.type(screen.getByLabelText("Name"), "Grid License");
    await user.selectOptions(screen.getByLabelText("Organization"), "1");

    const contactSelect = screen.getByLabelText("Main contact") as HTMLSelectElement;
    expect(contactSelect.options).toHaveLength(2); // "No main contact" + Elena
    await user.selectOptions(contactSelect, "10");
    expect(contactSelect.value).toBe("10");

    // Changing organization clears main contact and switches available contacts
    await user.selectOptions(screen.getByLabelText("Organization"), "2");
    expect(contactSelect.value).toBe("");
    expect(screen.getByRole("option", { name: "Dr. Hannah Brooks" })).toBeInTheDocument();

    // Changing stage auto-populates default probability
    await user.selectOptions(screen.getByLabelText("Stage"), "Negotiation");
    expect((screen.getByLabelText("Probability (%)") as HTMLInputElement).value).toBe("75");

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
      })
    );
  });
});
