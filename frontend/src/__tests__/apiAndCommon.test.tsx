import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../App";
import { ApiError, apiRequest } from "../api/client";
import { crmApi } from "../api/crm";
import {
  ActivityTypeBadge,
  DueTodayBadge,
  OverdueBadge,
  StageBadge,
  StatusBadge,
} from "../components/common/Badges";
import { DataTable } from "../components/common/DataTable";
import { GlobalSearch } from "../components/layout/GlobalSearch";
import { PipelineMeterBar } from "../components/pipeline/PipelineMeterBar";
import type {
  Activity,
  BoardSummary,
  Contact,
  ContactDetail,
  DashboardData,
  Deal,
  DealDetail,
  DealMoveResponse,
  DealStage,
  GlobalSearchResult,
  Organization,
  OrganizationDetail,
} from "../types/crm";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeOrganization(overrides: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: "Northstar Logistics",
    website: "https://northstar.example.com",
    industry: "Logistics",
    notes: "Key enterprise account",
    created_at: "2026-11-01T09:00:00Z",
    updated_at: "2026-12-01T09:00:00Z",
    contact_count: 3,
    deal_count: 2,
    open_deal_count: 1,
    open_deal_value: 45000,
    ...overrides,
  };
}

function makeContact(overrides: Partial<Contact> = {}): Contact {
  return {
    id: 10,
    name: "Grace Alcott",
    email: "grace@northstar.example.com",
    phone: "555-0102",
    job_title: "VP Finance",
    organization_id: 1,
    organization_name: "Northstar Logistics",
    status: "qualified",
    deal_count: 1,
    created_at: "2026-11-02T10:00:00Z",
    updated_at: "2026-12-02T10:00:00Z",
    ...overrides,
  };
}

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 20,
    name: "Treasury Reporting Renewal",
    organization_id: 1,
    organization_name: "Northstar Logistics",
    contact_id: 10,
    contact_name: "Grace Alcott",
    stage: "Proposal",
    value: 50000,
    probability: 50,
    expected_revenue: 25000,
    close_date: "2026-12-30",
    position: 0,
    is_overdue: false,
    created_at: "2026-11-05T11:00:00Z",
    updated_at: "2026-12-05T11:00:00Z",
    ...overrides,
  };
}

function makeActivity(overrides: Partial<Activity> = {}): Activity {
  return {
    id: 30,
    type: "call",
    is_system: false,
    contact_id: 10,
    contact_name: "Grace Alcott",
    deal_id: 20,
    deal_name: "Treasury Reporting Renewal",
    organization_id: 1,
    organization_name: "Northstar Logistics",
    description: "Reviewed renewal redlines",
    occurred_at: "2026-12-10T15:00:00Z",
    follow_up_date: "2026-12-18",
    is_done: false,
    is_overdue: false,
    is_due_today: false,
    created_at: "2026-12-10T15:00:00Z",
    updated_at: "2026-12-10T15:00:00Z",
    ...overrides,
  };
}

function makeDashboardData(): DashboardData {
  return {
    kpis: {
      open_pipeline_value: 120000,
      open_expected_revenue: 60000,
      open_deal_count: 3,
      overdue_open_deals: 1,
      won_revenue_12m: 210000,
      won_deals_12m: 6,
      open_follow_ups: 2,
      overdue_follow_ups: 1,
      due_today_follow_ups: 0,
    },
    monthly_won: [
      { month: "2026-11", label: "Nov 2026", deals_won: 2, revenue_won: 80000 },
      {
        month: "2026-12",
        label: "Dec 2026",
        deals_won: 4,
        revenue_won: 130000,
      },
    ],
    sales_funnel: [
      {
        stage: "New",
        deal_count: 1,
        total_value: 20000,
        expected_revenue: 2000,
      },
      {
        stage: "Qualified",
        deal_count: 1,
        total_value: 40000,
        expected_revenue: 10000,
      },
      {
        stage: "Proposal",
        deal_count: 1,
        total_value: 60000,
        expected_revenue: 30000,
      },
      {
        stage: "Negotiation",
        deal_count: 0,
        total_value: 0,
        expected_revenue: 0,
      },
      {
        stage: "Won",
        deal_count: 6,
        total_value: 210000,
        expected_revenue: 210000,
      },
    ],
    recent_activities: [makeActivity()],
    open_follow_ups: [makeActivity()],
  };
}

function emptyDealsByStage(): Record<DealStage, Deal[]> {
  return {
    New: [],
    Qualified: [],
    Proposal: [],
    Negotiation: [],
    Won: [],
    Lost: [],
  };
}

function stubFetch(
  impl: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function stubRouteFetch(routes: Record<string, () => Response>) {
  return stubFetch(async (input, init) => {
    const key = `${init?.method ?? "GET"} ${String(input)}`;
    const handler = routes[key];
    return handler
      ? handler()
      : jsonResponse({ detail: `Unexpected route: ${key}` }, 500);
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.pushState({}, "", "/");
});

describe("apiRequest and crmApi HTTP client", () => {
  it("handles 204 No Content, empty 200 body, and preserves explicit Content-Type header", async () => {
    const fetchMock = stubFetch(async (input) => {
      const url = String(input);
      if (url === "/api/organizations/1") {
        return new Response(null, { status: 204 });
      }
      if (url === "/api/custom-empty") {
        return new Response("", { status: 200 });
      }
      return jsonResponse({ ok: true });
    });

    const deleteResult = await crmApi.deleteOrganization(1);
    expect(deleteResult).toBeUndefined();

    const emptyResult = await apiRequest<null>("/custom-empty");
    expect(emptyResult).toBeNull();

    await apiRequest<{ ok: boolean }>("/custom-header", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "raw-payload",
    });

    const thirdCallInit = fetchMock.mock.calls[2][1];
    const sentHeaders = thirdCallInit?.headers as Headers;
    expect(sentHeaders.get("Content-Type")).toBe("text/plain");
  });

  it("raises ApiError for string detail, Pydantic array detail, malformed detail, non-JSON body, and network errors", async () => {
    stubFetch(async () =>
      jsonResponse({ detail: "Organization not found" }, 404),
    );
    await expect(crmApi.getOrganization(999)).rejects.toMatchObject({
      name: "ApiError",
      status: 404,
      message: "Organization not found",
    });

    stubFetch(async () =>
      jsonResponse(
        { detail: [{ loc: ["body", "name"], msg: "Field required" }] },
        422,
      ),
    );
    await expect(crmApi.createOrganization({ name: "" })).rejects.toMatchObject(
      {
        name: "ApiError",
        status: 422,
        message: "Field required",
      },
    );

    stubFetch(async () => jsonResponse({ detail: [{ code: "invalid" }] }, 422));
    await expect(crmApi.createOrganization({ name: "" })).rejects.toMatchObject(
      {
        name: "ApiError",
        status: 422,
        message: "Request validation failed",
      },
    );

    stubFetch(
      async () => new Response("<html>Bad Gateway</html>", { status: 502 }),
    );
    await expect(crmApi.listOrganizations()).rejects.toMatchObject({
      name: "ApiError",
      status: 502,
      message: "Request failed with status 502",
    });

    stubFetch(async () => Promise.reject(new TypeError("Failed to fetch")));
    const caught = await crmApi.getDashboard().catch((err: unknown) => err);
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(0);
    expect((caught as ApiError).message).toContain(
      "Could not reach the Accountable backend",
    );
  });

  it("calls dashboard, search, and all organization CRUD and delete-impact endpoints", async () => {
    const org = makeOrganization();
    const orgDetail: OrganizationDetail = {
      ...org,
      contacts: [makeContact()],
      deals: [makeDeal()],
      timeline: [makeActivity()],
    };
    const dashboard = makeDashboardData();
    const searchResult: GlobalSearchResult = {
      organizations: [{ id: 1, name: org.name, industry: org.industry }],
      contacts: [],
      deals: [],
    };
    const impact = {
      contacts_to_delete: 3,
      deals_to_delete: 2,
      activities_to_delete: 5,
    };

    const fetchMock = stubRouteFetch({
      "GET /api/dashboard": () => jsonResponse(dashboard),
      "GET /api/search?q=North%20%26%20Co": () => jsonResponse(searchResult),
      "GET /api/organizations": () => jsonResponse([org]),
      "POST /api/organizations": () => jsonResponse(org, 201),
      "GET /api/organizations/1": () => jsonResponse(orgDetail),
      "PATCH /api/organizations/1": () =>
        jsonResponse({ ...org, industry: "Supply Chain" }),
      "GET /api/organizations/1/delete-impact": () => jsonResponse(impact),
      "DELETE /api/organizations/1": () => new Response(null, { status: 204 }),
    });

    expect((await crmApi.getDashboard()).kpis.open_deal_count).toBe(3);
    expect((await crmApi.search("North & Co")).organizations).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/search?q=North%20%26%20Co",
      expect.anything(),
    );

    expect(await crmApi.listOrganizations()).toHaveLength(1);
    expect((await crmApi.getOrganization(1)).contacts).toHaveLength(1);
    const created = await crmApi.createOrganization({
      name: "Northstar Logistics",
      industry: "Logistics",
    });
    expect(created.id).toBe(1);
    const updated = await crmApi.updateOrganization(1, {
      industry: "Supply Chain",
    });
    expect(updated.industry).toBe("Supply Chain");
    expect((await crmApi.getOrganizationDeleteImpact(1)).deals_to_delete).toBe(
      2,
    );
    await crmApi.deleteOrganization(1);

    const postCall = fetchMock.mock.calls.find(
      ([url, init]) => url === "/api/organizations" && init?.method === "POST",
    );
    expect((postCall?.[1]?.headers as Headers).get("Content-Type")).toBe(
      "application/json",
    );
  });

  it("builds contact filter query strings and covers all contact endpoints", async () => {
    const contact = makeContact();
    const contactDetail: ContactDetail = {
      ...contact,
      organization: {
        id: 1,
        name: "Northstar Logistics",
        industry: "Logistics",
      },
      deals: [makeDeal()],
      timeline: [makeActivity()],
    };
    const impact = {
      deals_to_unlink: 1,
      activities_to_delete: 2,
      activities_to_unlink: 1,
    };

    const fetchMock = stubFetch(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.startsWith("/api/contacts") && method === "GET") {
        if (url === "/api/contacts/10") return jsonResponse(contactDetail);
        if (url === "/api/contacts/10/delete-impact")
          return jsonResponse(impact);
        return jsonResponse([contact]);
      }
      if (url === "/api/contacts" && method === "POST") {
        return jsonResponse(contact, 201);
      }
      if (url === "/api/contacts/10" && method === "PATCH") {
        return jsonResponse({ ...contact, status: "customer" });
      }
      if (url === "/api/contacts/10" && method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return jsonResponse({ detail: "Unexpected route" }, 500);
    });

    await crmApi.listContacts();
    await crmApi.listContacts({ status: "qualified" });
    await crmApi.listContacts({ organization_id: 1 });
    await crmApi.listContacts({ status: "customer", organization_id: 1 });

    expect(fetchMock.mock.calls[0][0]).toBe("/api/contacts");
    expect(fetchMock.mock.calls[1][0]).toBe("/api/contacts?status=qualified");
    expect(fetchMock.mock.calls[2][0]).toBe("/api/contacts?organization_id=1");
    expect(fetchMock.mock.calls[3][0]).toBe(
      "/api/contacts?status=customer&organization_id=1",
    );

    expect((await crmApi.getContact(10)).organization?.name).toBe(
      "Northstar Logistics",
    );
    expect(
      (
        await crmApi.createContact({
          name: "Grace Alcott",
          email: "grace@northstar.example.com",
          status: "qualified",
        })
      ).id,
    ).toBe(10);
    expect(
      (await crmApi.updateContact(10, { status: "customer" })).status,
    ).toBe("customer");
    expect((await crmApi.getContactDeleteImpact(10)).deals_to_unlink).toBe(1);
    await crmApi.deleteContact(10);
  });

  it("covers all deal CRUD, move, and delete-impact endpoints", async () => {
    const deal = makeDeal();
    const dealDetail: DealDetail = {
      ...deal,
      organization: {
        id: 1,
        name: "Northstar Logistics",
        industry: "Logistics",
      },
      contact: {
        id: 10,
        name: "Grace Alcott",
        email: "grace@northstar.example.com",
        job_title: "VP Finance",
        status: "qualified",
      },
      timeline: [makeActivity()],
    };
    const boardSummary: BoardSummary = {
      open_pipeline_value: 50000,
      open_expected_revenue: 37500,
      open_deal_count: 1,
      columns: [
        {
          stage: "Negotiation",
          deal_count: 1,
          total_value: 50000,
          expected_revenue: 37500,
        },
      ],
    };
    const moveResponse: DealMoveResponse = {
      deal: { ...deal, stage: "Negotiation", position: 2 },
      board_summary: boardSummary,
    };

    const fetchMock = stubRouteFetch({
      "GET /api/deals": () => jsonResponse([deal]),
      "GET /api/deals/20": () => jsonResponse(dealDetail),
      "POST /api/deals": () => jsonResponse(deal, 201),
      "PATCH /api/deals/20": () => jsonResponse({ ...deal, value: 65000 }),
      "POST /api/deals/20/move": () => jsonResponse(moveResponse),
      "GET /api/deals/20/delete-impact": () =>
        jsonResponse({ activities_to_delete: 1, activities_to_unlink: 2 }),
      "DELETE /api/deals/20": () => new Response(null, { status: 204 }),
    });

    expect(await crmApi.listDeals()).toHaveLength(1);
    expect((await crmApi.getDeal(20)).contact?.name).toBe("Grace Alcott");
    expect(
      (
        await crmApi.createDeal({
          name: deal.name,
          organization_id: 1,
          stage: "Proposal",
          value: 50000,
        })
      ).id,
    ).toBe(20);
    expect((await crmApi.updateDeal(20, { value: 65000 })).value).toBe(65000);
    const moved = await crmApi.moveDeal(20, "Negotiation", 2);
    expect(moved.deal.stage).toBe("Negotiation");
    expect(moved.board_summary.open_expected_revenue).toBe(37500);
    expect((await crmApi.getDealDeleteImpact(20)).activities_to_unlink).toBe(2);
    await crmApi.deleteDeal(20);

    const moveCall = fetchMock.mock.calls.find(
      ([url]) => url === "/api/deals/20/move",
    );
    expect(moveCall?.[1]?.body).toBe(
      JSON.stringify({ stage: "Negotiation", position: 2 }),
    );
  });

  it("builds activity filter queries across all combinations and covers activity CRUD", async () => {
    const activity = makeActivity();
    const fetchMock = stubFetch(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.startsWith("/api/activities") && method === "GET") {
        return jsonResponse([activity]);
      }
      if (url === "/api/activities" && method === "POST") {
        return jsonResponse(activity, 201);
      }
      if (url === "/api/activities/30" && method === "PATCH") {
        return jsonResponse({ ...activity, is_done: true });
      }
      if (url === "/api/activities/30" && method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return jsonResponse({ detail: "Unexpected route" }, 500);
    });

    await crmApi.listActivities();
    await crmApi.listActivities({ follow_up: "all", q: "   " });
    await crmApi.listActivities({
      type: "call",
      organization_id: 1,
      contact_id: 10,
      deal_id: 20,
      follow_up: "overdue",
      q: "  redlines  ",
    });
    await crmApi.listActivities({ follow_up: "open" });
    await crmApi.listActivities({ follow_up: "done" });

    expect(fetchMock.mock.calls[0][0]).toBe("/api/activities");
    expect(fetchMock.mock.calls[1][0]).toBe("/api/activities");
    expect(fetchMock.mock.calls[2][0]).toBe(
      "/api/activities?type=call&organization_id=1&contact_id=10&deal_id=20&follow_up=overdue&q=redlines",
    );
    expect(fetchMock.mock.calls[3][0]).toBe("/api/activities?follow_up=open");
    expect(fetchMock.mock.calls[4][0]).toBe("/api/activities?follow_up=done");

    expect(
      (
        await crmApi.createActivity({
          type: "call",
          contact_id: 10,
          deal_id: 20,
          description: "Reviewed renewal redlines",
        })
      ).id,
    ).toBe(30);
    expect((await crmApi.updateActivity(30, { is_done: true })).is_done).toBe(
      true,
    );
    await crmApi.deleteActivity(30);
  });
});

interface SampleRow {
  id: number;
  name: string;
  value: number;
  note: string;
}

const sampleRows: SampleRow[] = [
  { id: 1, name: "Cobalt Freight", value: 30000, note: "Active" },
  { id: 2, name: "Apex Bio", value: 90000, note: "Priority" },
  { id: 3, name: "Meridian Rail", value: 15000, note: "Renewal" },
];

const sampleColumns: ColumnDef<SampleRow, unknown>[] = [
  {
    accessorKey: "name",
    header: "Account",
    cell: ({ row }) => <strong>{row.original.name}</strong>,
  },
  {
    accessorKey: "value",
    header: "Value",
    cell: ({ row }) => `$${row.original.value.toLocaleString("en-US")}`,
  },
  {
    accessorKey: "note",
    header: "Tag",
    enableSorting: false,
    cell: ({ row }) => <span>{row.original.note}</span>,
  },
];

describe("DataTable", () => {
  it("renders custom cells, toolbar slots, sorts ascending/descending, and filters rows", async () => {
    const user = userEvent.setup();
    render(
      <DataTable
        data={sampleRows}
        columns={sampleColumns}
        searchPlaceholder="Search accounts"
        emptyTitle="No accounts"
        emptyDescription="Add an account to get started."
        toolbarExtra={<span>Filter chips</span>}
        toolbarRight={<button type="button">Export</button>}
      />,
    );

    expect(screen.getByText("Filter chips")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export" })).toBeInTheDocument();
    expect(screen.getByText("$90,000")).toBeInTheDocument();

    const getRowOrder = () =>
      screen
        .getAllByRole("row")
        .slice(1)
        .map((tr) => tr.querySelector("strong")?.textContent);

    expect(getRowOrder()).toEqual([
      "Cobalt Freight",
      "Apex Bio",
      "Meridian Rail",
    ]);

    const accountHeader = screen.getByRole("columnheader", { name: "Account" });
    await user.click(accountHeader);
    expect(getRowOrder()).toEqual([
      "Apex Bio",
      "Cobalt Freight",
      "Meridian Rail",
    ]);

    await user.click(accountHeader);
    expect(getRowOrder()).toEqual([
      "Meridian Rail",
      "Cobalt Freight",
      "Apex Bio",
    ]);

    const tagHeader = screen.getByRole("columnheader", { name: "Tag" });
    expect(tagHeader).not.toHaveClass("sortable");
    await user.click(tagHeader);
    expect(getRowOrder()).toEqual([
      "Meridian Rail",
      "Cobalt Freight",
      "Apex Bio",
    ]);

    const searchInput = screen.getByLabelText("Search accounts");
    await user.type(searchInput, "apex");
    expect(getRowOrder()).toEqual(["Apex Bio"]);

    await user.clear(searchInput);
    await user.type(searchInput, "nonexistent-org");
    expect(screen.getByText("No matching records")).toBeInTheDocument();
    expect(
      screen.getByText("Try clearing or adjusting your search query."),
    ).toBeInTheDocument();
  });

  it("renders the empty state when data is empty and supports grouped placeholder headers", () => {
    const { rerender } = render(
      <DataTable
        data={[]}
        columns={sampleColumns}
        searchPlaceholder="Search accounts"
        emptyTitle="No accounts yet"
        emptyDescription="Create your first account."
      />,
    );

    expect(screen.getByText("No accounts yet")).toBeInTheDocument();
    expect(screen.getByText("Create your first account.")).toBeInTheDocument();

    const groupedColumns: ColumnDef<SampleRow, unknown>[] = [
      {
        id: "summary",
        header: "Summary",
        columns: [
          { accessorKey: "name", header: "Account" },
          { accessorKey: "value", header: "Value" },
        ],
      },
      { accessorKey: "note", header: "Tag" },
    ];

    rerender(
      <DataTable
        data={sampleRows}
        columns={groupedColumns}
        searchPlaceholder="Search accounts"
        emptyTitle="No accounts yet"
        emptyDescription="Create your first account."
        initialSorting={[{ id: "value", desc: true }]}
      />,
    );

    expect(screen.getByText("Summary")).toBeInTheDocument();
    expect(screen.getByText("Apex Bio")).toBeInTheDocument();
  });
});

describe("Badges", () => {
  it("renders all StageBadge, StatusBadge, ActivityTypeBadge, OverdueBadge, and DueTodayBadge variants", () => {
    const stages: DealStage[] = [
      "New",
      "Qualified",
      "Proposal",
      "Negotiation",
      "Won",
      "Lost",
    ];

    render(
      <div>
        {stages.map((stage) => (
          <StageBadge key={stage} stage={stage} />
        ))}
        <StatusBadge status="lead" />
        <StatusBadge status="qualified" />
        <StatusBadge status="customer" />
        <ActivityTypeBadge type="call" />
        <ActivityTypeBadge type="email" />
        <ActivityTypeBadge type="stage_change" />
        <ActivityTypeBadge type="note" />
        <OverdueBadge />
        <OverdueBadge label="3 overdue" />
        <DueTodayBadge />
      </div>,
    );

    expect(screen.getByText("New")).toBeInTheDocument();
    expect(screen.getAllByText("Qualified")).toHaveLength(2);
    expect(screen.getByText("Proposal")).toBeInTheDocument();
    expect(screen.getByText("Negotiation")).toBeInTheDocument();
    expect(screen.getByText("Won")).toBeInTheDocument();
    expect(screen.getByText("Lost")).toBeInTheDocument();

    expect(screen.getByText("Lead")).toHaveClass("pill-info");
    expect(screen.getByText("Customer")).toHaveClass("pill-primary");

    expect(screen.getByText("Call")).toHaveClass("pill-primary");
    expect(screen.getByText("Email")).toHaveClass("pill-info");
    expect(screen.getByText("Stage")).toHaveClass("pill-system");
    expect(screen.getByText("Note")).toHaveClass("pill-neutral");

    expect(screen.getByText("Overdue")).toHaveClass("pill-alert");
    expect(screen.getByText("3 overdue")).toHaveClass("pill-alert");
    expect(screen.getByText("Due today")).toHaveClass("pill-marigold");
  });
});

describe("PipelineMeterBar", () => {
  it("displays open stage totals, percentages, and segments while excluding closed deals", () => {
    const dealsByStage: Record<DealStage, Deal[]> = {
      ...emptyDealsByStage(),
      New: [
        makeDeal({
          id: 1,
          stage: "New",
          value: 25000,
          expected_revenue: 2500,
        }),
      ],
      Proposal: [
        makeDeal({
          id: 2,
          stage: "Proposal",
          value: 75000,
          expected_revenue: 37500,
        }),
      ],
      Won: [
        makeDeal({
          id: 3,
          stage: "Won",
          value: 200000,
          expected_revenue: 200000,
        }),
      ],
    };

    const { container } = render(
      <PipelineMeterBar dealsByStage={dealsByStage} />,
    );

    expect(screen.getByTestId("pipeline-open-total")).toHaveTextContent(
      "$100,000",
    );
    expect(screen.getByTestId("pipeline-open-expected")).toHaveTextContent(
      "$40,000",
    );
    expect(screen.getByTestId("pipeline-open-count")).toHaveTextContent("2");

    const segments = Array.from(
      container.querySelectorAll<HTMLElement>(".meter-seg"),
    );
    expect(segments).toHaveLength(2);
    expect(segments.map((seg) => seg.style.width)).toEqual(["25%", "75%"]);
  });

  it("renders zero totals and no segments when pipeline has no open deals", () => {
    const { container } = render(
      <PipelineMeterBar dealsByStage={emptyDealsByStage()} />,
    );

    expect(screen.getByTestId("pipeline-open-total")).toHaveTextContent("$0");
    expect(screen.getByTestId("pipeline-open-expected")).toHaveTextContent(
      "$0",
    );
    expect(screen.getByTestId("pipeline-open-count")).toHaveTextContent("0");
    expect(container.querySelectorAll(".meter-seg")).toHaveLength(0);
    expect(screen.getAllByText("0%")).toHaveLength(4);
  });
});

function renderGlobalSearch() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <GlobalSearch />
      <Routes>
        <Route path="/" element={<div data-testid="route-home">Home</div>} />
        <Route
          path="/organizations/:id"
          element={<div data-testid="route-org">Organization Detail</div>}
        />
        <Route
          path="/contacts/:id"
          element={<div data-testid="route-contact">Contact Detail</div>}
        />
        <Route
          path="/deals/:id"
          element={<div data-testid="route-deal">Deal Detail</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("GlobalSearch", () => {
  it("debounces search, navigates via ArrowDown/ArrowUp/Enter, and clears on selection", async () => {
    const searchPayload: GlobalSearchResult = {
      organizations: [{ id: 1, name: "Northstar Logistics", industry: null }],
      contacts: [
        {
          id: 10,
          name: "Grace Alcott",
          email: "grace@northstar.example.com",
          job_title: null,
          status: "qualified",
        },
        {
          id: 11,
          name: "Devon Pike",
          email: null,
          job_title: null,
          status: "lead",
        },
      ],
      deals: [
        { id: 20, name: "Treasury Renewal", stage: "Proposal", value: 50000 },
      ],
    };

    const fetchMock = stubFetch(async () => jsonResponse(searchPayload));
    const user = userEvent.setup();
    renderGlobalSearch();

    const input = screen.getByLabelText("Global search");
    await user.keyboard("/");
    expect(document.activeElement).toBe(input);
    await user.type(input, "north");

    await waitFor(() => {
      expect(
        screen.getByRole("listbox", { name: "Search results" }),
      ).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/search?q=north",
      expect.anything(),
    );
    expect(screen.getByText("Organization")).toBeInTheDocument();
    expect(screen.getByText("grace@northstar.example.com")).toBeInTheDocument();
    expect(screen.getByText("lead")).toBeInTheDocument();
    expect(screen.getByText("$50,000")).toBeInTheDocument();

    // Enter with no active selection should stay on home route
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("route-home")).toBeInTheDocument();

    // ArrowUp from initial state wraps to last item (Deal)
    await user.keyboard("{ArrowUp}");
    const dealOption = screen.getByRole("option", { name: /Treasury Renewal/ });
    expect(dealOption).toHaveAttribute("aria-selected", "true");

    // ArrowDown wraps back to first item (Organization), then down to Grace
    await user.keyboard("{ArrowDown}{ArrowDown}");
    const contactOption = screen.getByRole("option", { name: /Grace Alcott/ });
    expect(contactOption).toHaveAttribute("aria-selected", "true");

    // ArrowUp moves back to first item (Organization) and Enter navigates
    await user.keyboard("{ArrowUp}{Enter}");
    expect(screen.getByTestId("route-org")).toBeInTheDocument();
    expect(input).toHaveValue("");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("handles Escape, focus reopen, outside click, clearing input, click navigation, empty results, and API errors", async () => {
    stubFetch(async (input) => {
      const url = String(input);
      if (url.includes("q=empty")) {
        return jsonResponse({ organizations: [], contacts: [], deals: [] });
      }
      if (url.includes("q=boom")) {
        return jsonResponse({ detail: "Search index unavailable" }, 503);
      }
      return jsonResponse({
        organizations: [],
        contacts: [],
        deals: [
          { id: 20, name: "Annual Audit Deal", stage: "New", value: 18000 },
        ],
      });
    });

    const user = userEvent.setup();
    renderGlobalSearch();

    const input = screen.getByLabelText("Global search");
    await user.type(input, "audit");
    await waitFor(() => {
      expect(screen.getByText("Annual Audit Deal")).toBeInTheDocument();
    });

    // Escape closes and blurs
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    // Focusing input with existing query & results reopens dropdown
    await user.click(input);
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    // Clicking outside blurs input and closes dropdown
    await user.click(screen.getByTestId("route-home"));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    // Focusing input again reopens dropdown; clicking option navigates
    await user.click(input);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: /Annual Audit Deal/ }));
    expect(screen.getByTestId("route-deal")).toBeInTheDocument();

    // Empty result set shows "No matching records", then clearing closes dropdown
    await user.type(input, "empty");
    await waitFor(() => {
      expect(screen.getByText("No matching records")).toBeInTheDocument();
    });
    await user.clear(input);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    // Server error shows alert inside dropdown
    await user.type(input, "boom");
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Search index unavailable",
      );
    });
  });
});

describe("App routing", () => {
  it("renders the dashboard route, navigates to organizations, and redirects unknown paths to home", async () => {
    const dashboard = makeDashboardData();
    const org = makeOrganization();

    stubFetch(async (input) => {
      const url = String(input);
      if (url === "/api/dashboard") return jsonResponse(dashboard);
      if (url === "/api/organizations") return jsonResponse([org]);
      return jsonResponse([], 200);
    });

    window.history.pushState({}, "", "/");
    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(screen.getByText("$120,000")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("heading", { name: "Dashboard" }),
    ).toBeInTheDocument();
    unmount();

    window.history.pushState({}, "", "/organizations");
    const orgView = render(<App />);
    await waitFor(() => {
      expect(screen.getByText("Northstar Logistics")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("heading", { name: "Organizations" }),
    ).toBeInTheDocument();
    orgView.unmount();

    window.history.pushState({}, "", "/not-a-real-route");
    render(<App />);
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Dashboard" }),
      ).toBeInTheDocument();
    });
    expect(window.location.pathname).toBe("/");
  });
});
