import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Trash2 } from "lucide-react";
import { crmApi } from "../api/crm";
import type { Contact, ContactStatus, Organization } from "../types/crm";
import { AppShell } from "../components/layout/AppShell";
import { DataTable } from "../components/common/DataTable";
import { StatusBadge } from "../components/common/Badges";
import { DeleteConfirmDialog } from "../components/common/DeleteConfirmDialog";
import { ContactFormModal } from "../components/forms/ContactFormModal";

type StatusFilter = "all" | ContactStatus;

export function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [cList, oList] = await Promise.all([
        crmApi.listContacts(),
        crmApi.listOrganizations(),
      ]);
      setContacts(cList);
      setOrganizations(oList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load contacts.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([crmApi.listContacts(), crmApi.listOrganizations()])
      .then(([cList, oList]) => {
        if (cancelled) return;
        setContacts(cList);
        setOrganizations(oList);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Could not load contacts.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredContacts = useMemo(() => {
    if (statusFilter === "all") return contacts;
    return contacts.filter((c) => c.status === statusFilter);
  }, [contacts, statusFilter]);

  const columns = useMemo<ColumnDef<Contact, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <Link to={`/contacts/${row.original.id}`} style={{ fontWeight: 600 }}>
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "organization_name",
        header: "Organization",
        cell: ({ row }) =>
          row.original.organization_id && row.original.organization_name ? (
            <Link to={`/organizations/${row.original.organization_id}`}>
              {row.original.organization_name}
            </Link>
          ) : (
            "—"
          ),
      },
      {
        accessorKey: "job_title",
        header: "Job title",
        cell: ({ row }) => row.original.job_title || "—",
      },
      {
        accessorKey: "email",
        header: "Email",
        cell: ({ row }) => row.original.email || "—",
      },
      {
        accessorKey: "phone",
        header: "Phone",
        cell: ({ row }) => (
          <span className="mono" style={{ fontSize: 12.5 }}>
            {row.original.phone || "—"}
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

  const filterButtons: Array<{ value: StatusFilter; label: string }> = [
    { value: "all", label: "All" },
    { value: "lead", label: "Lead" },
    { value: "qualified", label: "Qualified" },
    { value: "customer", label: "Customer" },
  ];

  return (
    <AppShell
      title="Contacts"
      subtitle="Leads, qualified contacts, and customers across your accounts."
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
          Add contact
        </button>
      }
    >
      <DataTable
        data={filteredContacts}
        columns={columns}
        searchPlaceholder="Search contacts"
        emptyTitle={
          statusFilter === "all"
            ? "No contacts yet"
            : `No ${statusFilter} contacts`
        }
        emptyDescription="Add a lead, qualified contact, or customer to start tracking conversations."
        initialSorting={[{ id: "name", desc: false }]}
        toolbarExtra={
          <div className="segmented" role="group" aria-label="Filter by status">
            {filterButtons.map((b) => (
              <button
                key={b.value}
                type="button"
                className={statusFilter === b.value ? "active" : undefined}
                onClick={() => setStatusFilter(b.value)}
              >
                {b.label}
              </button>
            ))}
          </div>
        }
      />

      <ContactFormModal
        open={formOpen}
        initial={editing}
        organizations={organizations}
        existingContacts={contacts}
        onClose={() => setFormOpen(false)}
        onSave={async (payload) => {
          if (editing) {
            await crmApi.updateContact(editing.id, payload);
          } else {
            await crmApi.createContact(payload);
          }
          await load();
        }}
      />

      <DeleteConfirmDialog
        open={deleting !== null}
        resource="contact"
        recordId={deleting?.id ?? null}
        recordName={deleting?.name ?? ""}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) {
            await crmApi.deleteContact(deleting.id);
            await load();
          }
        }}
      />
    </AppShell>
  );
}
