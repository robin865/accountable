import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { crmApi } from "../api/crm";
import type {
  Activity,
  Contact,
  Deal,
  DealDetail,
  Organization,
} from "../types/crm";
import { formatCurrency } from "../utils/format";
import { AppShell } from "../components/layout/AppShell";
import { OverdueBadge, StageBadge } from "../components/common/Badges";
import { DeleteConfirmDialog } from "../components/common/DeleteConfirmDialog";
import { DealFormModal } from "../components/forms/DealFormModal";
import { ActivityFormModal } from "../components/forms/ActivityFormModal";
import { ActivityTimeline } from "../components/timeline/ActivityTimeline";

interface DealDetailActionsProps {
  onEdit: () => void;
  onDelete: () => void;
}

function DealDetailActions({ onEdit, onDelete }: DealDetailActionsProps) {
  return (
    <>
      <Link to="/deals" className="btn btn-secondary">
        <ArrowLeft size={15} />
        Deals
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

function DealMetricsStrip({ deal }: { deal: DealDetail }) {
  return (
    <section className="metrics-strip">
      <div className="metric-card">
        <div className="metric-card-label">Value</div>
        <div className="metric-card-val mono">{formatCurrency(deal.value)}</div>
      </div>
      <div className="metric-card">
        <div className="metric-card-label">Probability</div>
        <div className="metric-card-val mono">{deal.probability}%</div>
      </div>
      <div className="metric-card">
        <div className="metric-card-label">Expected revenue</div>
        <div
          className="metric-card-val mono"
          style={{ color: "var(--color-primary-text)" }}
        >
          {formatCurrency(deal.expected_revenue)}
        </div>
      </div>
      <div className="metric-card">
        <div className="metric-card-label">Close date</div>
        <div
          className="metric-card-val mono"
          style={{
            fontSize: 18,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span>{deal.close_date || "None"}</span>
          {deal.is_overdue && <OverdueBadge />}
        </div>
      </div>
    </section>
  );
}

function DealSummaryPanel({ deal }: { deal: DealDetail }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Deal summary</h2>
        <StageBadge stage={deal.stage} />
      </div>
      <div className="meta-list">
        <div>
          <div className="meta-item-label">Organization</div>
          <div className="meta-item-val">
            <Link to={`/organizations/${deal.organization.id}`}>
              {deal.organization.name}
            </Link>
          </div>
        </div>
        <div>
          <div className="meta-item-label">Main contact</div>
          <div className="meta-item-val">
            {deal.contact ? (
              <Link to={`/contacts/${deal.contact.id}`}>
                {deal.contact.name}
              </Link>
            ) : (
              "None"
            )}
          </div>
        </div>
        <div>
          <div className="meta-item-label">Stage</div>
          <div className="meta-item-val">{deal.stage}</div>
        </div>
      </div>
    </section>
  );
}

function fetchDealDetailBundle(dealId: number) {
  return Promise.all([
    crmApi.getDeal(dealId),
    crmApi.listOrganizations(),
    crmApi.listContacts(),
    crmApi.listDeals(),
  ]);
}

function DealDetailView({ dealId }: { dealId: number }) {
  const navigate = useNavigate();

  const [deal, setDeal] = useState<DealDetail | null>(null);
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
        await fetchDealDetailBundle(dealId);
      if (reqId !== requestIdRef.current) return;
      setDeal(detail);
      setAllOrgs(orgList);
      setAllContacts(contactList);
      setAllDeals(dealList);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : "Could not load deal.");
    }
  }, [dealId]);

  useEffect(() => {
    const reqId = ++requestIdRef.current;
    fetchDealDetailBundle(dealId)
      .then(([detail, orgList, contactList, dealList]) => {
        if (reqId !== requestIdRef.current) return;
        setDeal(detail);
        setAllOrgs(orgList);
        setAllContacts(contactList);
        setAllDeals(dealList);
        setError(null);
      })
      .catch((err) => {
        if (reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : "Could not load deal.");
      });
    return () => {
      requestIdRef.current += 1;
    };
  }, [dealId]);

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
      title={deal?.name ?? "Deal"}
      subtitle={deal ? `${deal.organization.name}` : "Deal record and timeline"}
      error={error}
      onRetry={load}
      actions={
        deal && (
          <DealDetailActions
            onEdit={() => setEditOpen(true)}
            onDelete={() => setDeleteOpen(true)}
          />
        )
      }
    >
      {!deal ? (
        <div className="panel">
          <p style={{ color: "var(--color-ink-muted)", fontSize: 14 }}>
            Loading deal...
          </p>
        </div>
      ) : (
        <>
          <DealMetricsStrip deal={deal} />
          <DealSummaryPanel deal={deal} />
          <ActivityTimeline
            items={deal.timeline}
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

      <DealFormModal
        open={editOpen}
        initial={deal}
        organizations={allOrgs}
        contacts={allContacts}
        onClose={() => setEditOpen(false)}
        onSave={async (payload) => {
          await crmApi.updateDeal(dealId, payload);
          await load();
        }}
      />

      <ActivityFormModal
        open={activityModalOpen}
        initial={editingActivity}
        defaultDealId={dealId}
        defaultContactId={deal?.contact?.id ?? null}
        contacts={allContacts}
        deals={allDeals}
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
        resource="deal"
        recordId={deal?.id ?? null}
        recordName={deal?.name ?? ""}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          await crmApi.deleteDeal(dealId);
          navigate("/deals");
        }}
      />
    </AppShell>
  );
}

export function DealDetailPage() {
  const { id } = useParams();
  return <DealDetailView key={id} dealId={Number(id)} />;
}
