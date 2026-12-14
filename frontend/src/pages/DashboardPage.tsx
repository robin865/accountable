import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { crmApi } from "../api/crm";
import type { Contact, DashboardData, Organization } from "../types/crm";
import { AppShell } from "../components/layout/AppShell";
import { SalesFunnelCard } from "../components/dashboard/SalesFunnelCard";
import { KpiBentoGrid } from "../components/dashboard/KpiBentoGrid";
import { WonChartsRow } from "../components/dashboard/WonChartsRow";
import { FollowUpsTable } from "../components/dashboard/FollowUpsTable";
import { RecentActivityList } from "../components/dashboard/RecentActivityList";
import { DealFormModal } from "../components/forms/DealFormModal";

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyFollowUp, setBusyFollowUp] = useState<number | null>(null);
  const [addDealOpen, setAddDealOpen] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const dash = await crmApi.getDashboard();
      setData(dash);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load dashboard.",
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    crmApi
      .getDashboard()
      .then((dash) => {
        if (cancelled) return;
        setData(dash);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Could not load dashboard.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function openAddDeal() {
    try {
      const [orgList, contactList] = await Promise.all([
        crmApi.listOrganizations(),
        crmApi.listContacts(),
      ]);
      setOrgs(orgList);
      setContacts(contactList);
      setAddDealOpen(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not open deal form.",
      );
    }
  }

  async function handleMarkDone(activityId: number) {
    setBusyFollowUp(activityId);
    setError(null);
    try {
      await crmApi.updateActivity(activityId, { is_done: true });
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update follow-up.",
      );
    } finally {
      setBusyFollowUp(null);
    }
  }

  const todayDisplay = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <AppShell
      title="Dashboard"
      subtitle={`Pipeline standing and monthly revenue through ${todayDisplay}.`}
      error={error}
      onRetry={load}
      actions={
        <>
          <Link to="/pipeline" className="btn btn-secondary">
            Open pipeline
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            onClick={openAddDeal}
          >
            Add deal
          </button>
        </>
      }
    >
      {!data ? (
        <div className="panel">
          <p style={{ color: "var(--color-ink-muted)", fontSize: 14 }}>
            Loading dashboard...
          </p>
        </div>
      ) : (
        <>
          <section className="showcase-grid">
            <SalesFunnelCard stages={data.sales_funnel} />
            <KpiBentoGrid kpis={data.kpis} />
          </section>

          <WonChartsRow monthlyWon={data.monthly_won} />

          <section className="ops-row">
            <FollowUpsTable
              followUps={data.open_follow_ups}
              busyId={busyFollowUp}
              onMarkDone={handleMarkDone}
            />
            <RecentActivityList activities={data.recent_activities} />
          </section>
        </>
      )}

      <DealFormModal
        open={addDealOpen}
        organizations={orgs}
        contacts={contacts}
        onClose={() => setAddDealOpen(false)}
        onSave={async (payload) => {
          await crmApi.createDeal(payload);
          await load();
        }}
      />
    </AppShell>
  );
}
