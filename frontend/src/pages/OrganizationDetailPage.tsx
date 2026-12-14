import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { crmApi } from "../api/crm";
import type {
  Activity,
  Contact,
  Deal,
  Organization,
  OrganizationDetail,
} from "../types/crm";
import { formatCurrency, getSafeExternalUrl } from "../utils/format";
import { AppShell } from "../components/layout/AppShell";
import {
  OverdueBadge,
  StageBadge,
  StatusBadge,
} from "../components/common/Badges";
import { DeleteConfirmDialog } from "../components/common/DeleteConfirmDialog";
import { OrganizationFormModal } from "../components/forms/OrganizationFormModal";
import { ContactFormModal } from "../components/forms/ContactFormModal";
import { DealFormModal } from "../components/forms/DealFormModal";
import { ActivityFormModal } from "../components/forms/ActivityFormModal";
import { ActivityTimeline } from "../components/timeline/ActivityTimeline";

interface OrganizationDetailActionsProps {
  onEdit: () => void;
  onDelete: () => void;
}

function OrganizationDetailActions({
  onEdit,
  onDelete,
}: OrganizationDetailActionsProps) {
  return (
    <>
      <Link to="/organizations" className="btn btn-secondary">
        <ArrowLeft size={15} />
        Organizations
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

function OrganizationWebsiteValue({ website }: { website: string | null }) {
  const safeUrl = getSafeExternalUrl(website);
  if (safeUrl) {
    return (
      <a href={safeUrl} target="_blank" rel="noopener noreferrer">
        {website}
      </a>
    );
  }
  return <>{website || "—"}</>;
}

function OrganizationOverviewPanel({ org }: { org: OrganizationDetail }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Overview</h2>
        <span className="panel-meta mono">
          Open pipeline {formatCurrency(org.open_deal_value)}
        </span>
      </div>
      <div className="meta-list">
        <div>
          <div className="meta-item-label">Industry</div>
          <div className="meta-item-val">{org.industry || "—"}</div>
        </div>
        <div>
          <div className="meta-item-label">Website</div>
          <div className="meta-item-val">
            <OrganizationWebsiteValue website={org.website} />
          </div>
        </div>
        <div>
          <div className="meta-item-label">Linked records</div>
          <div className="meta-item-val mono">
            {org.contact_count} contacts / {org.deal_count} deals
          </div>
        </div>
      </div>
      {org.notes && (
        <div style={{ marginTop: 16 }}>
          <div className="meta-item-label">Notes</div>
          <p style={{ fontSize: 14, color: "var(--color-ink)", marginTop: 4 }}>
            {org.notes}
          </p>
        </div>
      )}
    </section>
  );
}

function OrganizationContactsPanel({
  org,
  onAddContact,
}: {
  org: OrganizationDetail;
  onAddContact: () => void;
}) {
  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Contacts ({org.contacts.length})</h2>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onAddContact}
        >
          <Plus size={14} />
          Add contact
        </button>
      </div>
      {org.contacts.length === 0 ? (
        <div className="empty-state">
          <strong>No contacts linked</strong>
          <span>Add a contact for {org.name}.</span>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Job title</th>
            </tr>
          </thead>
          <tbody>
            {org.contacts.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link to={`/contacts/${c.id}`} style={{ fontWeight: 600 }}>
                    {c.name}
                  </Link>
                </td>
                <td>
                  <StatusBadge status={c.status} />
                </td>
                <td>{c.job_title || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function OrganizationDealsPanel({
  org,
  onAddDeal,
}: {
  org: OrganizationDetail;
  onAddDeal: () => void;
}) {
  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Deals ({org.deals.length})</h2>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onAddDeal}
        >
          <Plus size={14} />
          Add deal
        </button>
      </div>
      {org.deals.length === 0 ? (
        <div className="empty-state">
          <strong>No deals linked</strong>
          <span>Add a deal for {org.name}.</span>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Deal</th>
              <th>Stage</th>
              <th style={{ textAlign: "right" }}>Value</th>
              <th style={{ textAlign: "right" }}>Close</th>
            </tr>
          </thead>
          <tbody>
            {org.deals.map((d) => (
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
    </div>
  );
}

function formatTimelineSubtitle(org: OrganizationDetail): string {
  const contactWord = org.contacts.length === 1 ? "contact" : "contacts";
  const dealWord = org.deals.length === 1 ? "deal" : "deals";
  return `Across ${org.contacts.length} ${contactWord} and ${org.deals.length} ${dealWord}`;
}

function fetchOrganizationDetailBundle(orgId: number) {
  return Promise.all([
    crmApi.getOrganization(orgId),
    crmApi.listOrganizations(),
    crmApi.listContacts(),
    crmApi.listDeals(),
  ]);
}

interface OrganizationDetailModalsProps {
  orgId: number;
  org: OrganizationDetail | null;
  allOrgs: Organization[];
  allContacts: Contact[];
  allDeals: Deal[];
  editOpen: boolean;
  deleteOpen: boolean;
  addContactOpen: boolean;
  addDealOpen: boolean;
  activityModalOpen: boolean;
  editingActivity: Activity | null;
  onCloseEdit: () => void;
  onCloseDelete: () => void;
  onCloseAddContact: () => void;
  onCloseAddDeal: () => void;
  onCloseActivity: () => void;
  onReload: () => Promise<void>;
  onDeleted: () => void;
}

function OrganizationDetailModals({
  orgId,
  org,
  allOrgs,
  allContacts,
  allDeals,
  editOpen,
  deleteOpen,
  addContactOpen,
  addDealOpen,
  activityModalOpen,
  editingActivity,
  onCloseEdit,
  onCloseDelete,
  onCloseAddContact,
  onCloseAddDeal,
  onCloseActivity,
  onReload,
  onDeleted,
}: OrganizationDetailModalsProps) {
  const activityContacts = editingActivity
    ? allContacts
    : (org?.contacts ?? []);
  const activityDeals = editingActivity ? allDeals : (org?.deals ?? []);

  return (
    <>
      <OrganizationFormModal
        open={editOpen}
        initial={org}
        existingOrganizations={allOrgs}
        onClose={onCloseEdit}
        onSave={async (payload) => {
          await crmApi.updateOrganization(orgId, payload);
          await onReload();
        }}
      />

      <ContactFormModal
        open={addContactOpen}
        defaultOrganizationId={orgId}
        organizations={allOrgs}
        existingContacts={allContacts}
        onClose={onCloseAddContact}
        onSave={async (payload) => {
          await crmApi.createContact(payload);
          await onReload();
        }}
      />

      <DealFormModal
        open={addDealOpen}
        defaultOrganizationId={orgId}
        organizations={allOrgs}
        contacts={allContacts}
        onClose={onCloseAddDeal}
        onSave={async (payload) => {
          await crmApi.createDeal(payload);
          await onReload();
        }}
      />

      <ActivityFormModal
        open={activityModalOpen}
        initial={editingActivity}
        contacts={activityContacts}
        deals={activityDeals}
        onClose={onCloseActivity}
        onSave={async (payload) => {
          if (editingActivity) {
            await crmApi.updateActivity(editingActivity.id, payload);
          } else {
            await crmApi.createActivity(payload);
          }
          await onReload();
        }}
      />

      <DeleteConfirmDialog
        open={deleteOpen}
        resource="organization"
        recordId={org?.id ?? null}
        recordName={org?.name ?? ""}
        onClose={onCloseDelete}
        onConfirm={async () => {
          await crmApi.deleteOrganization(orgId);
          onDeleted();
        }}
      />
    </>
  );
}

function OrganizationDetailView({ orgId }: { orgId: number }) {
  const navigate = useNavigate();

  const [org, setOrg] = useState<OrganizationDetail | null>(null);
  const [allOrgs, setAllOrgs] = useState<Organization[]>([]);
  const [allContacts, setAllContacts] = useState<Contact[]>([]);
  const [allDeals, setAllDeals] = useState<Deal[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [addDealOpen, setAddDealOpen] = useState(false);
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);

  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setError(null);
    try {
      const [detail, orgList, contactList, dealList] =
        await fetchOrganizationDetailBundle(orgId);
      if (reqId !== requestIdRef.current) return;
      setOrg(detail);
      setAllOrgs(orgList);
      setAllContacts(contactList);
      setAllDeals(dealList);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(
        err instanceof Error ? err.message : "Could not load organization.",
      );
    }
  }, [orgId]);

  useEffect(() => {
    const reqId = ++requestIdRef.current;
    fetchOrganizationDetailBundle(orgId)
      .then(([detail, orgList, contactList, dealList]) => {
        if (reqId !== requestIdRef.current) return;
        setOrg(detail);
        setAllOrgs(orgList);
        setAllContacts(contactList);
        setAllDeals(dealList);
        setError(null);
      })
      .catch((err) => {
        if (reqId !== requestIdRef.current) return;
        setError(
          err instanceof Error ? err.message : "Could not load organization.",
        );
      });
    return () => {
      requestIdRef.current += 1;
    };
  }, [orgId]);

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
      title={org?.name ?? "Organization"}
      subtitle={org?.industry ?? "Organization record"}
      error={error}
      onRetry={load}
      actions={
        org && (
          <OrganizationDetailActions
            onEdit={() => setEditOpen(true)}
            onDelete={() => setDeleteOpen(true)}
          />
        )
      }
    >
      {!org ? (
        <div className="panel">
          <p style={{ color: "var(--color-ink-muted)", fontSize: 14 }}>
            Loading organization...
          </p>
        </div>
      ) : (
        <>
          <OrganizationOverviewPanel org={org} />

          <section className="detail-grid">
            <OrganizationContactsPanel
              org={org}
              onAddContact={() => setAddContactOpen(true)}
            />
            <OrganizationDealsPanel
              org={org}
              onAddDeal={() => setAddDealOpen(true)}
            />
          </section>

          <ActivityTimeline
            items={org.timeline}
            subtitle={formatTimelineSubtitle(org)}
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

      <OrganizationDetailModals
        orgId={orgId}
        org={org}
        allOrgs={allOrgs}
        allContacts={allContacts}
        allDeals={allDeals}
        editOpen={editOpen}
        deleteOpen={deleteOpen}
        addContactOpen={addContactOpen}
        addDealOpen={addDealOpen}
        activityModalOpen={activityModalOpen}
        editingActivity={editingActivity}
        onCloseEdit={() => setEditOpen(false)}
        onCloseDelete={() => setDeleteOpen(false)}
        onCloseAddContact={() => setAddContactOpen(false)}
        onCloseAddDeal={() => setAddDealOpen(false)}
        onCloseActivity={() => setActivityModalOpen(false)}
        onReload={load}
        onDeleted={() => navigate("/organizations")}
      />
    </AppShell>
  );
}

export function OrganizationDetailPage() {
  const { id } = useParams();
  return <OrganizationDetailView key={id} orgId={Number(id)} />;
}
