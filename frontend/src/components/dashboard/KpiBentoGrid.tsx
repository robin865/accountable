import type { DashboardKpis } from "../../types/crm";
import { formatCurrency } from "../../utils/format";

export function KpiBentoGrid({ kpis }: { kpis: DashboardKpis }) {
  return (
    <div className="bento-kpis" aria-label="Key figures">
      <div className="bento-tile emphasis">
        <div className="bento-label">Expected open revenue</div>
        <div className="bento-num mono">
          {formatCurrency(kpis.open_expected_revenue)}
        </div>
        <div className="bento-foot">
          Weighted across <span className="mono">{kpis.open_deal_count}</span>{" "}
          open {kpis.open_deal_count === 1 ? "deal" : "deals"}
        </div>
      </div>

      <div className="bento-tile">
        <div className="bento-label">Open pipeline value</div>
        <div className="bento-num mono">
          {formatCurrency(kpis.open_pipeline_value)}
        </div>
        <div className="bento-foot">
          {kpis.overdue_open_deals > 0 ? (
            <span className="pill pill-alert mono">
              {kpis.overdue_open_deals} overdue
            </span>
          ) : (
            <span>All open deals on schedule</span>
          )}
        </div>
      </div>

      <div className="bento-tile">
        <div className="bento-label">Won revenue (12 months)</div>
        <div className="bento-num mono">
          {formatCurrency(kpis.won_revenue_12m)}
        </div>
        <div className="bento-foot">
          <span className="mono">{kpis.won_deals_12m}</span>{" "}
          {kpis.won_deals_12m === 1 ? "deal" : "deals"} won
        </div>
      </div>

      <div className="bento-tile">
        <div className="bento-label">Open follow-ups</div>
        <div className="bento-num mono" data-testid="kpi-open-followups">
          {kpis.open_follow_ups}
        </div>
        <div className="bento-foot">
          {kpis.overdue_follow_ups > 0 && (
            <span className="pill pill-alert mono">
              {kpis.overdue_follow_ups} overdue
            </span>
          )}
          {kpis.due_today_follow_ups > 0 && (
            <span>
              <span className="mono">{kpis.due_today_follow_ups}</span> due
              today
            </span>
          )}
          {kpis.overdue_follow_ups === 0 && kpis.due_today_follow_ups === 0 && (
            <span>No urgent follow-ups</span>
          )}
        </div>
      </div>
    </div>
  );
}
