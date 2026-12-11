import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { DndContext } from "@dnd-kit/core";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KpiBentoGrid } from "../components/dashboard/KpiBentoGrid";
import { FollowUpsTable } from "../components/dashboard/FollowUpsTable";
import { SalesFunnelCard } from "../components/dashboard/SalesFunnelCard";
import { RecentActivityList } from "../components/dashboard/RecentActivityList";
import { WonChartsRow } from "../components/dashboard/WonChartsRow";
import { PipelineColumn } from "../components/pipeline/PipelineColumn";
import type {
  Activity,
  DashboardKpis,
  Deal,
  FunnelStagePoint,
  MonthlyWonPoint,
} from "../types/crm";

const kpis: DashboardKpis = {
  open_pipeline_value: 252000,
  open_expected_revenue: 95000,
  open_deal_count: 13,
  overdue_open_deals: 3,
  won_revenue_12m: 318000,
  won_deals_12m: 12,
  open_follow_ups: 7,
  overdue_follow_ups: 3,
  due_today_follow_ups: 1,
};

const funnel: FunnelStagePoint[] = [
  { stage: "New", deal_count: 4, total_value: 66000, expected_revenue: 6600 },
  { stage: "Qualified", deal_count: 3, total_value: 76000, expected_revenue: 19000 },
  { stage: "Proposal", deal_count: 3, total_value: 58000, expected_revenue: 30400 },
  { stage: "Negotiation", deal_count: 3, total_value: 52000, expected_revenue: 39000 },
  { stage: "Won", deal_count: 12, total_value: 318000, expected_revenue: 318000 },
];

const followUps: Activity[] = [
  {
    id: 1,
    type: "email",
    is_system: false,
    contact_id: 2,
    contact_name: "Grace Alcott",
    deal_id: 12,
    deal_name: "Treasury Reporting Renewal",
    description: "Send revised redlines",
    occurred_at: "2026-12-01T10:00:00Z",
    follow_up_date: "2026-12-04",
    is_done: false,
    is_overdue: true,
    is_due_today: false,
    created_at: "",
    updated_at: "",
  },
];

describe("Dashboard components", () => {
  it("renders KPI figures and overdue badges", () => {
    render(<KpiBentoGrid kpis={kpis} />);
    expect(screen.getByText("$95,000")).toBeInTheDocument();
    expect(screen.getByText("$252,000")).toBeInTheDocument();
    expect(screen.getByText("$318,000")).toBeInTheDocument();
    expect(screen.getByTestId("kpi-open-followups")).toHaveTextContent("7");
    expect(screen.getAllByText("3 overdue")).toHaveLength(2);
  });

  it("renders sales funnel values with proportional open-stage widths and links to pipeline", () => {
    const { container } = render(
      <MemoryRouter>
        <SalesFunnelCard stages={funnel} />
      </MemoryRouter>
    );
    expect(screen.getByText("$66,000")).toBeInTheDocument();
    expect(screen.getByText("$76,000")).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(5);

    const bars = Array.from(container.querySelectorAll<HTMLElement>(".geo-bar"));
    expect(bars.map((b) => b.style.width)).toEqual(["73%", "84%", "64%", "57%", "100%"]);
  });

  it("triggers inline mark done and renders empty state when no follow-ups", async () => {
    const user = userEvent.setup();
    const onMarkDone = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <FollowUpsTable followUps={followUps} busyId={null} onMarkDone={onMarkDone} />
      </MemoryRouter>
    );

    await user.click(screen.getByRole("button", { name: 'Mark "Send revised redlines" done' }));
    expect(onMarkDone).toHaveBeenCalledWith(1);

    rerender(
      <MemoryRouter>
        <FollowUpsTable followUps={[]} busyId={null} onMarkDone={onMarkDone} />
      </MemoryRouter>
    );
    expect(screen.getByText("All caught up")).toBeInTheDocument();
  });

  it("collapses earlier Won deals beyond 3 and expands on click", async () => {
    const user = userEvent.setup();
    const wonDeals: Deal[] = [1, 2, 3, 4, 5].map((id) => ({
      id,
      name: `Won Deal ${id}`,
      organization_id: 1,
      organization_name: "Acme",
      contact_id: null,
      contact_name: null,
      value: 10000,
      stage: "Won",
      probability: 100,
      expected_revenue: 10000,
      close_date: "2026-11-01",
      position: id - 1,
      is_overdue: false,
      created_at: "",
      updated_at: "",
    }));

    render(
      <MemoryRouter>
        <DndContext>
          <PipelineColumn stage="Won" deals={wonDeals} onAddDeal={vi.fn()} />
        </DndContext>
      </MemoryRouter>
    );

    expect(screen.getByTestId("col-count-Won")).toHaveTextContent("5");
    expect(screen.getByTestId("col-total-Won")).toHaveTextContent("$50,000");
    expect(screen.queryByText("Won Deal 5")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /\+ 2 earlier won/i }));
    expect(screen.getByText("Won Deal 5")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /show fewer won/i }));
    expect(screen.queryByText("Won Deal 5")).not.toBeInTheDocument();
  });

  it("renders WonChartsRow cleanly when all months have zero won deals", () => {
    const zeroMonths: MonthlyWonPoint[] = [
      { month: "2026-01", label: "Jan 2026", deals_won: 0, revenue_won: 0 },
      { month: "2026-02", label: "Feb 2026", deals_won: 0, revenue_won: 0 },
    ];
    render(<WonChartsRow monthlyWon={zeroMonths} />);
    expect(screen.getByText("Monthly revenue won")).toBeInTheDocument();
    expect(screen.getByText("Jan – Feb 2026")).toBeInTheDocument();
    expect(screen.getByText("0 won")).toBeInTheDocument();
  });

  it("renders RecentActivityList with a View all link to /activities", () => {
    render(
      <MemoryRouter>
        <RecentActivityList activities={followUps} />
      </MemoryRouter>
    );
    const viewAll = screen.getByRole("link", { name: "View all" });
    expect(viewAll).toHaveAttribute("href", "/activities");
  });
});
