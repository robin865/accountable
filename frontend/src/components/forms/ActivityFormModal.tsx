import { useState } from "react";
import type {
  Activity,
  Contact,
  Deal,
  UserActivityType,
} from "../../types/crm";
import {
  fromDatetimeLocalValue,
  toDatetimeLocalValue,
} from "../../utils/format";
import { Modal } from "../common/Modal";

interface ActivityFormModalProps {
  open: boolean;
  initial?: Activity | null;
  defaultContactId?: number | null;
  defaultDealId?: number | null;
  contacts: Contact[];
  deals: Deal[];
  onClose: () => void;
  onSave: (payload: {
    type: UserActivityType;
    contact_id: number | null;
    deal_id: number | null;
    description: string;
    occurred_at?: string | null;
    follow_up_date: string | null;
    is_done: boolean;
  }) => Promise<void>;
}

type ActivityFormContentProps = Omit<ActivityFormModalProps, "open">;

function ActivityFormContent({
  initial,
  defaultContactId = null,
  defaultDealId = null,
  contacts,
  deals,
  onClose,
  onSave,
}: ActivityFormContentProps) {
  const editableInitial = initial && !initial.is_system ? initial : null;
  const [type, setType] = useState<UserActivityType>(() =>
    editableInitial ? (editableInitial.type as UserActivityType) : "note",
  );
  const [description, setDescription] = useState(
    () => editableInitial?.description ?? "",
  );
  const [contactId, setContactId] = useState<string>(() => {
    const preContact = editableInitial
      ? editableInitial.contact_id
      : defaultContactId;
    return preContact ? String(preContact) : "";
  });
  const [dealId, setDealId] = useState<string>(() => {
    const preDeal = editableInitial ? editableInitial.deal_id : defaultDealId;
    return preDeal ? String(preDeal) : "";
  });
  const [occurredAt, setOccurredAt] = useState(() =>
    editableInitial
      ? toDatetimeLocalValue(editableInitial.occurred_at)
      : toDatetimeLocalValue(),
  );
  const [occurredAtDirty, setOccurredAtDirty] = useState(false);
  const [followUpDate, setFollowUpDate] = useState(
    () => editableInitial?.follow_up_date ?? "",
  );
  const [isDone, setIsDone] = useState(() => editableInitial?.is_done ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!description.trim()) {
      setError("Description is required.");
      return;
    }
    if (!contactId && !dealId) {
      setError("Link the activity to a contact, a deal, or both.");
      return;
    }

    let occurredAtPayload: { occurred_at: string } | Record<string, never> = {};
    if (occurredAtDirty) {
      const parsedOccurredAt = fromDatetimeLocalValue(occurredAt);
      if (occurredAt.trim() && !parsedOccurredAt) {
        setError("Occurred at must be a valid date and time.");
        return;
      }
      if (parsedOccurredAt) {
        occurredAtPayload = { occurred_at: parsedOccurredAt };
      }
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        type,
        description: description.trim(),
        contact_id: contactId ? Number(contactId) : null,
        deal_id: dealId ? Number(dealId) : null,
        ...occurredAtPayload,
        follow_up_date: followUpDate.trim() || null,
        is_done: followUpDate.trim() ? isDone : false,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save activity.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        <div className="form-row-2">
          <div className="field">
            <label htmlFor="act-type">Type</label>
            <select
              id="act-type"
              value={type}
              onChange={(e) => setType(e.target.value as UserActivityType)}
            >
              <option value="note">Note</option>
              <option value="call">Call</option>
              <option value="email">Email</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="act-occurred-at">Occurred at</label>
            <input
              id="act-occurred-at"
              type="datetime-local"
              value={occurredAt}
              onChange={(e) => {
                setOccurredAt(e.target.value);
                setOccurredAtDirty(true);
              }}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="act-desc">Description</label>
          <textarea
            id="act-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What happened or what needs doing next"
          />
        </div>

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="act-contact">Contact</label>
            <select
              id="act-contact"
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
            >
              <option value="">None</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="act-deal">Deal</label>
            <select
              id="act-deal"
              value={dealId}
              onChange={(e) => setDealId(e.target.value)}
            >
              <option value="">None</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="act-followup">Follow-up date</label>
          <input
            id="act-followup"
            type="date"
            value={followUpDate}
            onChange={(e) => setFollowUpDate(e.target.value)}
          />
        </div>

        {followUpDate && (
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              fontSize: 13.5,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={isDone}
              onChange={(e) => setIsDone(e.target.checked)}
            />
            Follow-up completed
          </label>
        )}

        {error && <div className="field-error">{error}</div>}
      </div>

      <div className="modal-footer">
        <button type="button" className="btn btn-soft" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : initial ? "Save changes" : "Log activity"}
        </button>
      </div>
    </form>
  );
}

export function ActivityFormModal({
  open,
  initial,
  defaultContactId = null,
  defaultDealId = null,
  contacts,
  deals,
  onClose,
  onSave,
}: ActivityFormModalProps) {
  const formKey = `${initial?.id ?? "new"}-${initial?.updated_at ?? ""}-${defaultContactId ?? ""}-${defaultDealId ?? ""}`;

  return (
    <Modal
      open={open}
      title={initial ? "Edit activity" : "Log activity"}
      onClose={onClose}
    >
      {open && (
        <ActivityFormContent
          key={formKey}
          initial={initial}
          defaultContactId={defaultContactId}
          defaultDealId={defaultDealId}
          contacts={contacts}
          deals={deals}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </Modal>
  );
}
