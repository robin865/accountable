import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Trash2 } from "lucide-react";
import { crmApi } from "../api/crm";
import type { Organization } from "../types/crm";
import { formatCurrency, getSafeExternalUrl } from "../utils/format";
import { AppShell } from "../components/layout/AppShell";
import { DataTable } from "../components/common/DataTable";
import { DeleteConfirmDialog } from "../components/common/DeleteConfirmDialog";
import { OrganizationFormModal } from "../components/forms/OrganizationFormModal";

export function OrganizationsPage() {
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setOrgs(await crmApi.listOrganizations());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load organizations.",
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    crmApi
      .listOrganizations()
      .then((list) => {
        if (cancelled) return;
        setOrgs(list);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Could not load organizations.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const columns = useMemo<ColumnDef<Organization, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <Link
            to={`/organizations/${row.original.id}`}
            style={{ fontWeight: 600 }}
          >
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: "industry",
        header: "Industry",
        cell: ({ row }) => row.original.industry || "—",
      },
      {
        accessorKey: "website",
        header: "Website",
        cell: ({ row }) => {
          const safeUrl = getSafeExternalUrl(row.original.website);
          if (safeUrl) {
            return (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: 13 }}
              >
                {row.original.website}
              </a>
            );
          }
          return row.original.website || "—";
        },
      },
      {
        accessorKey: "contact_count",
        header: "Contacts",
        cell: ({ row }) => (
          <span className="mono">{row.original.contact_count}</span>
        ),
      },
      {
        accessorKey: "open_deal_value",
        header: "Open deals",
        cell: ({ row }) => (
          <span className="mono">
            {formatCurrency(row.original.open_deal_value)} (
            {row.original.open_deal_count})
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
      title="Organizations"
      subtitle="Companies you do business with, their contacts, and active deals."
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
          Add organization
        </button>
      }
    >
      <DataTable
        data={orgs}
        columns={columns}
        searchPlaceholder="Search organizations"
        emptyTitle="No organizations yet"
        emptyDescription="Add your first organization to link contacts and deals."
        initialSorting={[{ id: "name", desc: false }]}
      />

      <OrganizationFormModal
        open={formOpen}
        initial={editing}
        existingOrganizations={orgs}
        onClose={() => setFormOpen(false)}
        onSave={async (payload) => {
          if (editing) {
            await crmApi.updateOrganization(editing.id, payload);
          } else {
            await crmApi.createOrganization(payload);
          }
          await load();
        }}
      />

      <DeleteConfirmDialog
        open={deleting !== null}
        resource="organization"
        recordId={deleting?.id ?? null}
        recordName={deleting?.name ?? ""}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) {
            await crmApi.deleteOrganization(deleting.id);
            await load();
          }
        }}
      />
    </AppShell>
  );
}
