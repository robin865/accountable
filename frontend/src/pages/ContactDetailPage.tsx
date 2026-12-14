import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { crmApi } from "../api/crm";
import type {
  Activity,
  Contact,
  ContactDetail,
  Deal,
  Organization,
} from "../types/crm";
import { formatCurrency } from "../utils/format";
import { AppShell } from "../components/layout/AppShell";
import {
  OverdueBadge,
  StageBadge,
  StatusBadge,
} from "../components/common/Badges";
import { DeleteConfirmDialog } from "../components/common/DeleteConfirmDialog";
import { ContactFormModal } from "../components/forms/ContactFormModal";
import { ActivityFormModal } from "../components/forms/ActivityFormModal";
import { ActivityTimeline } from "../components/timeline/ActivityTimeline";

interface ContactDetailActionsProps {
  onEdit: () => void;
  onDelete: () => void;
}

function ContactDetailActions({ onEdit, onDelete }: ContactDetailActionsProps) {
  return (
    <>
      <Link to="/contacts" className="btn btn-secondary">
        <ArrowLeft size={15} />
        Contacts
      </Link>
      <button type="button" className="btn btn-secondary" onClick={onEdit}>
        <Pencil size={15} />
        Edit
      </button>
      <button type="button" className="btn btn-danger" onClick={onDelete}>
        <Trash2 size={15} />
        Delete
      </button>
    </>
  );
}

function ContactDetailsPanel({ contact }: { contact: ContactDetail }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Details</h2>
        <StatusBadge status={contact.status} />
      </div>
      <div className="meta-list">
        <div>
          <div className="meta-item-label">Organization</div>
          <div className="meta-item-val">
            {contact.organization ? (
              <Link to={`/organizations/${contact.organization.id}`}>
                {contact.organization.name}
              </Link>
            ) : (
              "No organization"
            )}
          </div>
        </div>
        <div>
          <div className="meta-item-label">Email</div>
          <div className="meta-item-val">{contact.email || "—"}</div>
        </div>
        <div>
          <div className="meta-item-label">Phone</div>
          <div className="meta-item-val mono">{contact.phone || "—"}</div>
        </div>
      </div>
    </section>
  );
}

function ContactDealsPanel({ contact }: { contact: ContactDetail }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Linked deals ({contact.deals.length})</h2>
        <span className="panel-meta">Where {contact.name} is main contact</span>
      </div>
      {contact.deals.length === 0 ? (
        <div className="empty-state">
          <strong>No linked deals</strong>
          <span>Deals naming {contact.name} as main contact appear here.</span>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Deal</th>
              <th>Stage</th>
              <th style={{ textAlign: "right" }}>Value</th>
              <th style={{ textAlign: "right" }}>Probability</th>
              <th style={{ textAlign: "right" }}>Close date</th>
            </tr>
          </thead>
          <tbody>
            {contact.deals.map((d) => (
              <tr key={d.id}>
                <td>
                  <Link to={`/deals/${d.id}`} style={{ fontWeight: 600 }}>
                    {d.name}
                  </Link>
                </td>
                <td>
                  <StageBadge stage={d.stage} />
                </td>
                <td
                  className="mono"
                  style={{ textAlign: "right", fontWeight: 600 }}
                >
                  {formatCurrency(d.value)}
                </td>
                <td className="mono" style={{ textAlign: "right" }}>
                  {d.probability}%
                </td>
                <td style={{ textAlign: "right" }}>
                  <span className="mono" style={{ fontSize: 12.5 }}>
                    {d.close_date || "—"}
                  </span>{" "}
                  {d.is_overdue && <OverdueBadge />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function fetchContactDetailBundle(contactId: number) {
  return Promise.all([
    crmApi.getContact(contactId),
    crmApi.listOrganizations(),
    crmApi.listContacts(),
    crmApi.listDeals(),
  ]);
}

function ContactDetailView({ contactId }: { contactId: number }) {
  const navigate = useNavigate();

  const [contact, setContact] = useState<ContactDetail | null>(null);
  const [allOrgs, setAllOrgs] = useState<Organization[]>([]);
  const [allContacts, setAllContacts] = useState<Contact[]>([]);
  const [allDeals, setAllDeals] = useState<Deal[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);

  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setError(null);
    try {
      const [detail, orgList, contactList, dealList] =
        await fetchContactDetailBundle(contactId);
      if (reqId !== requestIdRef.current) return;
      setContact(detail);
      setAllOrgs(orgList);
      setAllContacts(contactList);
      setAllDeals(dealList);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : "Could not load contact.");
    }
  }, [contactId]);

  useEffect(() => {
    const reqId = ++requestIdRef.current;
    fetchContactDetailBundle(contactId)
      .then(([detail, orgList, contactList, dealList]) => {
        if (reqId !== requestIdRef.current) return;
        setContact(detail);
        setAllOrgs(orgList);
        setAllContacts(contactList);
        setAllDeals(dealList);
        setError(null);
      })
      .catch((err) => {
        if (reqId !== requestIdRef.current) return;
        setError(
          err instanceof Error ? err.message : "Could not load contact.",
        );
      });
    return () => {
      requestIdRef.current += 1;
    };
  }, [contactId]);

  async function handleDeleteActivity(activity: Activity) {
    try {
      await crmApi.deleteActivity(activity.id);
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete activity.",
      );
    }
  }

  async function handleToggleDone(activity: Activity) {
    try {
      await crmApi.updateActivity(activity.id, { is_done: !activity.is_done });
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update follow-up.",
      );
    }
  }

  return (
    <AppShell
      title={contact?.name ?? "Contact"}
      subtitle={contact?.job_title ?? "Contact profile and timeline"}
      error={error}
      onRetry={load}
      actions={
        contact && (
          <ContactDetailActions
            onEdit={() => setEditOpen(true)}
            onDelete={() => setDeleteOpen(true)}
          />
        )
      }
    >
      {!contact ? (
        <div className="panel">
          <p style={{ color: "var(--color-ink-muted)", fontSize: 14 }}>
            Loading contact...
          </p>
        </div>
      ) : (
        <>
          <ContactDetailsPanel contact={contact} />
          <ContactDealsPanel contact={contact} />
          <ActivityTimeline
            items={contact.timeline}
            onLogNew={() => {
              setEditingActivity(null);
              setActivityModalOpen(true);
            }}
            onEdit={(act) => {
              setEditingActivity(act);
              setActivityModalOpen(true);
            }}
            onDelete={handleDeleteActivity}
            onToggleDone={handleToggleDone}
          />
        </>
      )}

      <ContactFormModal
        open={editOpen}
        initial={contact}
        organizations={allOrgs}
        existingContacts={allContacts}
        onClose={() => setEditOpen(false)}
        onSave={async (payload) => {
          await crmApi.updateContact(contactId, payload);
          await load();
        }}
      />

      <ActivityFormModal
        open={activityModalOpen}
        initial={editingActivity}
        defaultContactId={contactId}
        contacts={allContacts}
        deals={editingActivity ? allDeals : (contact?.deals ?? [])}
        onClose={() => setActivityModalOpen(false)}
        onSave={async (payload) => {
          if (editingActivity) {
            await crmApi.updateActivity(editingActivity.id, payload);
          } else {
            await crmApi.createActivity(payload);
          }
          await load();
        }}
      />

      <DeleteConfirmDialog
        open={deleteOpen}
        resource="contact"
        recordId={contact?.id ?? null}
        recordName={contact?.name ?? ""}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          await crmApi.deleteContact(contactId);
          navigate("/contacts");
        }}
      />
    </AppShell>
  );
}

export function ContactDetailPage() {
  const { id } = useParams();
  return <ContactDetailView key={id} contactId={Number(id)} />;
}
