import { useMemo, useState } from "react";
import type { Contact, Deal, DealStage, Organization } from "../../types/crm";
import {
  DEAL_STAGES,
  STAGE_DEFAULT_PROBABILITY,
  localTodayIso,
} from "../../utils/format";
import { Modal } from "../common/Modal";

interface DealFormModalProps {
  open: boolean;
  initial?: Deal | null;
  defaultOrganizationId?: number | null;
  defaultStage?: DealStage;
  organizations: Organization[];
  contacts: Contact[];
  onClose: () => void;
  onSave: (payload: {
    name: string;
    organization_id: number;
    contact_id: number | null;
    stage: DealStage;
    value: number;
    probability: number;
    close_date: string | null;
  }) => Promise<void>;
}

type DealFormContentProps = Omit<DealFormModalProps, "open">;

function DealFormContent({
  initial,
  defaultOrganizationId = null,
  defaultStage = "New",
  organizations,
  contacts,
  onClose,
  onSave,
}: DealFormContentProps) {
  const [name, setName] = useState(() => initial?.name ?? "");
  const [organizationId, setOrganizationId] = useState<string>(() => {
    if (initial) return String(initial.organization_id);
    return defaultOrganizationId ? String(defaultOrganizationId) : "";
  });
  const [contactId, setContactId] = useState<string>(() =>
    initial?.contact_id ? String(initial.contact_id) : "",
  );
  const [stage, setStage] = useState<DealStage>(
    () => initial?.stage ?? defaultStage,
  );
  const [valueStr, setValueStr] = useState(() =>
    initial ? String(initial.value) : "",
  );
  const [probabilityStr, setProbabilityStr] = useState(() =>
    initial
      ? String(initial.probability)
      : String(STAGE_DEFAULT_PROBABILITY[defaultStage]),
  );
  const [closeDate, setCloseDate] = useState(() => {
    if (initial) return initial.close_date ?? "";
    return defaultStage === "Won" || defaultStage === "Lost"
      ? localTodayIso()
      : "";
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const orgContacts = useMemo(() => {
    if (!organizationId) return [];
    const oid = Number(organizationId);
    return contacts.filter((c) => c.organization_id === oid);
  }, [contacts, organizationId]);

  function handleOrganizationChange(nextOrgId: string) {
    setOrganizationId(nextOrgId);
    setContactId("");
  }

  function handleStageChange(nextStage: DealStage) {
    setStage(nextStage);
    setProbabilityStr(String(STAGE_DEFAULT_PROBABILITY[nextStage]));
    if (nextStage === "Won" || nextStage === "Lost") {
      setCloseDate(localTodayIso());
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Deal name is required.");
      return;
    }
    if (!organizationId) {
      setError("Organization is required.");
      return;
    }
    const parsedValue = Number(valueStr);
    if (
      valueStr.trim() === "" ||
      !Number.isInteger(parsedValue) ||
      parsedValue < 0
    ) {
      setError("Value must be a whole US dollar amount (0 or greater).");
      return;
    }
    const parsedProb = Number(probabilityStr);
    if (
      probabilityStr.trim() === "" ||
      !Number.isInteger(parsedProb) ||
      parsedProb < 0 ||
      parsedProb > 100
    ) {
      setError("Probability must be a whole percentage between 0 and 100.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        organization_id: Number(organizationId),
        contact_id: contactId ? Number(contactId) : null,
        stage,
        value: parsedValue,
        probability: parsedProb,
        close_date: closeDate.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save deal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="deal-name">Name</label>
          <input
            id="deal-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Annual Platform License"
          />
        </div>

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="deal-org">Organization</label>
            <select
              id="deal-org"
              value={organizationId}
              onChange={(e) => handleOrganizationChange(e.target.value)}
            >
              <option value="">Select organization</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="deal-contact">Main contact</label>
            <select
              id="deal-contact"
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
              disabled={!organizationId}
            >
              <option value="">No main contact</option>
              {orgContacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="deal-stage">Stage</label>
            <select
              id="deal-stage"
              value={stage}
              onChange={(e) => handleStageChange(e.target.value as DealStage)}
            >
              {DEAL_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="deal-close-date">Close date</label>
            <input
              id="deal-close-date"
              type="date"
              value={closeDate}
              onChange={(e) => setCloseDate(e.target.value)}
            />
          </div>
        </div>

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="deal-value">Value (USD)</label>
            <input
              id="deal-value"
              className="mono"
              type="number"
              min={0}
              step={1}
              value={valueStr}
              onChange={(e) => setValueStr(e.target.value)}
              placeholder="25000"
            />
          </div>
          <div className="field">
            <label htmlFor="deal-probability">Probability (%)</label>
            <input
              id="deal-probability"
              className="mono"
              type="number"
              min={0}
              max={100}
              step={1}
              value={probabilityStr}
              onChange={(e) => setProbabilityStr(e.target.value)}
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
          {saving ? "Saving..." : initial ? "Save changes" : "Add deal"}
        </button>
      </div>
    </form>
  );
}

export function DealFormModal({
  open,
  initial,
  defaultOrganizationId = null,
  defaultStage = "New",
  organizations,
  contacts,
  onClose,
  onSave,
}: DealFormModalProps) {
  const formKey = `${initial?.id ?? "new"}-${initial?.updated_at ?? ""}-${defaultOrganizationId ?? ""}-${defaultStage}`;

  return (
    <Modal
      open={open}
      title={initial ? "Edit deal" : "Add deal"}
      onClose={onClose}
    >
      {open && (
        <DealFormContent
          key={formKey}
          initial={initial}
          defaultOrganizationId={defaultOrganizationId}
          defaultStage={defaultStage}
          organizations={organizations}
          contacts={contacts}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </Modal>
  );
}
