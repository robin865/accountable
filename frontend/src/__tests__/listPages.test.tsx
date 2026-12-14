import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DashboardPage } from "../pages/DashboardPage";
import { OrganizationsPage } from "../pages/OrganizationsPage";
import { ContactsPage } from "../pages/ContactsPage";
import { DealsPage } from "../pages/DealsPage";
import { ActivitiesPage } from "../pages/ActivitiesPage";
import type {
  Activity,
  Contact,
  ContactStatus,
  DashboardData,
  Deal,
  DealStage,
  FunnelStagePoint,
  MonthlyWonPoint,
  Organization,
  UserActivityType,
} from "../types/crm";

interface RecordedRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: Record<string, unknown> | null;
}

interface CrmStore {
  organizations: Organization[];
  contacts: Contact[];
  deals: Deal[];
  activities: Activity[];
  monthlyWon: MonthlyWonPoint[];
  nextId: number;
  failNextDashboard: boolean;
}

function makeOrganizations(): Organization[] {
  return [
    {
      id: 1,
      name: "Northstar Logistics",
      website: "https://northstar.example",
      industry: "Logistics",
      notes: "Primary regional freight account",
      created_at: "2026-10-01T09:00:00Z",
      updated_at: "2026-11-01T09:00:00Z",
      contact_count: 2,
      deal_count: 2,
      open_deal_count: 2,
      open_deal_value: 64000,
    },
    {
      id: 2,
      name: "Harborview Health",
      website: "javascript:alert(1)",
      industry: "Healthcare",
      notes: null,
      created_at: "2026-10-05T09:00:00Z",
      updated_at: "2026-11-05T09:00:00Z",
      contact_count: 1,
      deal_count: 1,
      open_deal_count: 1,
      open_deal_value: 30000,
    },
  ];
}

function makeContacts(): Contact[] {
  return [
    {
      id: 10,
      name: "Elena Vasquez",
      email: "elena@northstar.example",
      phone: "555-0101",
      job_title: "VP Operations",
      organization_id: 1,
      organization_name: "Northstar Logistics",
      status: "customer",
      deal_count: 2,
      created_at: "2026-10-02T09:00:00Z",
      updated_at: "2026-11-02T09:00:00Z",
    },
    {
      id: 11,
      name: "Marcus Reid",
      email: "marcus@northstar.example",
      phone: "555-0102",
      job_title: "Fleet Director",
      organization_id: 1,
      organization_name: "Northstar Logistics",
      status: "lead",
      deal_count: 0,
      created_at: "2026-10-03T09:00:00Z",
      updated_at: "2026-11-03T09:00:00Z",
    },
    {
      id: 12,
      name: "Dr. Hannah Brooks",
      email: "hannah@harborview.example",
      phone: "555-0103",
      job_title: "Chief Operating Officer",
      organization_id: 2,
      organization_name: "Harborview Health",
      status: "qualified",
      deal_count: 1,
      created_at: "2026-10-06T09:00:00Z",
      updated_at: "2026-11-06T09:00:00Z",
    },
  ];
}

function makeDeals(): Deal[] {
  return [
    {
      id: 20,
      name: "Fleet Telemetry Renewal",
      organization_id: 1,
      organization_name: "Northstar Logistics",
      contact_id: 10,
      contact_name: "Elena Vasquez",
      stage: "Negotiation",
      value: 44000,
      probability: 75,
      expected_revenue: 33000,
      close_date: "2026-12-01",
      position: 0,
      is_overdue: true,
      created_at: "2026-10-10T09:00:00Z",
      updated_at: "2026-11-10T09:00:00Z",
    },
    {
      id: 21,
      name: "Clinic Scheduling Rollout",
      organization_id: 2,
      organization_name: "Harborview Health",
      contact_id: 12,
      contact_name: "Dr. Hannah Brooks",
      stage: "Proposal",
      value: 30000,
      probability: 50,
      expected_revenue: 15000,
      close_date: "2027-02-15",
      position: 0,
      is_overdue: false,
      created_at: "2026-10-12T09:00:00Z",
      updated_at: "2026-11-12T09:00:00Z",
    },
    {
      id: 22,
      name: "Warehouse Audit",
      organization_id: 1,
      organization_name: "Northstar Logistics",
      contact_id: 10,
      contact_name: "Elena Vasquez",
      stage: "Won",
      value: 52000,
      probability: 100,
      expected_revenue: 52000,
      close_date: "2026-11-20",
      position: 0,
      is_overdue: false,
      created_at: "2026-09-10T09:00:00Z",
      updated_at: "2026-11-20T09:00:00Z",
    },
  ];
}

function makeActivities(): Activity[] {
  return [
    {
      id: 101,
      type: "email",
      is_system: false,
      contact_id: 10,
      contact_name: "Elena Vasquez",
      deal_id: 20,
      deal_name: "Fleet Telemetry Renewal",
      organization_id: 1,
      organization_name: "Northstar Logistics",
      description: "Send revised MSA redlines",
      occurred_at: "2026-12-10T14:00:00Z",
      follow_up_date: "2026-12-11",
      is_done: false,
      is_overdue: true,
      is_due_today: false,
      created_at: "2026-12-10T14:00:00Z",
      updated_at: "2026-12-10T14:00:00Z",
    },
    {
      id: 102,
      type: "call",
      is_system: false,
      contact_id: 12,
      contact_name: "Dr. Hannah Brooks",
      deal_id: 21,
      deal_name: "Clinic Scheduling Rollout",
      organization_id: 2,
      organization_name: "Harborview Health",
      description: "Review clinical deployment budget",
      occurred_at: "2026-12-12T16:30:00Z",
      follow_up_date: "2026-12-20",
      is_done: false,
      is_overdue: false,
      is_due_today: false,
      created_at: "2026-12-12T16:30:00Z",
      updated_at: "2026-12-12T16:30:00Z",
    },
    {
      id: 103,
      type: "stage_change",
      is_system: true,
      contact_id: null,
      contact_name: null,
      deal_id: 20,
      deal_name: "Fleet Telemetry Renewal",
      organization_id: 1,
      organization_name: "Northstar Logistics",
      description: "Moved from Proposal to Negotiation",
      occurred_at: "2026-12-09T11:00:00Z",
      follow_up_date: null,
      is_done: false,
      is_overdue: false,
      is_due_today: false,
      created_at: "2026-12-09T11:00:00Z",
      updated_at: "2026-12-09T11:00:00Z",
    },
  ];
}

function makeMonthlyWon(): MonthlyWonPoint[] {
  return [
    { month: "2026-10", label: "Oct 2026", deals_won: 1, revenue_won: 28000 },
    { month: "2026-11", label: "Nov 2026", deals_won: 2, revenue_won: 52000 },
    { month: "2026-12", label: "Dec 2026", deals_won: 0, revenue_won: 0 },
  ];
}

function createStore(failNextDashboard = false): CrmStore {
  return {
    organizations: makeOrganizations(),
    contacts: makeContacts(),
    deals: makeDeals(),
    activities: makeActivities(),
    monthlyWon: makeMonthlyWon(),
    nextId: 200,
    failNextDashboard,
  };
}

function buildFunnel(deals: Deal[]): FunnelStagePoint[] {
  const stages: DealStage[] = [
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
  ];
  return stages.map((stage) => {
    const matching = deals.filter((d) => d.stage === stage);
    return {
      stage,
      deal_count: matching.length,
      total_value: matching.reduce((sum, d) => sum + d.value, 0),
      expected_revenue: matching.reduce(
        (sum, d) => sum + d.expected_revenue,
        0,
      ),
    };
  });
}

function buildDashboardData(store: CrmStore): DashboardData {
  const openDeals = store.deals.filter(
    (d) => d.stage !== "Won" && d.stage !== "Lost",
  );
  const wonDeals = store.deals.filter((d) => d.stage === "Won");
  const openFollowUps = store.activities.filter(
    (a) => Boolean(a.follow_up_date) && !a.is_done,
  );

  return {
    kpis: {
      open_pipeline_value: openDeals.reduce((sum, d) => sum + d.value, 0),
      open_expected_revenue: openDeals.reduce(
        (sum, d) => sum + d.expected_revenue,
        0,
      ),
      open_deal_count: openDeals.length,
      overdue_open_deals: openDeals.filter((d) => d.is_overdue).length,
      won_revenue_12m: wonDeals.reduce((sum, d) => sum + d.value, 0),
      won_deals_12m: wonDeals.length,
      open_follow_ups: openFollowUps.length,
      overdue_follow_ups: openFollowUps.filter((a) => a.is_overdue).length,
      due_today_follow_ups: openFollowUps.filter((a) => a.is_due_today).length,
    },
    monthly_won: store.monthlyWon,
    sales_funnel: buildFunnel(store.deals),
    recent_activities: store.activities.slice(0, 10),
    open_follow_ups: openFollowUps,
  };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function parseBody(init?: RequestInit): Record<string, unknown> | null {
  if (typeof init?.body !== "string" || !init.body) return null;
  return JSON.parse(init.body) as Record<string, unknown>;
}

function extractId(path: string, prefix: string): number {
  const rest = path.slice(prefix.length);
  return Number(rest.split("/")[0]);
}

function createOrganizationRecord(
  store: CrmStore,
  body: Record<string, unknown>,
): Organization {
  return {
    id: store.nextId++,
    name: String(body.name),
    website: (body.website as string | null) ?? null,
    industry: (body.industry as string | null) ?? null,
    notes: (body.notes as string | null) ?? null,
    created_at: "2026-12-14T10:00:00Z",
    updated_at: "2026-12-14T10:00:00Z",
    contact_count: 0,
    deal_count: 0,
    open_deal_count: 0,
    open_deal_value: 0,
  };
}

function getOrganizationDeleteImpact(store: CrmStore, id: number) {
  return {
    contacts_to_delete: store.contacts.filter((c) => c.organization_id === id)
      .length,
    deals_to_delete: store.deals.filter((d) => d.organization_id === id).length,
    activities_to_delete: store.activities.filter(
      (a) => a.organization_id === id,
    ).length,
  };
}

function handleOrganizationRoute(
  store: CrmStore,
  method: string,
  path: string,
  body: Record<string, unknown> | null,
): Response | null {
  if (path === "/api/organizations" && method === "GET") {
    return jsonResponse(store.organizations);
  }
  if (path === "/api/organizations" && method === "POST" && body) {
    const created = createOrganizationRecord(store, body);
    store.organizations = [...store.organizations, created];
    return jsonResponse(created, 201);
  }
  if (!path.startsWith("/api/organizations/")) return null;
  const id = extractId(path, "/api/organizations/");
  if (path.endsWith("/delete-impact") && method === "GET") {
    return jsonResponse(getOrganizationDeleteImpact(store, id));
  }
  if (method === "PATCH" && body) {
    const existing = store.organizations.find((o) => o.id === id);
    if (!existing) return jsonResponse({ detail: "Not found" }, 404);
    const updated: Organization = {
      ...existing,
      ...body,
      updated_at: "2026-12-14T12:00:00Z",
    };
    store.organizations = store.organizations.map((o) =>
      o.id === id ? updated : o,
    );
    return jsonResponse(updated);
  }
  if (method === "DELETE") {
    store.organizations = store.organizations.filter((o) => o.id !== id);
    return new Response(null, { status: 204 });
  }
  return null;
}

function findOrganizationName(
  store: CrmStore,
  orgId: number | null,
): string | null {
  const org = store.organizations.find((o) => o.id === orgId);
  return org ? org.name : null;
}

function createContactRecord(
  store: CrmStore,
  body: Record<string, unknown>,
): Contact {
  const orgId = (body.organization_id as number | null) ?? null;
  return {
    id: store.nextId++,
    name: String(body.name),
    email: (body.email as string | null) ?? null,
    phone: (body.phone as string | null) ?? null,
    job_title: (body.job_title as string | null) ?? null,
    organization_id: orgId,
    organization_name: findOrganizationName(store, orgId),
    status: body.status as ContactStatus,
    deal_count: 0,
    created_at: "2026-12-14T10:00:00Z",
    updated_at: "2026-12-14T10:00:00Z",
  };
}

function updateContactRecord(
  store: CrmStore,
  id: number,
  body: Record<string, unknown>,
): Contact | null {
  const existing = store.contacts.find((c) => c.id === id);
  if (!existing) return null;
  const orgId =
    "organization_id" in body
      ? ((body.organization_id as number | null) ?? null)
      : existing.organization_id;
  const updated: Contact = {
    ...existing,
    ...body,
    organization_id: orgId,
    organization_name: findOrganizationName(store, orgId),
    updated_at: "2026-12-14T12:00:00Z",
  };
  store.contacts = store.contacts.map((c) => (c.id === id ? updated : c));
  return updated;
}

function handleContactRoute(
  store: CrmStore,
  method: string,
  path: string,
  body: Record<string, unknown> | null,
): Response | null {
  if (path === "/api/contacts" && method === "GET") {
    return jsonResponse(store.contacts);
  }
  if (path === "/api/contacts" && method === "POST" && body) {
    const created = createContactRecord(store, body);
    store.contacts = [...store.contacts, created];
    return jsonResponse(created, 201);
  }
  if (!path.startsWith("/api/contacts/")) return null;
  const id = extractId(path, "/api/contacts/");
  if (path.endsWith("/delete-impact") && method === "GET") {
    return jsonResponse({
      deals_to_unlink: store.deals.filter((d) => d.contact_id === id).length,
      activities_to_delete: 1,
      activities_to_unlink: 1,
    });
  }
  if (method === "PATCH" && body) {
    const updated = updateContactRecord(store, id, body);
    return updated
      ? jsonResponse(updated)
      : jsonResponse({ detail: "Not found" }, 404);
  }
  if (method === "DELETE") {
    store.contacts = store.contacts.filter((c) => c.id !== id);
    return new Response(null, { status: 204 });
  }
  return null;
}

function createDealRecord(
  store: CrmStore,
  body: Record<string, unknown>,
): Deal {
  const orgId = Number(body.organization_id);
  const contactId = (body.contact_id as number | null) ?? null;
  const contact = store.contacts.find((c) => c.id === contactId);
  const value = Number(body.value);
  const probability = Number(body.probability);
  return {
    id: store.nextId++,
    name: String(body.name),
    organization_id: orgId,
    organization_name: findOrganizationName(store, orgId) ?? "Unknown",
    contact_id: contactId,
    contact_name: contact ? contact.name : null,
    stage: body.stage as DealStage,
    value,
    probability,
    expected_revenue: Math.round((value * probability) / 100),
    close_date: (body.close_date as string | null) ?? null,
    position: store.deals.length,
    is_overdue: false,
    created_at: "2026-12-14T10:00:00Z",
    updated_at: "2026-12-14T10:00:00Z",
  };
}

function updateDealRecord(
  store: CrmStore,
  id: number,
  body: Record<string, unknown>,
): Deal | null {
  const existing = store.deals.find((d) => d.id === id);
  if (!existing) return null;
  const value = body.value !== undefined ? Number(body.value) : existing.value;
  const probability =
    body.probability !== undefined
      ? Number(body.probability)
      : existing.probability;
  const updated: Deal = {
    ...existing,
    ...body,
    value,
    probability,
    expected_revenue: Math.round((value * probability) / 100),
    updated_at: "2026-12-14T12:00:00Z",
  };
  store.deals = store.deals.map((d) => (d.id === id ? updated : d));
  return updated;
}

function handleDealRoute(
  store: CrmStore,
  method: string,
  path: string,
  body: Record<string, unknown> | null,
): Response | null {
  if (path === "/api/deals" && method === "GET") {
    return jsonResponse(store.deals);
  }
  if (path === "/api/deals" && method === "POST" && body) {
    const created = createDealRecord(store, body);
    store.deals = [...store.deals, created];
    return jsonResponse(created, 201);
  }
  if (!path.startsWith("/api/deals/")) return null;
  const id = extractId(path, "/api/deals/");
  if (path.endsWith("/delete-impact") && method === "GET") {
    return jsonResponse({
      activities_to_delete: 2,
      activities_to_unlink: 1,
    });
  }
  if (method === "PATCH" && body) {
    const updated = updateDealRecord(store, id, body);
    return updated
      ? jsonResponse(updated)
      : jsonResponse({ detail: "Not found" }, 404);
  }
  if (method === "DELETE") {
    store.deals = store.deals.filter((d) => d.id !== id);
    return new Response(null, { status: 204 });
  }
  return null;
}

function matchesFollowUpFilter(item: Activity, filter: string | null): boolean {
  if (!filter || filter === "all") return true;
  if (!item.follow_up_date) return false;
  if (filter === "open") return !item.is_done;
  if (filter === "overdue") return !item.is_done && item.is_overdue;
  if (filter === "done") return item.is_done;
  return true;
}

function filterActivities(
  items: Activity[],
  query: URLSearchParams,
): Activity[] {
  const type = query.get("type");
  const orgId = query.get("organization_id");
  const followUp = query.get("follow_up");
  const q = query.get("q")?.trim().toLowerCase() ?? "";

  return items.filter((item) => {
    if (type && item.type !== type) return false;
    if (orgId && item.organization_id !== Number(orgId)) return false;
    if (!matchesFollowUpFilter(item, followUp)) return false;
    if (!q) return true;
    const haystack = [
      item.description,
      item.contact_name ?? "",
      item.deal_name ?? "",
      item.organization_name ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

function resolveActivityLinks(store: CrmStore, body: Record<string, unknown>) {
  const contactId = (body.contact_id as number | null) ?? null;
  const dealId = (body.deal_id as number | null) ?? null;
  const contact = store.contacts.find((c) => c.id === contactId);
  const deal = store.deals.find((d) => d.id === dealId);
  const orgId = deal?.organization_id ?? contact?.organization_id ?? null;

  return {
    contact_id: contactId,
    contact_name: contact ? contact.name : null,
    deal_id: dealId,
    deal_name: deal ? deal.name : null,
    organization_id: orgId,
    organization_name: findOrganizationName(store, orgId),
  };
}

function buildCreatedActivity(
  store: CrmStore,
  body: Record<string, unknown>,
): Activity {
  const links = resolveActivityLinks(store, body);

  return {
    id: store.nextId++,
    type: body.type as UserActivityType,
    is_system: false,
    ...links,
    description: String(body.description),
    occurred_at: (body.occurred_at as string) ?? "2026-12-14T15:00:00Z",
    follow_up_date: (body.follow_up_date as string | null) ?? null,
    is_done: Boolean(body.is_done),
    is_overdue: false,
    is_due_today: false,
    created_at: "2026-12-14T15:00:00Z",
    updated_at: "2026-12-14T15:00:00Z",
  };
}

function handleActivityRoute(
  store: CrmStore,
  method: string,
  path: string,
  query: URLSearchParams,
  body: Record<string, unknown> | null,
): Response | null {
  if (path === "/api/activities" && method === "GET") {
    return jsonResponse(filterActivities(store.activities, query));
  }
  if (path === "/api/activities" && method === "POST" && body) {
    const created = buildCreatedActivity(store, body);
    store.activities = [created, ...store.activities];
    return jsonResponse(created, 201);
  }
  if (!path.startsWith("/api/activities/")) return null;
  const id = extractId(path, "/api/activities/");
  if (method === "PATCH" && body) {
    const existing = store.activities.find((a) => a.id === id);
    if (!existing) return jsonResponse({ detail: "Not found" }, 404);
    const updated: Activity = {
      ...existing,
      ...body,
      updated_at: "2026-12-14T16:00:00Z",
    };
    store.activities = store.activities.map((a) => (a.id === id ? updated : a));
    return jsonResponse(updated);
  }
  if (method === "DELETE") {
    store.activities = store.activities.filter((a) => a.id !== id);
    return new Response(null, { status: 204 });
  }
  return null;
}

function handleDashboardRoute(store: CrmStore, path: string): Response | null {
  if (path !== "/api/dashboard") return null;
  if (store.failNextDashboard) {
    store.failNextDashboard = false;
    return jsonResponse({ detail: "Database temporarily unavailable" }, 500);
  }
  return jsonResponse(buildDashboardData(store));
}

function installCrmFetchStub(options?: { failNextDashboard?: boolean }) {
  const store = createStore(options?.failNextDashboard ?? false);
  const requests: RecordedRequest[] = [];

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const rawUrl = typeof input === "string" ? input : input.toString();
      const parsed = new URL(rawUrl, "http://localhost");
      const method = (init?.method ?? "GET").toUpperCase();
      const body = parseBody(init);
      requests.push({
        method,
        path: parsed.pathname,
        query: parsed.searchParams,
        body,
      });

      const response =
        handleDashboardRoute(store, parsed.pathname) ??
        handleOrganizationRoute(store, method, parsed.pathname, body) ??
        handleContactRoute(store, method, parsed.pathname, body) ??
        handleDealRoute(store, method, parsed.pathname, body) ??
        handleActivityRoute(
          store,
          method,
          parsed.pathname,
          parsed.searchParams,
          body,
        );

      if (response) return response;
      return jsonResponse(
        { detail: `Unhandled ${method} ${parsed.pathname}` },
        404,
      );
    }),
  );

  return { store, requests };
}

function renderAtRoute(route: string, ui: React.ReactElement) {
  return render(<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("DashboardPage end-to-end workflows", () => {
  it("renders funnel, KPI bento, charts, open follow-ups, and recent activity", async () => {
    installCrmFetchStub();
    renderAtRoute("/", <DashboardPage />);

    expect(
      await screen.findByText("Sales funnel by stage"),
    ).toBeInTheDocument();

    const kpis = screen.getByLabelText("Key figures");
    expect(within(kpis).getByText("$48,000")).toBeInTheDocument();
    expect(within(kpis).getByText("$74,000")).toBeInTheDocument();
    expect(within(kpis).getByText("$52,000")).toBeInTheDocument();
    expect(within(kpis).getByTestId("kpi-open-followups")).toHaveTextContent(
      "2",
    );
    expect(within(kpis).getAllByText("1 overdue")).toHaveLength(2);

    const funnel = screen.getByLabelText("Sales funnel by stage");
    expect(within(funnel).getByText("$44,000")).toBeInTheDocument();
    expect(within(funnel).getByText("$30,000")).toBeInTheDocument();

    expect(screen.getByText("Monthly revenue won")).toBeInTheDocument();
    expect(screen.getByText("Deals won by month")).toBeInTheDocument();
    expect(screen.getByText("Oct – Dec 2026")).toBeInTheDocument();
    expect(screen.getByText("3 won")).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Open follow-ups" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: 'Mark "Send revised MSA redlines" done',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Recent activity" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Moved from Proposal to Negotiation"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View all" })).toHaveAttribute(
      "href",
      "/activities",
    );
  });

  it("marks a follow-up done via PATCH and reloads the dashboard", async () => {
    const { requests } = installCrmFetchStub();
    const user = userEvent.setup();
    renderAtRoute("/", <DashboardPage />);

    const markDoneBtn = await screen.findByRole("button", {
      name: 'Mark "Send revised MSA redlines" done',
    });
    await user.click(markDoneBtn);

    await waitFor(() => {
      expect(screen.getByTestId("kpi-open-followups")).toHaveTextContent("1");
    });
    expect(
      screen.queryByRole("button", {
        name: 'Mark "Send revised MSA redlines" done',
      }),
    ).not.toBeInTheDocument();

    const patchCall = requests.find(
      (r) => r.method === "PATCH" && r.path === "/api/activities/101",
    );
    expect(patchCall?.body).toEqual({ is_done: true });
    expect(
      requests.filter((r) => r.method === "GET" && r.path === "/api/dashboard"),
    ).toHaveLength(2);
  });

  it("opens Add deal modal, posts the new deal, and refreshes dashboard figures", async () => {
    const { requests } = installCrmFetchStub();
    const user = userEvent.setup();
    renderAtRoute("/", <DashboardPage />);

    await screen.findByText("Sales funnel by stage");
    await user.click(screen.getByRole("button", { name: "Add deal" }));

    const dialog = await screen.findByRole("dialog", { name: "Add deal" });
    await user.type(within(dialog).getByLabelText("Name"), "Dock Expansion");
    await user.selectOptions(
      within(dialog).getByLabelText("Organization"),
      "1",
    );
    await user.selectOptions(
      within(dialog).getByLabelText("Main contact"),
      "10",
    );
    await user.selectOptions(
      within(dialog).getByLabelText("Stage"),
      "Negotiation",
    );
    await user.type(within(dialog).getByLabelText("Value (USD)"), "20000");
    await user.type(within(dialog).getByLabelText("Close date"), "2027-01-30");
    await user.click(within(dialog).getByRole("button", { name: "Add deal" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    const kpis = screen.getByLabelText("Key figures");
    expect(within(kpis).getByText("$94,000")).toBeInTheDocument();
    expect(within(kpis).getByText("$63,000")).toBeInTheDocument();

    const postCall = requests.find(
      (r) => r.method === "POST" && r.path === "/api/deals",
    );
    expect(postCall?.body).toEqual({
      name: "Dock Expansion",
      organization_id: 1,
      contact_id: 10,
      stage: "Negotiation",
      value: 20000,
      probability: 75,
      close_date: "2027-01-30",
    });
  });

  it("shows an error alert on initial load failure and recovers on Retry", async () => {
    installCrmFetchStub({ failNextDashboard: true });
    const user = userEvent.setup();
    renderAtRoute("/", <DashboardPage />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Database temporarily unavailable");

    await user.click(within(alert).getByRole("button", { name: "Retry" }));

    expect(
      await screen.findByText("Sales funnel by stage"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("OrganizationsPage end-to-end workflows", () => {
  it("renders open deal counts and safe external website links while blocking unsafe URLs", async () => {
    installCrmFetchStub();
    renderAtRoute("/organizations", <OrganizationsPage />);

    const northstarLink = await screen.findByRole("link", {
      name: "Northstar Logistics",
    });
    expect(northstarLink).toHaveAttribute("href", "/organizations/1");
    expect(screen.getByText("$64,000 (2)")).toBeInTheDocument();
    expect(screen.getByText("$30,000 (1)")).toBeInTheDocument();

    const safeLink = screen.getByRole("link", {
      name: "https://northstar.example",
    });
    expect(safeLink).toHaveAttribute("href", "https://northstar.example/");
    expect(safeLink).toHaveAttribute("target", "_blank");
    expect(safeLink).toHaveAttribute("rel", "noopener noreferrer");

    expect(screen.getByText("javascript:alert(1)")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "javascript:alert(1)" }),
    ).not.toBeInTheDocument();
  });

  it("creates, edits, and deletes an organization with delete-impact confirmation", async () => {
    const { requests } = installCrmFetchStub();
    const user = userEvent.setup();
    renderAtRoute("/organizations", <OrganizationsPage />);

    await screen.findByRole("link", { name: "Northstar Logistics" });

    // Create organization
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    const createDialog = screen.getByRole("dialog", {
      name: "Add organization",
    });
    await user.type(
      within(createDialog).getByLabelText("Name"),
      "Summit Energy",
    );
    await user.type(within(createDialog).getByLabelText("Industry"), "Energy");
    await user.type(
      within(createDialog).getByLabelText("Website"),
      "https://summit.example",
    );
    await user.click(
      within(createDialog).getByRole("button", { name: "Add organization" }),
    );

    expect(
      await screen.findByRole("link", { name: "Summit Energy" }),
    ).toBeInTheDocument();
    expect(
      requests.find(
        (r) => r.method === "POST" && r.path === "/api/organizations",
      )?.body,
    ).toEqual({
      name: "Summit Energy",
      industry: "Energy",
      website: "https://summit.example",
      notes: null,
    });

    // Edit organization
    await user.click(
      screen.getByRole("button", { name: "Edit Summit Energy" }),
    );
    const editDialog = screen.getByRole("dialog", {
      name: "Edit organization",
    });
    const industryInput = within(editDialog).getByLabelText("Industry");
    await user.clear(industryInput);
    await user.type(industryInput, "Clean Energy");
    await user.click(
      within(editDialog).getByRole("button", { name: "Save changes" }),
    );

    expect(await screen.findByText("Clean Energy")).toBeInTheDocument();

    // Delete organization via DeleteConfirmDialog
    await user.click(
      screen.getByRole("button", { name: "Delete Harborview Health" }),
    );
    const deleteDialog = screen.getByRole("dialog", {
      name: "Delete organization",
    });
    expect(
      await within(deleteDialog).findByText(
        "Deleting Harborview Health will also delete 1 contact, 1 deal, and 1 activity.",
      ),
    ).toBeInTheDocument();
    await user.click(
      within(deleteDialog).getByRole("button", { name: "Delete" }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole("link", { name: "Harborview Health" }),
      ).not.toBeInTheDocument();
    });
    expect(
      requests.some(
        (r) =>
          r.method === "GET" && r.path === "/api/organizations/2/delete-impact",
      ),
    ).toBe(true);
    expect(
      requests.some(
        (r) => r.method === "DELETE" && r.path === "/api/organizations/2",
      ),
    ).toBe(true);
  });
});

describe("ContactsPage end-to-end workflows", () => {
  it("renders contacts and filters by status and organization search", async () => {
    installCrmFetchStub();
    const user = userEvent.setup();
    renderAtRoute("/contacts", <ContactsPage />);

    expect(
      await screen.findByRole("link", { name: "Elena Vasquez" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Marcus Reid" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Dr. Hannah Brooks" }),
    ).toBeInTheDocument();

    const statusGroup = screen.getByRole("group", { name: "Filter by status" });
    await user.click(within(statusGroup).getByRole("button", { name: "Lead" }));
    expect(
      screen.getByRole("link", { name: "Marcus Reid" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Elena Vasquez" }),
    ).not.toBeInTheDocument();

    await user.click(within(statusGroup).getByRole("button", { name: "All" }));
    expect(
      screen.getByRole("link", { name: "Elena Vasquez" }),
    ).toBeInTheDocument();

    const searchInput = screen.getByLabelText("Search contacts");
    await user.type(searchInput, "Harborview");
    expect(
      screen.getByRole("link", { name: "Dr. Hannah Brooks" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Elena Vasquez" }),
    ).not.toBeInTheDocument();
  });

  it("creates, edits, and deletes a contact", async () => {
    const { requests } = installCrmFetchStub();
    const user = userEvent.setup();
    renderAtRoute("/contacts", <ContactsPage />);

    await screen.findByRole("link", { name: "Elena Vasquez" });

    // Create contact
    await user.click(screen.getByRole("button", { name: "Add contact" }));
    const createDialog = screen.getByRole("dialog", { name: "Add contact" });
    await user.type(within(createDialog).getByLabelText("Name"), "Nora Patel");
    await user.selectOptions(
      within(createDialog).getByLabelText("Status"),
      "qualified",
    );
    await user.selectOptions(
      within(createDialog).getByLabelText("Organization"),
      "2",
    );
    await user.type(
      within(createDialog).getByLabelText("Email"),
      "nora@harborview.example",
    );
    await user.type(
      within(createDialog).getByLabelText("Job title"),
      "Director of IT",
    );
    await user.click(
      within(createDialog).getByRole("button", { name: "Add contact" }),
    );

    expect(
      await screen.findByRole("link", { name: "Nora Patel" }),
    ).toBeInTheDocument();
    expect(
      requests.find((r) => r.method === "POST" && r.path === "/api/contacts")
        ?.body,
    ).toEqual({
      name: "Nora Patel",
      status: "qualified",
      organization_id: 2,
      email: "nora@harborview.example",
      job_title: "Director of IT",
      phone: null,
    });

    // Edit contact
    await user.click(screen.getByRole("button", { name: "Edit Nora Patel" }));
    const editDialog = screen.getByRole("dialog", { name: "Edit contact" });
    const titleInput = within(editDialog).getByLabelText("Job title");
    await user.clear(titleInput);
    await user.type(titleInput, "VP Engineering");
    await user.click(
      within(editDialog).getByRole("button", { name: "Save changes" }),
    );

    expect(await screen.findByText("VP Engineering")).toBeInTheDocument();

    // Delete contact
    await user.click(
      screen.getByRole("button", { name: "Delete Marcus Reid" }),
    );
    const deleteDialog = screen.getByRole("dialog", { name: "Delete contact" });
    expect(
      await within(deleteDialog).findByText(
        /Deleting Marcus Reid will unlink/i,
      ),
    ).toBeInTheDocument();
    await user.click(
      within(deleteDialog).getByRole("button", { name: "Delete" }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole("link", { name: "Marcus Reid" }),
      ).not.toBeInTheDocument();
    });
    expect(
      requests.some(
        (r) =>
          r.method === "GET" && r.path === "/api/contacts/11/delete-impact",
      ),
    ).toBe(true);
    expect(
      requests.some(
        (r) => r.method === "DELETE" && r.path === "/api/contacts/11",
      ),
    ).toBe(true);
  });
});

describe("DealsPage end-to-end workflows", () => {
  it("renders stage badges, expected revenue, overdue indicator, and filters by stage and organization", async () => {
    installCrmFetchStub();
    const user = userEvent.setup();
    renderAtRoute("/deals", <DealsPage />);

    expect(
      await screen.findByRole("link", { name: "Fleet Telemetry Renewal" }),
    ).toBeInTheDocument();
    expect(screen.getByText("$33,000")).toBeInTheDocument();
    expect(screen.getByText("$15,000")).toBeInTheDocument();
    expect(screen.getByText("Negotiation")).toBeInTheDocument();
    expect(screen.getByText("Proposal")).toBeInTheDocument();
    expect(screen.getAllByText("Overdue")).toHaveLength(1);

    const searchInput = screen.getByLabelText("Search deals");
    await user.type(searchInput, "Proposal");
    expect(
      screen.getByRole("link", { name: "Clinic Scheduling Rollout" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Fleet Telemetry Renewal" }),
    ).not.toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, "Northstar");
    expect(
      screen.getByRole("link", { name: "Fleet Telemetry Renewal" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Clinic Scheduling Rollout" }),
    ).not.toBeInTheDocument();
  });

  it("creates, edits, and deletes a deal", async () => {
    const { requests } = installCrmFetchStub();
    const user = userEvent.setup();
    renderAtRoute("/deals", <DealsPage />);

    await screen.findByRole("link", { name: "Fleet Telemetry Renewal" });

    // Create deal
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    const createDialog = screen.getByRole("dialog", { name: "Add deal" });
    await user.type(
      within(createDialog).getByLabelText("Name"),
      "Cold Chain Sensors",
    );
    await user.selectOptions(
      within(createDialog).getByLabelText("Organization"),
      "1",
    );
    await user.selectOptions(
      within(createDialog).getByLabelText("Main contact"),
      "10",
    );
    await user.selectOptions(
      within(createDialog).getByLabelText("Stage"),
      "Qualified",
    );
    await user.type(
      within(createDialog).getByLabelText("Value (USD)"),
      "28000",
    );
    await user.click(
      within(createDialog).getByRole("button", { name: "Add deal" }),
    );

    expect(
      await screen.findByRole("link", { name: "Cold Chain Sensors" }),
    ).toBeInTheDocument();
    expect(screen.getByText("$7,000")).toBeInTheDocument();
    expect(
      requests.find((r) => r.method === "POST" && r.path === "/api/deals")
        ?.body,
    ).toEqual({
      name: "Cold Chain Sensors",
      organization_id: 1,
      contact_id: 10,
      stage: "Qualified",
      value: 28000,
      probability: 25,
      close_date: null,
    });

    // Edit deal
    await user.click(
      screen.getByRole("button", { name: "Edit Cold Chain Sensors" }),
    );
    const editDialog = screen.getByRole("dialog", { name: "Edit deal" });
    const valueInput = within(editDialog).getByLabelText("Value (USD)");
    await user.clear(valueInput);
    await user.type(valueInput, "40000");
    await user.click(
      within(editDialog).getByRole("button", { name: "Save changes" }),
    );

    expect(await screen.findByText("$10,000")).toBeInTheDocument();

    // Delete deal
    await user.click(
      screen.getByRole("button", { name: "Delete Clinic Scheduling Rollout" }),
    );
    const deleteDialog = screen.getByRole("dialog", { name: "Delete deal" });
    expect(
      await within(deleteDialog).findByText(
        "Deleting Clinic Scheduling Rollout will delete 2 deal-only activities and keep 1 shared activity on their contacts.",
      ),
    ).toBeInTheDocument();
    await user.click(
      within(deleteDialog).getByRole("button", { name: "Delete" }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole("link", { name: "Clinic Scheduling Rollout" }),
      ).not.toBeInTheDocument();
    });
    expect(
      requests.some(
        (r) => r.method === "GET" && r.path === "/api/deals/21/delete-impact",
      ),
    ).toBe(true);
    expect(
      requests.some((r) => r.method === "DELETE" && r.path === "/api/deals/21"),
    ).toBe(true);
  });
});

describe("ActivitiesPage end-to-end workflows", () => {
  it("renders global timeline and filters by type, organization, follow-up status, and debounced search", async () => {
    const { requests } = installCrmFetchStub();
    const user = userEvent.setup();
    renderAtRoute("/activities", <ActivitiesPage />);

    expect(
      await screen.findByText("Send revised MSA redlines"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("activities-count")).toHaveTextContent(
      "3 activities",
    );
    expect(
      screen.getByText("Moved from Proposal to Negotiation"),
    ).toBeInTheDocument();
    // System stage_change row should not expose edit/delete buttons
    expect(
      screen.getAllByRole("button", { name: "Edit activity" }),
    ).toHaveLength(2);

    // Filter by type
    const typeGroup = screen.getByRole("group", { name: "Filter by type" });
    await user.click(within(typeGroup).getByRole("button", { name: "Call" }));
    await waitFor(() => {
      expect(screen.getByTestId("activities-count")).toHaveTextContent(
        "1 activity",
      );
    });
    expect(
      screen.getByText("Review clinical deployment budget"),
    ).toBeInTheDocument();

    // Reset type to All, then filter by organization + follow-up status
    await user.click(within(typeGroup).getByRole("button", { name: "All" }));
    await user.selectOptions(
      screen.getByLabelText("Filter by organization"),
      "1",
    );
    await user.selectOptions(
      screen.getByLabelText("Filter by follow-up status"),
      "overdue",
    );
    await waitFor(() => {
      expect(screen.getByTestId("activities-count")).toHaveTextContent(
        "1 activity",
      );
    });
    expect(screen.getByText("Send revised MSA redlines")).toBeInTheDocument();

    // Debounced search query
    await user.type(screen.getByLabelText("Filter activities"), "MSA");
    await waitFor(() => {
      const matching = requests.find(
        (r) =>
          r.method === "GET" &&
          r.path === "/api/activities" &&
          r.query.get("q") === "MSA",
      );
      expect(matching).toBeDefined();
      expect(matching?.query.get("organization_id")).toBe("1");
      expect(matching?.query.get("follow_up")).toBe("overdue");
    });
  });

  it("logs, edits, marks follow-up done, and deletes an activity", async () => {
    const { requests } = installCrmFetchStub();
    const user = userEvent.setup();
    renderAtRoute("/activities", <ActivitiesPage />);

    await screen.findByText("Send revised MSA redlines");

    // Log new activity
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    const createDialog = screen.getByRole("dialog", { name: "Log activity" });
    await user.selectOptions(
      within(createDialog).getByLabelText("Type"),
      "call",
    );
    await user.type(
      within(createDialog).getByLabelText("Description"),
      "Confirm security questionnaire sign-off",
    );
    await user.selectOptions(
      within(createDialog).getByLabelText("Contact"),
      "10",
    );
    await user.type(
      within(createDialog).getByLabelText("Follow-up date"),
      "2026-12-22",
    );
    await user.click(
      within(createDialog).getByRole("button", { name: "Log activity" }),
    );

    expect(
      await screen.findByText("Confirm security questionnaire sign-off"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("activities-count")).toHaveTextContent(
      "4 activities",
    );

    // Edit the logged activity
    const createdRow = screen
      .getByText("Confirm security questionnaire sign-off")
      .closest(".tl-row") as HTMLElement;
    await user.click(
      within(createdRow).getByRole("button", { name: "Edit activity" }),
    );
    const editDialog = screen.getByRole("dialog", { name: "Edit activity" });
    const descInput = within(editDialog).getByLabelText("Description");
    await user.clear(descInput);
    await user.type(descInput, "Security questionnaire approved");
    await user.click(
      within(editDialog).getByRole("button", { name: "Save changes" }),
    );

    expect(
      await screen.findByText("Security questionnaire approved"),
    ).toBeInTheDocument();

    // Mark follow-up done
    const updatedRow = screen
      .getByText("Security questionnaire approved")
      .closest(".tl-row") as HTMLElement;
    await user.click(
      within(updatedRow).getByRole("button", { name: "Mark follow-up done" }),
    );

    await waitFor(() => {
      const doneRow = screen
        .getByText("Security questionnaire approved")
        .closest(".tl-row") as HTMLElement;
      expect(within(doneRow).getByText("Done")).toBeInTheDocument();
    });
    expect(
      requests.some(
        (r) =>
          r.method === "PATCH" &&
          r.path.startsWith("/api/activities/") &&
          r.body?.is_done === true,
      ),
    ).toBe(true);

    // Delete the activity
    const rowToDelete = screen
      .getByText("Security questionnaire approved")
      .closest(".tl-row") as HTMLElement;
    await user.click(
      within(rowToDelete).getByRole("button", { name: "Delete activity" }),
    );

    await waitFor(() => {
      expect(
        screen.queryByText("Security questionnaire approved"),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByTestId("activities-count")).toHaveTextContent(
      "3 activities",
    );
    expect(
      requests.some(
        (r) => r.method === "DELETE" && r.path.startsWith("/api/activities/"),
      ),
    ).toBe(true);
  });
});
