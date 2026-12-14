import { useEffect, useState } from "react";
import type { Activity, Contact, Deal, UserActivityType } from "../../types/crm";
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
  const [type, setType] = useState<UserActivityType>("note");
  const [description, setDescription] = useState("");
  const [contactId, setContactId] = useState<string>("");
  const [dealId, setDealId] = useState<string>("");
  const [occurredAt, setOccurredAt] = useState("");
  const [occurredAtDirty, setOccurredAtDirty] = useState(false);
  const [followUpDate, setFollowUpDate] = useState("");
  const [isDone, setIsDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial && !initial.is_system) {
      setType(initial.type as UserActivityType);
      setDescription(initial.description);
      setContactId(initial.contact_id ? String(initial.contact_id) : "");
      setDealId(initial.deal_id ? String(initial.deal_id) : "");
      setOccurredAt(toDatetimeLocalValue(initial.occurred_at));
      setFollowUpDate(initial.follow_up_date ?? "");
      setIsDone(initial.is_done);
    } else {
      setType("note");
      setDescription("");
      setContactId(defaultContactId ? String(defaultContactId) : "");
      setDealId(defaultDealId ? String(defaultDealId) : "");
      setOccurredAt(toDatetimeLocalValue());
      setFollowUpDate("");
      setIsDone(false);
    }
    setOccurredAtDirty(false);
    setError(null);
  }, [open, initial, defaultContactId, defaultDealId]);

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
    <Modal
      open={open}
      title={initial ? "Edit activity" : "Log activity"}
      onClose={onClose}
    >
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
              autoFocus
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
    </Modal>
  );
}
