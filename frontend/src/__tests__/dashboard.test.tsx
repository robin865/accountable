import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KpiBentoGrid } from "../components/dashboard/KpiBentoGrid";
import { FollowUpsTable } from "../components/dashboard/FollowUpsTable";
import { SalesFunnelCard } from "../components/dashboard/SalesFunnelCard";
import type { Activity, DashboardKpis, FunnelStagePoint } from "../types/crm";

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

  it("renders sales funnel values and links to pipeline", () => {
    render(
      <MemoryRouter>
        <SalesFunnelCard stages={funnel} />
      </MemoryRouter>
    );
    expect(screen.getByText("$66,000")).toBeInTheDocument();
    expect(screen.getByText("$76,000")).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(5);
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
});
