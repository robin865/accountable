import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OrganizationDetailPage } from "../pages/OrganizationDetailPage";
import { ContactDetailPage } from "../pages/ContactDetailPage";
import { DealDetailPage } from "../pages/DealDetailPage";
import { PipelinePage } from "../pages/PipelinePage";
import type {
  Activity,
  BoardSummary,
  Contact,
  ContactDetail,
  ContactStatus,
  Deal,
  DealDetail,
  DealStage,
  Organization,
  OrganizationDetail,
  UserActivityType,
} from "../types/crm";
import {
  DEAL_STAGES,
  OPEN_STAGES,
  STAGE_DEFAULT_PROBABILITY,
  calcExpectedRevenue,
} from "../utils/format";

interface RecordedRequest {
  method: string;
  path: string;
  body?: unknown;
}

interface FailureSpec {
  status: number;
  detail: string;
}

interface CrmStore {
  orgs: Organization[];
  contacts: Contact[];
  deals: Deal[];
  activities: Activity[];
  nextId: number;
  tick: number;
  requests: RecordedRequest[];
  failures: Map<string, FailureSpec>;
}

const BASE_TIME = "2026-12-01T10:00:00Z";

function nextTimestamp(store: CrmStore): string {
  store.tick += 1;
  const sec = String(store.tick).padStart(2, "0");
  return `2026-12-02T10:00:${sec}Z`;
}

function createSeedStore(): CrmStore {
  return {
    nextId: 100,
    tick: 1,
    requests: [],
    failures: new Map(),
    orgs: [
      {
        id: 1,
        name: "Acme Manufacturing",
        website: "https://acme.example.com",
        industry: "Manufacturing",
        notes: "Primary enterprise account.",
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
        contact_count: 1,
        deal_count: 4,
        open_deal_count: 3,
        open_deal_value: 120000,
      },
      {
        id: 2,
        name: "Beacon Labs",
        website: "javascript:alert(1)",
        industry: "Biotech",
        notes: null,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
        contact_count: 1,
        deal_count: 2,
        open_deal_count: 1,
        open_deal_value: 30000,
      },
    ],
    contacts: [
      {
        id: 10,
        name: "Grace Alcott",
        email: "grace@acme.example.com",
        phone: "555-0101",
        job_title: "VP Operations",
        organization_id: 1,
        organization_name: "Acme Manufacturing",
        status: "customer",
        deal_count: 4,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
      },
      {
        id: 11,
        name: "Marcus Reed",
        email: "marcus@beacon.example.com",
        phone: "555-0202",
        job_title: "CTO",
        organization_id: 2,
        organization_name: "Beacon Labs",
        status: "qualified",
        deal_count: 2,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
      },
    ],
    deals: [
      {
        id: 20,
        name: "Plant Sensor Rollout",
        organization_id: 1,
        organization_name: "Acme Manufacturing",
        contact_id: 10,
        contact_name: "Grace Alcott",
        stage: "New",
        value: 20000,
        probability: 10,
        expected_revenue: 2000,
        close_date: "2027-02-15",
        position: 0,
        is_overdue: false,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
      },
      {
        id: 21,
        name: "Warehouse Automation",
        organization_id: 1,
        organization_name: "Acme Manufacturing",
        contact_id: 10,
        contact_name: "Grace Alcott",
        stage: "Qualified",
        value: 40000,
        probability: 25,
        expected_revenue: 10000,
        close_date: "2025-01-10",
        position: 0,
        is_overdue: true,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
      },
      {
        id: 22,
        name: "Lab Analytics Suite",
        organization_id: 2,
        organization_name: "Beacon Labs",
        contact_id: 11,
        contact_name: "Marcus Reed",
        stage: "Proposal",
        value: 30000,
        probability: 50,
        expected_revenue: 15000,
        close_date: "2027-03-01",
        position: 0,
        is_overdue: false,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
      },
      {
        id: 23,
        name: "Enterprise Renewal",
        organization_id: 1,
        organization_name: "Acme Manufacturing",
        contact_id: 10,
        contact_name: "Grace Alcott",
        stage: "Negotiation",
        value: 60000,
        probability: 75,
        expected_revenue: 45000,
        close_date: "2027-04-01",
        position: 0,
        is_overdue: false,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
      },
      {
        id: 24,
        name: "Initial Pilot",
        organization_id: 1,
        organization_name: "Acme Manufacturing",
        contact_id: 10,
        contact_name: "Grace Alcott",
        stage: "Won",
        value: 50000,
        probability: 100,
        expected_revenue: 50000,
        close_date: "2026-10-15",
        position: 0,
        is_overdue: false,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
      },
      {
        id: 25,
        name: "Legacy Migration",
        organization_id: 2,
        organization_name: "Beacon Labs",
        contact_id: 11,
        contact_name: "Marcus Reed",
        stage: "Lost",
        value: 15000,
        probability: 0,
        expected_revenue: 0,
        close_date: "2026-09-20",
        position: 0,
        is_overdue: false,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
      },
    ],
    activities: [
      {
        id: 30,
        type: "call",
        is_system: false,
        contact_id: 10,
        contact_name: "Grace Alcott",
        deal_id: 20,
        deal_name: "Plant Sensor Rollout",
        organization_id: 1,
        organization_name: "Acme Manufacturing",
        description: "Kickoff discovery call",
        occurred_at: "2026-12-01T14:30:00Z",
        follow_up_date: "2027-01-20",
        is_done: false,
        is_overdue: false,
        is_due_today: false,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
      },
      {
        id: 31,
        type: "stage_change",
        is_system: true,
        contact_id: null,
        contact_name: null,
        deal_id: 20,
        deal_name: "Plant Sensor Rollout",
        organization_id: 1,
        organization_name: "Acme Manufacturing",
        description: "Deal created in New",
        occurred_at: "2026-11-28T09:00:00Z",
        follow_up_date: null,
        is_done: false,
        is_overdue: false,
        is_due_today: false,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
      },
      {
        id: 32,
        type: "email",
        is_system: false,
        contact_id: 11,
        contact_name: "Marcus Reed",
        deal_id: 22,
        deal_name: "Lab Analytics Suite",
        organization_id: 2,
        organization_name: "Beacon Labs",
        description: "Sent Beacon proposal deck",
        occurred_at: "2026-11-30T11:15:00Z",
        follow_up_date: "2025-01-05",
        is_done: false,
        is_overdue: true,
        is_due_today: false,
        created_at: BASE_TIME,
        updated_at: BASE_TIME,
      },
    ],
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function buildOrgDetail(
  store: CrmStore,
  orgId: number,
): OrganizationDetail | null {
  const org = store.orgs.find((o) => o.id === orgId);
  if (!org) return null;
  const contacts = store.contacts.filter((c) => c.organization_id === orgId);
  const deals = store.deals.filter((d) => d.organization_id === orgId);
  const contactIds = new Set(contacts.map((c) => c.id));
  const dealIds = new Set(deals.map((d) => d.id));
  const timeline = store.activities.filter(
    (a) =>
      (a.contact_id !== null && contactIds.has(a.contact_id)) ||
      (a.deal_id !== null && dealIds.has(a.deal_id)),
  );
  const openDeals = deals.filter((d) => OPEN_STAGES.includes(d.stage));
  const openValue = openDeals.reduce((sum, d) => sum + d.value, 0);
  return {
    ...org,
    contact_count: contacts.length,
    deal_count: deals.length,
    open_deal_count: openDeals.length,
    open_deal_value: openValue,
    contacts,
    deals,
    timeline,
  };
}

function buildContactDetail(
  store: CrmStore,
  contactId: number,
): ContactDetail | null {
  const contact = store.contacts.find((c) => c.id === contactId);
  if (!contact) return null;
  const org = store.orgs.find((o) => o.id === contact.organization_id) ?? null;
  const deals = store.deals.filter((d) => d.contact_id === contactId);
  const dealIds = new Set(deals.map((d) => d.id));
  const timeline = store.activities.filter(
    (a) =>
      a.contact_id === contactId ||
      (a.deal_id !== null && dealIds.has(a.deal_id)),
  );
  return {
    ...contact,
    organization_name: org?.name ?? null,
    deal_count: deals.length,
    organization: org
      ? { id: org.id, name: org.name, industry: org.industry }
      : null,
    deals,
    timeline,
  };
}

function buildDealDetail(store: CrmStore, dealId: number): DealDetail | null {
  const deal = store.deals.find((d) => d.id === dealId);
  if (!deal) return null;
  const org = store.orgs.find((o) => o.id === deal.organization_id);
  if (!org) return null;
  const contact = store.contacts.find((c) => c.id === deal.contact_id) ?? null;
  const timeline = store.activities.filter((a) => a.deal_id === dealId);
  return {
    ...deal,
    organization_name: org.name,
    contact_name: contact?.name ?? null,
    organization: { id: org.id, name: org.name, industry: org.industry },
    contact: contact
      ? {
          id: contact.id,
          name: contact.name,
          email: contact.email,
          job_title: contact.job_title,
          status: contact.status,
        }
      : null,
    timeline,
  };
}

function buildBoardSummary(store: CrmStore): BoardSummary {
  const columns = DEAL_STAGES.map((stage) => {
    const items = store.deals.filter((d) => d.stage === stage);
    return {
      stage,
      deal_count: items.length,
      total_value: items.reduce((s, d) => s + d.value, 0),
      expected_revenue: items.reduce((s, d) => s + d.expected_revenue, 0),
    };
  });
  const open = store.deals.filter((d) => OPEN_STAGES.includes(d.stage));
  return {
    open_pipeline_value: open.reduce((s, d) => s + d.value, 0),
    open_expected_revenue: open.reduce((s, d) => s + d.expected_revenue, 0),
    open_deal_count: open.length,
    columns,
  };
}

function moveDealInStore(
  store: CrmStore,
  dealId: number,
  targetStage: DealStage,
  targetPosition: number,
): Deal | null {
  const deal = store.deals.find((d) => d.id === dealId);
  if (!deal) return null;
  const prevStage = deal.stage;
  deal.stage = targetStage;
  if (prevStage !== targetStage) {
    deal.probability = STAGE_DEFAULT_PROBABILITY[targetStage];
    deal.expected_revenue = calcExpectedRevenue(deal.value, deal.probability);
  }
  deal.updated_at = nextTimestamp(store);

  const stageDeals = store.deals
    .filter((d) => d.stage === targetStage && d.id !== dealId)
    .sort((a, b) => a.position - b.position);
  const clamped = Math.max(0, Math.min(targetPosition, stageDeals.length));
  stageDeals.splice(clamped, 0, deal);
  stageDeals.forEach((d, idx) => {
    d.position = idx;
  });
  return deal;
}

function handleOrganizationRoute(
  store: CrmStore,
  method: string,
  path: string,
  body: Record<string, unknown>,
): Response | null {
  if (method === "GET" && path === "/organizations") {
    return jsonResponse(store.orgs);
  }
  const impactMatch = /^\/organizations\/(\d+)\/delete-impact$/.exec(path);
  if (method === "GET" && impactMatch) {
    const detail = buildOrgDetail(store, Number(impactMatch[1]));
    if (!detail) return jsonResponse({ detail: "Organization not found" }, 404);
    return jsonResponse({
      contacts_to_delete: detail.contacts.length,
      deals_to_delete: detail.deals.length,
      activities_to_delete: detail.timeline.length,
    });
  }
  const idMatch = /^\/organizations\/(\d+)$/.exec(path);
  if (!idMatch) return null;
  const id = Number(idMatch[1]);
  if (method === "GET") {
    const detail = buildOrgDetail(store, id);
    return detail
      ? jsonResponse(detail)
      : jsonResponse({ detail: "Organization not found" }, 404);
  }
  if (method === "PATCH") {
    const org = store.orgs.find((o) => o.id === id);
    if (!org) return jsonResponse({ detail: "Organization not found" }, 404);
    Object.assign(org, body, { updated_at: nextTimestamp(store) });
    return jsonResponse(org);
  }
  if (method === "DELETE") {
    store.orgs = store.orgs.filter((o) => o.id !== id);
    store.contacts = store.contacts.filter((c) => c.organization_id !== id);
    store.deals = store.deals.filter((d) => d.organization_id !== id);
    return new Response(null, { status: 204 });
  }
  return null;
}

function createContactInStore(
  store: CrmStore,
  body: Record<string, unknown>,
): Contact {
  const orgId = (body.organization_id as number | null) ?? null;
  const org = store.orgs.find((o) => o.id === orgId) ?? null;
  const now = nextTimestamp(store);
  const created: Contact = {
    id: ++store.nextId,
    name: String(body.name),
    email: (body.email as string | null) ?? null,
    phone: (body.phone as string | null) ?? null,
    job_title: (body.job_title as string | null) ?? null,
    organization_id: orgId,
    organization_name: org?.name ?? null,
    status: (body.status as ContactStatus) ?? "lead",
    deal_count: 0,
    created_at: now,
    updated_at: now,
  };
  store.contacts.push(created);
  return created;
}

function handleContactRoute(
  store: CrmStore,
  method: string,
  path: string,
  body: Record<string, unknown>,
): Response | null {
  if (method === "GET" && path === "/contacts") {
    return jsonResponse(store.contacts);
  }
  if (method === "POST" && path === "/contacts") {
    return jsonResponse(createContactInStore(store, body), 201);
  }
  const impactMatch = /^\/contacts\/(\d+)\/delete-impact$/.exec(path);
  if (method === "GET" && impactMatch) {
    const detail = buildContactDetail(store, Number(impactMatch[1]));
    if (!detail) return jsonResponse({ detail: "Contact not found" }, 404);
    const contactOnly = detail.timeline.filter((a) => a.deal_id === null);
    const shared = detail.timeline.filter(
      (a) => a.contact_id === detail.id && a.deal_id !== null,
    );
    return jsonResponse({
      deals_to_unlink: detail.deals.length,
      activities_to_delete: contactOnly.length,
      activities_to_unlink: shared.length,
    });
  }
  const idMatch = /^\/contacts\/(\d+)$/.exec(path);
  if (!idMatch) return null;
  const id = Number(idMatch[1]);
  if (method === "GET") {
    const detail = buildContactDetail(store, id);
    return detail
      ? jsonResponse(detail)
      : jsonResponse({ detail: "Contact not found" }, 404);
  }
  if (method === "PATCH") {
    const contact = store.contacts.find((c) => c.id === id);
    if (!contact) return jsonResponse({ detail: "Contact not found" }, 404);
    Object.assign(contact, body, { updated_at: nextTimestamp(store) });
    return jsonResponse(contact);
  }
  if (method === "DELETE") {
    store.contacts = store.contacts.filter((c) => c.id !== id);
    return new Response(null, { status: 204 });
  }
  return null;
}

function createDealInStore(
  store: CrmStore,
  body: Record<string, unknown>,
): Deal {
  const orgId = Number(body.organization_id);
  const contactId = (body.contact_id as number | null) ?? null;
  const stage = (body.stage as DealStage) ?? "New";
  const value = Number(body.value);
  const probability =
    body.probability !== undefined
      ? Number(body.probability)
      : STAGE_DEFAULT_PROBABILITY[stage];
  const org = store.orgs.find((o) => o.id === orgId);
  const contact = store.contacts.find((c) => c.id === contactId) ?? null;
  const now = nextTimestamp(store);
  const stageCount = store.deals.filter((d) => d.stage === stage).length;
  const created: Deal = {
    id: ++store.nextId,
    name: String(body.name),
    organization_id: orgId,
    organization_name: org?.name ?? "Unknown",
    contact_id: contactId,
    contact_name: contact?.name ?? null,
    stage,
    value,
    probability,
    expected_revenue: calcExpectedRevenue(value, probability),
    close_date: (body.close_date as string | null) ?? null,
    position: stageCount,
    is_overdue: false,
    created_at: now,
    updated_at: now,
  };
  store.deals.push(created);
  return created;
}

function updateDealInStore(
  store: CrmStore,
  dealId: number,
  body: Record<string, unknown>,
): Deal | null {
  const deal = store.deals.find((d) => d.id === dealId);
  if (!deal) return null;
  Object.assign(deal, body, { updated_at: nextTimestamp(store) });
  deal.expected_revenue = calcExpectedRevenue(deal.value, deal.probability);
  const org = store.orgs.find((o) => o.id === deal.organization_id);
  if (org) deal.organization_name = org.name;
  const contact = store.contacts.find((c) => c.id === deal.contact_id) ?? null;
  deal.contact_name = contact?.name ?? null;
  return deal;
}

function handleDealActionRoute(
  store: CrmStore,
  method: string,
  path: string,
  body: Record<string, unknown>,
): Response | null {
  const moveMatch = /^\/deals\/(\d+)\/move$/.exec(path);
  if (method === "POST" && moveMatch) {
    const moved = moveDealInStore(
      store,
      Number(moveMatch[1]),
      body.stage as DealStage,
      Number(body.position),
    );
    if (!moved) return jsonResponse({ detail: "Deal not found" }, 404);
    return jsonResponse({
      deal: moved,
      board_summary: buildBoardSummary(store),
    });
  }
  const impactMatch = /^\/deals\/(\d+)\/delete-impact$/.exec(path);
  if (method === "GET" && impactMatch) {
    const detail = buildDealDetail(store, Number(impactMatch[1]));
    if (!detail) return jsonResponse({ detail: "Deal not found" }, 404);
    return jsonResponse({
      activities_to_delete: detail.timeline.filter((a) => a.contact_id === null)
        .length,
      activities_to_unlink: detail.timeline.filter((a) => a.contact_id !== null)
        .length,
    });
  }
  return null;
}

function handleDealRoute(
  store: CrmStore,
  method: string,
  path: string,
  body: Record<string, unknown>,
): Response | null {
  if (method === "GET" && path === "/deals") {
    return jsonResponse(store.deals);
  }
  if (method === "POST" && path === "/deals") {
    return jsonResponse(createDealInStore(store, body), 201);
  }
  const actionResponse = handleDealActionRoute(store, method, path, body);
  if (actionResponse) return actionResponse;

  const idMatch = /^\/deals\/(\d+)$/.exec(path);
  if (!idMatch) return null;
  const id = Number(idMatch[1]);
  if (method === "GET") {
    const detail = buildDealDetail(store, id);
    return detail
      ? jsonResponse(detail)
      : jsonResponse({ detail: "Deal not found" }, 404);
  }
  if (method === "PATCH") {
    const updated = updateDealInStore(store, id, body);
    return updated
      ? jsonResponse(updated)
      : jsonResponse({ detail: "Deal not found" }, 404);
  }
  if (method === "DELETE") {
    store.deals = store.deals.filter((d) => d.id !== id);
    return new Response(null, { status: 204 });
  }
  return null;
}

function createActivityInStore(
  store: CrmStore,
  body: Record<string, unknown>,
): Activity {
  const contactId = (body.contact_id as number | null) ?? null;
  const dealId = (body.deal_id as number | null) ?? null;
  const contact = store.contacts.find((c) => c.id === contactId) ?? null;
  const deal = store.deals.find((d) => d.id === dealId) ?? null;
  const now = nextTimestamp(store);
  const created: Activity = {
    id: ++store.nextId,
    type: (body.type as UserActivityType) ?? "note",
    is_system: false,
    contact_id: contactId,
    contact_name: contact?.name ?? null,
    deal_id: dealId,
    deal_name: deal?.name ?? null,
    description: String(body.description),
    occurred_at: (body.occurred_at as string | undefined) ?? now,
    follow_up_date: (body.follow_up_date as string | null) ?? null,
    is_done: Boolean(body.is_done),
    is_overdue: false,
    is_due_today: false,
    created_at: now,
    updated_at: now,
  };
  store.activities.unshift(created);
  return created;
}

function handleActivityRoute(
  store: CrmStore,
  method: string,
  path: string,
  body: Record<string, unknown>,
): Response | null {
  if (method === "POST" && path === "/activities") {
    return jsonResponse(createActivityInStore(store, body), 201);
  }
  const idMatch = /^\/activities\/(\d+)$/.exec(path);
  if (!idMatch) return null;
  const id = Number(idMatch[1]);
  if (method === "PATCH") {
    const act = store.activities.find((a) => a.id === id);
    if (!act) return jsonResponse({ detail: "Activity not found" }, 404);
    Object.assign(act, body, { updated_at: nextTimestamp(store) });
    return jsonResponse(act);
  }
  if (method === "DELETE") {
    store.activities = store.activities.filter((a) => a.id !== id);
    return new Response(null, { status: 204 });
  }
  return null;
}

function parseJsonBody(init?: RequestInit): Record<string, unknown> {
  if (typeof init?.body !== "string" || !init.body) return {};
  return JSON.parse(init.body) as Record<string, unknown>;
}

function installFakeFetch(store: CrmStore): void {
  const handlers = [
    handleOrganizationRoute,
    handleContactRoute,
    handleDealRoute,
    handleActivityRoute,
  ];

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const rawUrl = typeof input === "string" ? input : input.toString();
      const method = (init?.method ?? "GET").toUpperCase();
      const path = rawUrl.replace(/^\/api/, "").split("?")[0];
      const body = parseJsonBody(init);
      store.requests.push({
        method,
        path,
        body: init?.body ? body : undefined,
      });

      const failure = store.failures.get(`${method} ${path}`);
      if (failure) {
        return jsonResponse({ detail: failure.detail }, failure.status);
      }

      for (const handle of handlers) {
        const response = handle(store, method, path, body);
        if (response) return response;
      }
      return jsonResponse({ detail: `Unhandled route ${method} ${path}` }, 404);
    }),
  );
}

function renderAppAt(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/organizations" element={<div>Organizations list</div>} />
        <Route path="/organizations/:id" element={<OrganizationDetailPage />} />
        <Route path="/contacts" element={<div>Contacts list</div>} />
        <Route path="/contacts/:id" element={<ContactDetailPage />} />
        <Route path="/deals" element={<div>Deals list</div>} />
        <Route path="/deals/:id" element={<DealDetailPage />} />
        <Route path="/pipeline" element={<PipelinePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function stubKanbanBoundingRects(): () => void {
  const stageLeft: Record<string, number> = {
    New: 0,
    Qualified: 240,
    Proposal: 480,
    Negotiation: 720,
    Won: 960,
    Lost: 1200,
  };
  const spy = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      const testId = this.getAttribute("data-testid") ?? "";
      if (testId.startsWith("pipeline-col-")) {
        const left = stageLeft[testId.slice("pipeline-col-".length)] ?? 0;
        return new DOMRect(left, 0, 200, 600);
      }
      if (testId.startsWith("deal-card-")) {
        const col = this.closest<HTMLElement>('[data-testid^="pipeline-col-"]');
        const stage = col?.getAttribute("data-testid")?.slice(13) ?? "New";
        const cards = col
          ? Array.from(col.querySelectorAll('[data-testid^="deal-card-"]'))
          : [];
        const index = Math.max(0, cards.indexOf(this));
        return new DOMRect(
          (stageLeft[stage] ?? 0) + 10,
          60 + index * 110,
          180,
          90,
        );
      }
      return new DOMRect(0, 0, 0, 0);
    });
  return () => spy.mockRestore();
}

async function exerciseActivityLifecycle(
  user: ReturnType<typeof userEvent.setup>,
  options: {
    description: string;
    updatedDescription: string;
    followUpDate: string;
    selectContactId?: string;
    selectDealId?: string;
  },
) {
  await user.click(screen.getByRole("button", { name: "Log activity" }));
  const logDialog = screen.getByRole("dialog", { name: "Log activity" });
  await user.selectOptions(within(logDialog).getByLabelText("Type"), "email");
  await user.type(
    within(logDialog).getByLabelText("Description"),
    options.description,
  );
  if (options.selectContactId) {
    await user.selectOptions(
      within(logDialog).getByLabelText("Contact"),
      options.selectContactId,
    );
  }
  if (options.selectDealId) {
    await user.selectOptions(
      within(logDialog).getByLabelText("Deal"),
      options.selectDealId,
    );
  }
  await user.type(
    within(logDialog).getByLabelText("Follow-up date"),
    options.followUpDate,
  );
  await user.click(
    within(logDialog).getByRole("button", { name: "Log activity" }),
  );

  expect(await screen.findByText(options.description)).toBeInTheDocument();

  const createdRow = screen
    .getByText(options.description)
    .closest<HTMLElement>(".tl-row")!;
  await user.click(
    within(createdRow).getByRole("button", { name: "Edit activity" }),
  );
  const editDialog = screen.getByRole("dialog", { name: "Edit activity" });
  const descInput = within(editDialog).getByLabelText("Description");
  await user.clear(descInput);
  await user.type(descInput, options.updatedDescription);
  await user.click(
    within(editDialog).getByRole("button", { name: "Save changes" }),
  );

  expect(
    await screen.findByText(options.updatedDescription),
  ).toBeInTheDocument();

  const updatedRow = screen
    .getByText(options.updatedDescription)
    .closest<HTMLElement>(".tl-row")!;
  await user.click(
    within(updatedRow).getByRole("button", { name: "Mark follow-up done" }),
  );

  await waitFor(() => {
    const refreshedRow = screen
      .getByText(options.updatedDescription)
      .closest<HTMLElement>(".tl-row")!;
    expect(within(refreshedRow).getByText("Done")).toBeInTheDocument();
  });

  const doneRow = screen
    .getByText(options.updatedDescription)
    .closest<HTMLElement>(".tl-row")!;
  await user.click(
    within(doneRow).getByRole("button", { name: "Delete activity" }),
  );

  await waitFor(() => {
    expect(
      screen.queryByText(options.updatedDescription),
    ).not.toBeInTheDocument();
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("OrganizationDetailPage", () => {
  it("loads organization overview, safe website link, linked records, and rolled-up timeline", async () => {
    const store = createSeedStore();
    installFakeFetch(store);

    renderAppAt("/organizations/1");

    expect(
      await screen.findByRole("heading", { name: "Acme Manufacturing" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Open pipeline $120,000")).toBeInTheDocument();
    expect(screen.getByText("1 contacts / 4 deals")).toBeInTheDocument();
    expect(screen.getByText("Primary enterprise account.")).toBeInTheDocument();

    const websiteLink = screen.getByRole("link", {
      name: "https://acme.example.com",
    });
    expect(websiteLink).toHaveAttribute("href", "https://acme.example.com/");
    expect(websiteLink).toHaveAttribute("rel", "noopener noreferrer");

    expect(
      screen.getByRole("heading", { name: "Contacts (1)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Deals (4)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Across 1 contact and 4 deals"),
    ).toBeInTheDocument();
    expect(screen.getByText("Kickoff discovery call")).toBeInTheDocument();
    expect(screen.getByText("Deal created in New")).toBeInTheDocument();
  });

  it("renders unsafe website URLs as plain text rather than clickable links", async () => {
    const store = createSeedStore();
    installFakeFetch(store);

    renderAppAt("/organizations/2");

    expect(
      await screen.findByRole("heading", { name: "Beacon Labs" }),
    ).toBeInTheDocument();
    expect(screen.getByText("javascript:alert(1)")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "javascript:alert(1)" }),
    ).not.toBeInTheDocument();
  });

  it("edits organization, adds a contact and deal, manages timeline activities, and deletes organization", async () => {
    const store = createSeedStore();
    installFakeFetch(store);
    const user = userEvent.setup();

    renderAppAt("/organizations/1");
    await screen.findByRole("heading", { name: "Acme Manufacturing" });

    // Edit organization
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const editOrgDialog = screen.getByRole("dialog", {
      name: "Edit organization",
    });
    const orgNameInput = within(editOrgDialog).getByLabelText("Name");
    await user.clear(orgNameInput);
    await user.type(orgNameInput, "Acme Industrial");
    await user.click(
      within(editOrgDialog).getByRole("button", { name: "Save changes" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Acme Industrial" }),
    ).toBeInTheDocument();

    // Add contact
    await user.click(screen.getByRole("button", { name: "Add contact" }));
    const contactDialog = screen.getByRole("dialog", { name: "Add contact" });
    await user.type(within(contactDialog).getByLabelText("Name"), "Nora Lin");
    await user.type(
      within(contactDialog).getByLabelText("Job title"),
      "Plant Director",
    );
    await user.click(
      within(contactDialog).getByRole("button", { name: "Add contact" }),
    );
    expect(await screen.findByText("Nora Lin")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Contacts (2)" }),
    ).toBeInTheDocument();

    // Add deal
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    const dealDialog = screen.getByRole("dialog", { name: "Add deal" });
    await user.type(
      within(dealDialog).getByLabelText("Name"),
      "Safety Retrofit",
    );
    await user.type(within(dealDialog).getByLabelText("Value (USD)"), "28000");
    await user.click(
      within(dealDialog).getByRole("button", { name: "Add deal" }),
    );
    expect(await screen.findByText("Safety Retrofit")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Deals (5)" }),
    ).toBeInTheDocument();

    // Log, edit, toggle follow-up done, and delete an activity
    await exerciseActivityLifecycle(user, {
      description: "Share plant compliance specs",
      updatedDescription: "Shared updated plant compliance specs",
      followUpDate: "2027-02-01",
      selectContactId: "10",
      selectDealId: "20",
    });

    // Delete organization -> navigates back to /organizations
    await user.click(screen.getByRole("button", { name: "Delete" }));
    const deleteDialog = screen.getByRole("dialog", {
      name: "Delete organization",
    });
    expect(
      await within(deleteDialog).findByText(
        /Deleting Acme Industrial will also delete 2 contacts, 5 deals/,
      ),
    ).toBeInTheDocument();
    await user.click(
      within(deleteDialog).getByRole("button", { name: "Delete" }),
    );
    expect(await screen.findByText("Organizations list")).toBeInTheDocument();
  });

  it("handles API not-found error and supports retry recovery", async () => {
    const store = createSeedStore();
    store.failures.set("GET /organizations/999", {
      status: 404,
      detail: "Organization not found",
    });
    installFakeFetch(store);
    const user = userEvent.setup();

    renderAppAt("/organizations/999");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Organization not found");
    expect(
      screen.queryByRole("button", { name: "Edit" }),
    ).not.toBeInTheDocument();

    await user.click(within(alert).getByRole("button", { name: "Retry" }));
    await waitFor(() => {
      const orgGets = store.requests.filter(
        (r) => r.method === "GET" && r.path === "/organizations/999",
      );
      expect(orgGets.length).toBeGreaterThanOrEqual(2);
    });
  });
});

describe("ContactDetailPage", () => {
  it("loads contact profile, linked org, linked deals, and timeline", async () => {
    const store = createSeedStore();
    installFakeFetch(store);

    renderAppAt("/contacts/10");

    expect(
      await screen.findByRole("heading", { name: "Grace Alcott" }),
    ).toBeInTheDocument();
    expect(screen.getByText("VP Operations")).toBeInTheDocument();
    expect(screen.getByText("grace@acme.example.com")).toBeInTheDocument();
    expect(screen.getByText("555-0101")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Acme Manufacturing" }),
    ).toHaveAttribute("href", "/organizations/1");
    expect(
      screen.getByRole("heading", { name: "Linked deals (4)" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Kickoff discovery call")).toBeInTheDocument();
  });

  it("edits contact, logs activity scoped to contact deals, manages activities, and deletes contact", async () => {
    const store = createSeedStore();
    installFakeFetch(store);
    const user = userEvent.setup();

    renderAppAt("/contacts/10");
    await screen.findByRole("heading", { name: "Grace Alcott" });

    // Edit contact
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const editDialog = screen.getByRole("dialog", { name: "Edit contact" });
    const titleInput = within(editDialog).getByLabelText("Job title");
    await user.clear(titleInput);
    await user.type(titleInput, "SVP Operations");
    await user.click(
      within(editDialog).getByRole("button", { name: "Save changes" }),
    );
    expect(await screen.findByText("SVP Operations")).toBeInTheDocument();

    // Verify activity modal scopes deals strictly to this contact's deals
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    const checkDialog = screen.getByRole("dialog", { name: "Log activity" });
    const dealSelect = within(checkDialog).getByLabelText("Deal");
    expect(
      within(dealSelect).getByRole("option", { name: "Plant Sensor Rollout" }),
    ).toBeInTheDocument();
    expect(
      within(dealSelect).queryByRole("option", { name: "Lab Analytics Suite" }),
    ).not.toBeInTheDocument();
    await user.click(
      within(checkDialog).getByRole("button", { name: "Cancel" }),
    );

    // Log, edit, toggle done, delete activity
    await exerciseActivityLifecycle(user, {
      description: "Confirm Q1 rollout schedule",
      updatedDescription: "Confirmed Q1 rollout schedule with ops team",
      followUpDate: "2027-02-10",
      selectDealId: "20",
    });

    // Delete contact -> navigates back to /contacts
    await user.click(screen.getByRole("button", { name: "Delete" }));
    const deleteDialog = screen.getByRole("dialog", { name: "Delete contact" });
    expect(
      await within(deleteDialog).findByText(
        /Deleting Grace Alcott will unlink 4 deals/,
      ),
    ).toBeInTheDocument();
    await user.click(
      within(deleteDialog).getByRole("button", { name: "Delete" }),
    );
    expect(await screen.findByText("Contacts list")).toBeInTheDocument();
  });

  it("handles API not-found error cleanly", async () => {
    const store = createSeedStore();
    installFakeFetch(store);

    renderAppAt("/contacts/999");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Contact not found");
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeVisible();
  });
});

describe("DealDetailPage", () => {
  it("loads deal metrics, linked org/contact, and separates read-only stage_change from user activities", async () => {
    const store = createSeedStore();
    installFakeFetch(store);

    renderAppAt("/deals/20");

    expect(
      await screen.findByRole("heading", { name: "Plant Sensor Rollout" }),
    ).toBeInTheDocument();
    expect(screen.getByText("$20,000")).toBeInTheDocument();
    expect(screen.getByText("10%")).toBeInTheDocument();
    expect(screen.getByText("$2,000")).toBeInTheDocument();
    expect(screen.getByText("2027-02-15")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Acme Manufacturing" }),
    ).toHaveAttribute("href", "/organizations/1");
    expect(
      screen.getAllByRole("link", { name: "Grace Alcott" })[0],
    ).toHaveAttribute("href", "/contacts/10");

    // System stage_change entry is read-only (no edit/delete/toggle buttons)
    const systemRow = screen
      .getByText("Deal created in New")
      .closest<HTMLElement>(".tl-row")!;
    expect(within(systemRow).getByText("Stage")).toBeInTheDocument();
    expect(within(systemRow).queryAllByRole("button")).toHaveLength(0);

    // User activity entry exposes edit/delete/toggle buttons
    const userRow = screen
      .getByText("Kickoff discovery call")
      .closest<HTMLElement>(".tl-row")!;
    expect(
      within(userRow).getByRole("button", { name: "Edit activity" }),
    ).toBeInTheDocument();
    expect(
      within(userRow).getByRole("button", { name: "Delete activity" }),
    ).toBeInTheDocument();
    expect(
      within(userRow).getByRole("button", { name: "Mark follow-up done" }),
    ).toBeInTheDocument();
  });

  it("edits deal, manages timeline activities, and deletes deal", async () => {
    const store = createSeedStore();
    installFakeFetch(store);
    const user = userEvent.setup();

    renderAppAt("/deals/20");
    await screen.findByRole("heading", { name: "Plant Sensor Rollout" });

    // Edit deal (changing stage updates default probability & recalculates expected revenue)
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const editDialog = screen.getByRole("dialog", { name: "Edit deal" });
    const nameInput = within(editDialog).getByLabelText("Name");
    await user.clear(nameInput);
    await user.type(nameInput, "Plant Sensor Phase 2");
    await user.selectOptions(
      within(editDialog).getByLabelText("Stage"),
      "Proposal",
    );
    const valueInput = within(editDialog).getByLabelText("Value (USD)");
    await user.clear(valueInput);
    await user.type(valueInput, "36000");
    await user.click(
      within(editDialog).getByRole("button", { name: "Save changes" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Plant Sensor Phase 2" }),
    ).toBeInTheDocument();
    expect(screen.getByText("$36,000")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("$18,000")).toBeInTheDocument();

    // Log, edit, toggle done, delete activity
    await exerciseActivityLifecycle(user, {
      description: "Review SOW terms with legal",
      updatedDescription: "Legal approved SOW terms",
      followUpDate: "2027-02-20",
    });

    // Delete deal -> navigates back to /deals
    await user.click(screen.getByRole("button", { name: "Delete" }));
    const deleteDialog = screen.getByRole("dialog", { name: "Delete deal" });
    expect(
      await within(deleteDialog).findByText(
        /Deleting Plant Sensor Phase 2 will delete 1 deal-only activity and keep 1 shared activity/,
      ),
    ).toBeInTheDocument();
    await user.click(
      within(deleteDialog).getByRole("button", { name: "Delete" }),
    );
    expect(await screen.findByText("Deals list")).toBeInTheDocument();
  });

  it("handles API not-found error cleanly", async () => {
    const store = createSeedStore();
    installFakeFetch(store);

    renderAppAt("/deals/999");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Deal not found");
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeVisible();
  });
});

describe("PipelinePage", () => {
  it("loads deals across all 6 stages and renders meter bar, column counts, totals, and expected revenue", async () => {
    const store = createSeedStore();
    installFakeFetch(store);

    renderAppAt("/pipeline");

    expect(await screen.findByTestId("pipeline-open-total")).toHaveTextContent(
      "$150,000",
    );
    expect(screen.getByTestId("pipeline-open-expected")).toHaveTextContent(
      "$72,000",
    );
    expect(screen.getByTestId("pipeline-open-count")).toHaveTextContent("4");

    const expectedColumns: Array<[DealStage, string, string, string]> = [
      ["New", "1", "$20,000", "Exp $2,000"],
      ["Qualified", "1", "$40,000", "Exp $10,000"],
      ["Proposal", "1", "$30,000", "Exp $15,000"],
      ["Negotiation", "1", "$60,000", "Exp $45,000"],
      ["Won", "1", "$50,000", "Exp $50,000"],
      ["Lost", "1", "$15,000", "Exp $0"],
    ];

    for (const [stage, count, total, expected] of expectedColumns) {
      expect(screen.getByTestId(`col-count-${stage}`)).toHaveTextContent(count);
      expect(screen.getByTestId(`col-total-${stage}`)).toHaveTextContent(total);
      expect(screen.getByTestId(`col-expected-${stage}`)).toHaveTextContent(
        expected,
      );
    }

    expect(screen.getByText("Initial Pilot")).toBeInTheDocument();
    expect(screen.getByText("Overdue")).toBeInTheDocument();
  });

  it("creates a deal from Add Deal modal, edits a deal via its card link, and deletes a deal", async () => {
    const store = createSeedStore();
    installFakeFetch(store);
    const user = userEvent.setup();

    renderAppAt("/pipeline");
    await screen.findByText("Plant Sensor Rollout");

    // Add deal in Proposal column using column "+" button
    await user.click(
      screen.getByRole("button", { name: "Add deal in Proposal" }),
    );
    const addDialog = screen.getByRole("dialog", { name: "Add deal" });
    expect(within(addDialog).getByLabelText("Stage")).toHaveValue("Proposal");
    await user.type(
      within(addDialog).getByLabelText("Name"),
      "Telemetry Upgrade",
    );
    await user.selectOptions(
      within(addDialog).getByLabelText("Organization"),
      "1",
    );
    await user.type(within(addDialog).getByLabelText("Value (USD)"), "20000");
    await user.click(
      within(addDialog).getByRole("button", { name: "Add deal" }),
    );

    expect(await screen.findByText("Telemetry Upgrade")).toBeInTheDocument();
    expect(screen.getByTestId("col-count-Proposal")).toHaveTextContent("2");
    expect(screen.getByTestId("col-total-Proposal")).toHaveTextContent(
      "$50,000",
    );

    // Navigate from deal card to detail page, edit the deal, then return to pipeline
    await user.click(screen.getByRole("link", { name: "Telemetry Upgrade" }));
    await screen.findByRole("heading", { name: "Telemetry Upgrade" });

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const editDialog = screen.getByRole("dialog", { name: "Edit deal" });
    const nameInput = within(editDialog).getByLabelText("Name");
    await user.clear(nameInput);
    await user.type(nameInput, "Telemetry Upgrade Plus");
    await user.selectOptions(within(editDialog).getByLabelText("Stage"), "Won");
    await user.click(
      within(editDialog).getByRole("button", { name: "Save changes" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Telemetry Upgrade Plus" }),
    ).toBeInTheDocument();

    // Return to pipeline and verify card moved to Won column
    await user.click(screen.getByRole("link", { name: "Pipeline" }));
    expect(
      await screen.findByText("Telemetry Upgrade Plus"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("col-count-Won")).toHaveTextContent("2");
    expect(screen.getByTestId("col-total-Won")).toHaveTextContent("$70,000");

    // Open card and delete the deal
    await user.click(
      screen.getByRole("link", { name: "Telemetry Upgrade Plus" }),
    );
    await screen.findByRole("heading", { name: "Telemetry Upgrade Plus" });
    await user.click(screen.getByRole("button", { name: "Delete" }));
    const deleteDialog = screen.getByRole("dialog", { name: "Delete deal" });
    await within(deleteDialog).findByText(/Deleting Telemetry Upgrade Plus/);
    await user.click(
      within(deleteDialog).getByRole("button", { name: "Delete" }),
    );
    expect(await screen.findByText("Deals list")).toBeInTheDocument();
  });

  it("moves a deal across stages via keyboard drag-and-drop and updates stage totals", async () => {
    const store = createSeedStore();
    installFakeFetch(store);
    const restoreRects = stubKanbanBoundingRects();
    const user = userEvent.setup();

    try {
      renderAppAt("/pipeline");
      const sensorCard = await screen.findByTestId("deal-card-20");

      sensorCard.focus();
      await user.keyboard(" ");
      await user.keyboard("{ArrowRight}");
      await user.keyboard(" ");

      await waitFor(() => {
        const moveCall = store.requests.find(
          (r) => r.method === "POST" && r.path === "/deals/20/move",
        );
        expect(moveCall).toBeDefined();
        expect(moveCall?.body).toMatchObject({ stage: "Qualified" });
      });

      await waitFor(() => {
        expect(screen.getByTestId("col-count-New")).toHaveTextContent("0");
        expect(screen.getByTestId("col-total-New")).toHaveTextContent("$0");
        expect(screen.getByTestId("col-count-Qualified")).toHaveTextContent(
          "2",
        );
        expect(screen.getByTestId("col-total-Qualified")).toHaveTextContent(
          "$60,000",
        );
        expect(screen.getByTestId("col-expected-Qualified")).toHaveTextContent(
          "Exp $15,000",
        );
        expect(screen.getByTestId("pipeline-open-expected")).toHaveTextContent(
          "$75,000",
        );
      });
    } finally {
      restoreRects();
    }
  });

  it("reverts a failed stage move and displays the server error banner", async () => {
    const store = createSeedStore();
    store.failures.set("POST /deals/20/move", {
      status: 500,
      detail: "Stage move failed on server",
    });
    installFakeFetch(store);
    const restoreRects = stubKanbanBoundingRects();
    const user = userEvent.setup();

    try {
      renderAppAt("/pipeline");
      const sensorCard = await screen.findByTestId("deal-card-20");

      sensorCard.focus();
      await user.keyboard(" ");
      await user.keyboard("{ArrowRight}");
      await user.keyboard(" ");

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("Stage move failed on server");

      await waitFor(() => {
        expect(screen.getByTestId("col-count-New")).toHaveTextContent("1");
        expect(screen.getByTestId("col-count-Qualified")).toHaveTextContent(
          "1",
        );
        expect(screen.getByTestId("pipeline-open-expected")).toHaveTextContent(
          "$72,000",
        );
      });
    } finally {
      restoreRects();
    }
  });

  it("handles pipeline load error gracefully and retries when requested", async () => {
    const store = createSeedStore();
    store.failures.set("GET /deals", {
      status: 503,
      detail: "Pipeline database unavailable",
    });
    installFakeFetch(store);
    const user = userEvent.setup();

    renderAppAt("/pipeline");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Pipeline database unavailable");

    store.failures.delete("GET /deals");
    await user.click(within(alert).getByRole("button", { name: "Retry" }));

    expect(await screen.findByTestId("pipeline-open-total")).toHaveTextContent(
      "$150,000",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
