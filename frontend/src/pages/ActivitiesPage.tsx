import { useCallback, useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { crmApi } from "../api/crm";
import type {
  Activity,
  AllActivityType,
  Contact,
  Deal,
  Organization,
} from "../types/crm";
import { AppShell } from "../components/layout/AppShell";
import { ActivityFormModal } from "../components/forms/ActivityFormModal";
import { ActivityTimeline } from "../components/timeline/ActivityTimeline";

type TypeFilter = "all" | AllActivityType;
type FollowUpFilter = "all" | "open" | "overdue" | "done";

const TYPE_OPTIONS: Array<{ value: TypeFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "note", label: "Note" },
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "stage_change", label: "Stage" },
];

export function ActivitiesPage() {
  const [items, setItems] = useState<Activity[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [orgFilter, setOrgFilter] = useState<string>("");
  const [followUpFilter, setFollowUpFilter] = useState<FollowUpFilter>("all");
  const [searchText, setSearchText] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);

  const loadMetadata = useCallback(async () => {
    try {
      const [orgList, contactList, dealList] = await Promise.all([
        crmApi.listOrganizations(),
        crmApi.listContacts(),
        crmApi.listDeals(),
      ]);
      setOrganizations(orgList);
      setContacts(contactList);
      setDeals(dealList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load CRM records.",
      );
    }
  }, []);

  const loadActivities = useCallback(
    async (isCancelled?: () => boolean) => {
      setError(null);
      try {
        const data = await crmApi.listActivities({
          type: typeFilter === "all" ? undefined : typeFilter,
          organization_id: orgFilter ? Number(orgFilter) : undefined,
          follow_up: followUpFilter,
          q: searchText,
        });
        if (isCancelled?.()) return;
        setItems(data);
      } catch (err) {
        if (isCancelled?.()) return;
        setError(
          err instanceof Error ? err.message : "Could not load activities.",
        );
      } finally {
        if (!isCancelled?.()) setLoading(false);
      }
    },
    [typeFilter, orgFilter, followUpFilter, searchText],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      crmApi.listOrganizations(),
      crmApi.listContacts(),
      crmApi.listDeals(),
    ])
      .then(([orgList, contactList, dealList]) => {
        if (cancelled) return;
        setOrganizations(orgList);
        setContacts(contactList);
        setDeals(dealList);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Could not load CRM records.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const delay = searchText.trim() ? 150 : 0;
    const timer = window.setTimeout(() => {
      void loadActivities(() => cancelled);
    }, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loadActivities, searchText]);

  async function handleDelete(activity: Activity) {
    try {
      await crmApi.deleteActivity(activity.id);
      await loadActivities();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete activity.",
      );
    }
  }

  async function handleToggleDone(activity: Activity) {
    try {
      await crmApi.updateActivity(activity.id, { is_done: !activity.is_done });
      await loadActivities();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update follow-up.",
      );
    }
  }

  const hasActiveFilters =
    typeFilter !== "all" ||
    orgFilter !== "" ||
    followUpFilter !== "all" ||
    searchText.trim() !== "";

  return (
    <AppShell
      title="Activities"
      subtitle="Notes, calls, emails, and deal stage moves across the CRM."
      error={error}
      onRetry={() => {
        void loadMetadata();
        void loadActivities();
      }}
      actions={
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus size={15} />
          Log activity
        </button>
      }
    >
      <section className="panel">
        <div className="table-toolbar">
          <div className="table-toolbar-left">
            <div className="table-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Filter activities"
                placeholder="Search activities, contacts, deals"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>

            <div className="segmented" role="group" aria-label="Filter by type">
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={typeFilter === opt.value ? "active" : ""}
                  onClick={() => setTypeFilter(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              className="toolbar-select"
              aria-label="Filter by organization"
              value={orgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
            >
              <option value="">All organizations</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>

            <select
              className="toolbar-select"
              aria-label="Filter by follow-up status"
              value={followUpFilter}
              onChange={(e) =>
                setFollowUpFilter(e.target.value as FollowUpFilter)
              }
            >
              <option value="all">All follow-ups</option>
              <option value="open">Open follow-ups</option>
              <option value="overdue">Overdue follow-ups</option>
              <option value="done">Completed follow-ups</option>
            </select>
          </div>

          <span className="panel-meta mono" data-testid="activities-count">
            {items.length} {items.length === 1 ? "activity" : "activities"}
          </span>
        </div>

        {loading && items.length === 0 ? (
          <p style={{ color: "var(--color-ink-muted)", fontSize: 14 }}>
            Loading activities...
          </p>
        ) : (
          <ActivityTimeline
            items={items}
            showOrganization
            hideHeader
            emptyTitle={
              hasActiveFilters
                ? "No matching activities"
                : "No activity recorded yet"
            }
            emptySubtitle={
              hasActiveFilters
                ? "Try clearing or widening your filters."
                : "Log a note, call, or email to start building your sales history."
            }
            onEdit={(act) => {
              setEditing(act);
              setModalOpen(true);
            }}
            onDelete={handleDelete}
            onToggleDone={handleToggleDone}
          />
        )}
      </section>

      <ActivityFormModal
        open={modalOpen}
        initial={editing}
        contacts={contacts}
        deals={deals}
        onClose={() => setModalOpen(false)}
        onSave={async (payload) => {
          if (editing) {
            await crmApi.updateActivity(editing.id, payload);
          } else {
            await crmApi.createActivity(payload);
          }
          await loadActivities();
        }}
      />
    </AppShell>
  );
}
