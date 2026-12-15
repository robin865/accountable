import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Trash2 } from "lucide-react";
import { crmApi } from "../api/crm";
import type { Contact, Deal, Organization } from "../types/crm";
import { formatCurrency } from "../utils/format";
import { AppShell } from "../components/layout/AppShell";
import { DataTable } from "../components/common/DataTable";
import { OverdueBadge, StageBadge } from "../components/common/Badges";
import { DeleteConfirmDialog } from "../components/common/DeleteConfirmDialog";
import { DealFormModal } from "../components/forms/DealFormModal";

export function DealsPage() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [dList, oList, cList] = await Promise.all([
        crmApi.listDeals(),
        crmApi.listOrganizations(),
        crmApi.listContacts(),
      ]);
      setDeals(dList);
      setOrganizations(oList);
      setContacts(cList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load deals.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      crmApi.listDeals(),
      crmApi.listOrganizations(),
      crmApi.listContacts(),
    ])
      .then(([dList, oList, cList]) => {
        if (cancelled) return;
        setDeals(dList);
        setOrganizations(oList);
        setContacts(cList);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not load deals.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const columns = useMemo<ColumnDef<Deal, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Deal",
        cell: ({ row }) => (
          <Link to={`/deals/${row.original.id}`} style={{ fontWeight: 600 }}>
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: "organization_name",
        header: "Organization",
        cell: ({ row }) => (
          <Link to={`/organizations/${row.original.organization_id}`}>
            {row.original.organization_name}
          </Link>
        ),
      },
      {
        accessorKey: "contact_name",
        header: "Main contact",
        cell: ({ row }) =>
          row.original.contact_id && row.original.contact_name ? (
            <Link to={`/contacts/${row.original.contact_id}`}>
              {row.original.contact_name}
            </Link>
          ) : (
            "—"
          ),
      },
      {
        accessorKey: "stage",
        header: "Stage",
        cell: ({ row }) => <StageBadge stage={row.original.stage} />,
      },
      {
        accessorKey: "value",
        header: "Value",
        cell: ({ row }) => (
          <span className="mono" style={{ fontWeight: 600 }}>
            {formatCurrency(row.original.value)}
          </span>
        ),
      },
      {
        accessorKey: "probability",
        header: "Prob.",
        cell: ({ row }) => (
          <span className="mono">{row.original.probability}%</span>
        ),
      },
      {
        accessorKey: "expected_revenue",
        header: "Expected",
        cell: ({ row }) => (
          <span className="mono">
            {formatCurrency(row.original.expected_revenue)}
          </span>
        ),
      },
      {
        accessorKey: "close_date",
        header: "Close date",
        cell: ({ row }) => (
          <span
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <span
              className="mono"
              style={{
                fontSize: 12.5,
                color: row.original.is_overdue
                  ? "var(--color-alert-text)"
                  : "var(--color-ink)",
                fontWeight: row.original.is_overdue ? 600 : 400,
              }}
            >
              {row.original.close_date || "—"}
            </span>
            {row.original.is_overdue && <OverdueBadge />}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="row-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label={`Edit ${row.original.name}`}
              onClick={() => {
                setEditing(row.original);
                setFormOpen(true);
              }}
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              className="icon-btn danger"
              aria-label={`Delete ${row.original.name}`}
              onClick={() => setDeleting(row.original)}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <AppShell
      title="Deals"
      subtitle="All open and closed opportunities with expected revenue and close dates."
      error={error}
      onRetry={load}
      actions={
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          Add deal
        </button>
      }
    >
      <DataTable
        data={deals}
        columns={columns}
        searchPlaceholder="Search deals"
        emptyTitle="No deals yet"
        emptyDescription="Add a deal to track value, stage, probability, and close date."
      />

      <DealFormModal
        open={formOpen}
        initial={editing}
        organizations={organizations}
        contacts={contacts}
        onClose={() => setFormOpen(false)}
        onSave={async (payload) => {
          if (editing) {
            await crmApi.updateDeal(editing.id, payload);
          } else {
            await crmApi.createDeal(payload);
          }
          await load();
        }}
      />

      <DeleteConfirmDialog
        open={deleting !== null}
        resource="deal"
        recordId={deleting?.id ?? null}
        recordName={deleting?.name ?? ""}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) {
            await crmApi.deleteDeal(deleting.id);
            await load();
          }
        }}
      />
    </AppShell>
  );
}
