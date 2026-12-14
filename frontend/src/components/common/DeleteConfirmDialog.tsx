import { useEffect, useState } from "react";
import { crmApi } from "../../api/crm";
import { Modal } from "./Modal";

export type DeletableResource = "organization" | "contact" | "deal";

interface DeleteConfirmDialogProps {
  open: boolean;
  resource: DeletableResource;
  recordId: number | null;
  recordName: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

function plural(count: number, singular: string, pluralWord?: string): string {
  return `${count} ${count === 1 ? singular : (pluralWord ?? `${singular}s`)}`;
}

async function fetchDeleteImpactText(
  resource: DeletableResource,
  recordId: number,
  recordName: string,
): Promise<string> {
  if (resource === "organization") {
    const imp = await crmApi.getOrganizationDeleteImpact(recordId);
    return `Deleting ${recordName} will also delete ${plural(
      imp.contacts_to_delete,
      "contact",
    )}, ${plural(imp.deals_to_delete, "deal")}, and ${plural(
      imp.activities_to_delete,
      "activity",
      "activities",
    )}.`;
  }
  if (resource === "contact") {
    const imp = await crmApi.getContactDeleteImpact(recordId);
    return `Deleting ${recordName} will unlink ${plural(
      imp.deals_to_unlink,
      "deal",
    )} (the deals will be kept), delete ${plural(
      imp.activities_to_delete,
      "contact-only activity",
      "contact-only activities",
    )}, and keep ${plural(
      imp.activities_to_unlink,
      "shared activity",
      "shared activities",
    )} on their deals.`;
  }
  const imp = await crmApi.getDealDeleteImpact(recordId);
  return `Deleting ${recordName} will delete ${plural(
    imp.activities_to_delete,
    "deal-only activity",
    "deal-only activities",
  )} and keep ${plural(
    imp.activities_to_unlink,
    "shared activity",
    "shared activities",
  )} on their contacts.`;
}

interface DeleteConfirmContentProps {
  resource: DeletableResource;
  recordId: number;
  recordName: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

function DeleteConfirmContent({
  resource,
  recordId,
  recordName,
  onClose,
  onConfirm,
}: DeleteConfirmContentProps) {
  const [impactText, setImpactText] = useState<string>("");
  const [loadingImpact, setLoadingImpact] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchDeleteImpactText(resource, recordId, recordName)
      .then((text) => {
        if (!cancelled) setImpactText(text);
      })
      .catch((err) => {
        if (!cancelled) {
          setImpactText("");
          setError(
            err instanceof Error
              ? err.message
              : "Could not load delete impact.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingImpact(false);
      });

    return () => {
      cancelled = true;
    };
  }, [resource, recordId, recordName]);

  async function handleConfirm() {
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="form-grid">
        {loadingImpact ? (
          <p style={{ fontSize: 14, color: "var(--color-ink-muted)" }}>
            Checking linked records...
          </p>
        ) : (
          <p style={{ fontSize: 14, color: "var(--color-ink)" }}>
            {impactText}
          </p>
        )}
        {error && <div className="field-error">{error}</div>}
      </div>
      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-soft"
          onClick={onClose}
          disabled={submitting}
        >
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={handleConfirm}
          disabled={
            loadingImpact || submitting || Boolean(error) || !impactText
          }
        >
          {submitting ? "Deleting..." : "Delete"}
        </button>
      </div>
    </>
  );
}

export function DeleteConfirmDialog({
  open,
  resource,
  recordId,
  recordName,
  onClose,
  onConfirm,
}: DeleteConfirmDialogProps) {
  const label =
    resource === "organization"
      ? "Delete organization"
      : resource === "contact"
        ? "Delete contact"
        : "Delete deal";

  return (
    <Modal open={open} title={label} onClose={onClose}>
      {open && recordId !== null && (
        <DeleteConfirmContent
          key={`${resource}-${recordId}`}
          resource={resource}
          recordId={recordId}
          recordName={recordName}
          onClose={onClose}
          onConfirm={onConfirm}
        />
      )}
    </Modal>
  );
}
