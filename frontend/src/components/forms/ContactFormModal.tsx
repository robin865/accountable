import { useEffect, useMemo, useState } from "react";
import type { Contact, ContactStatus, Organization } from "../../types/crm";
import { findDuplicateContactEmail } from "../../utils/format";
import { DuplicateWarning } from "../common/DuplicateWarning";
import { Modal } from "../common/Modal";

interface ContactFormModalProps {
  open: boolean;
  initial?: Contact | null;
  defaultOrganizationId?: number | null;
  organizations: Organization[];
  existingContacts: Contact[];
  onClose: () => void;
  onSave: (payload: {
    name: string;
    email: string | null;
    phone: string | null;
    job_title: string | null;
    organization_id: number | null;
    status: ContactStatus;
  }) => Promise<void>;
}

export function ContactFormModal({
  open,
  initial,
  defaultOrganizationId = null,
  organizations,
  existingContacts,
  onClose,
  onSave,
}: ContactFormModalProps) {
  const [name, setName] = useState("");
  const [status, setStatus] = useState<ContactStatus>("lead");
  const [organizationId, setOrganizationId] = useState<string>("");
  const [jobTitle, setJobTitle] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? "");
    setStatus(initial?.status ?? "lead");
    const preOrg = initial ? initial.organization_id : defaultOrganizationId;
    setOrganizationId(preOrg ? String(preOrg) : "");
    setJobTitle(initial?.job_title ?? "");
    setEmail(initial?.email ?? "");
    setPhone(initial?.phone ?? "");
    setError(null);
  }, [open, initial, defaultOrganizationId]);

  const duplicate = useMemo(
    () => findDuplicateContactEmail(existingContacts, email, initial?.id),
    [existingContacts, email, initial?.id]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Contact name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        status,
        organization_id: organizationId ? Number(organizationId) : null,
        job_title: jobTitle.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save contact.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={initial ? "Edit contact" : "Add contact"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="contact-name">Name</label>
            <input
              id="contact-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              autoFocus
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="contact-status">Status</label>
              <select
                id="contact-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ContactStatus)}
              >
                <option value="lead">Lead</option>
                <option value="qualified">Qualified</option>
                <option value="customer">Customer</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="contact-org">Organization</label>
              <select
                id="contact-org"
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value)}
              >
                <option value="">No organization</option>
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="contact-email">Email</label>
            <input
              id="contact-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jane@example.com"
            />
          </div>

          {duplicate && (
            <DuplicateWarning
              message={`A contact with email "${duplicate.email}" (${duplicate.name}) already exists. You can still save if needed.`}
            />
          )}

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="contact-title">Job title</label>
              <input
                id="contact-title"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="VP Operations"
              />
            </div>
            <div className="field">
              <label htmlFor="contact-phone">Phone</label>
              <input
                id="contact-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="555-0199"
              />
            </div>
          </div>

          {error && <div className="field-error">{error}</div>}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-soft" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : initial ? "Save changes" : "Add contact"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
