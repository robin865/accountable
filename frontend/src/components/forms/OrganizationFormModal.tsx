import { useMemo, useState } from "react";
import type { Organization } from "../../types/crm";
import {
  findDuplicateOrganization,
  getSafeExternalUrl,
} from "../../utils/format";
import { DuplicateWarning } from "../common/DuplicateWarning";
import { Modal } from "../common/Modal";

interface OrganizationFormModalProps {
  open: boolean;
  initial?: Organization | null;
  existingOrganizations: Organization[];
  onClose: () => void;
  onSave: (payload: {
    name: string;
    website: string | null;
    industry: string | null;
    notes: string | null;
  }) => Promise<void>;
}

type OrganizationFormContentProps = Omit<OrganizationFormModalProps, "open">;

function OrganizationFormContent({
  initial,
  existingOrganizations,
  onClose,
  onSave,
}: OrganizationFormContentProps) {
  const [name, setName] = useState(() => initial?.name ?? "");
  const [industry, setIndustry] = useState(() => initial?.industry ?? "");
  const [website, setWebsite] = useState(() => initial?.website ?? "");
  const [notes, setNotes] = useState(() => initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const duplicate = useMemo(
    () => findDuplicateOrganization(existingOrganizations, name, initial?.id),
    [existingOrganizations, name, initial?.id],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Organization name is required.");
      return;
    }
    if (website.trim() && !getSafeExternalUrl(website)) {
      setError("Website must be a valid http:// or https:// URL.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        industry: industry.trim() || null,
        website: website.trim() || null,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save organization.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="org-name">Name</label>
          <input
            id="org-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Acme Manufacturing"
          />
        </div>

        {duplicate && (
          <DuplicateWarning
            message={`An organization named "${duplicate.name}" already exists. You can still save if needed.`}
          />
        )}

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="org-industry">Industry</label>
            <input
              id="org-industry"
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="Software"
            />
          </div>
          <div className="field">
            <label htmlFor="org-website">Website</label>
            <input
              id="org-website"
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="org-notes">Notes</label>
          <textarea
            id="org-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Account context and key details"
          />
        </div>

        {error && <div className="field-error">{error}</div>}
      </div>

      <div className="modal-footer">
        <button type="button" className="btn btn-soft" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : initial ? "Save changes" : "Add organization"}
        </button>
      </div>
    </form>
  );
}

export function OrganizationFormModal({
  open,
  initial,
  existingOrganizations,
  onClose,
  onSave,
}: OrganizationFormModalProps) {
  const formKey = `${initial?.id ?? "new"}-${initial?.updated_at ?? ""}`;

  return (
    <Modal
      open={open}
      title={initial ? "Edit organization" : "Add organization"}
      onClose={onClose}
    >
      {open && (
        <OrganizationFormContent
          key={formKey}
          initial={initial}
          existingOrganizations={existingOrganizations}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </Modal>
  );
}
