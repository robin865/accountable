import { Link } from "react-router-dom";
import type { FunnelStagePoint } from "../../types/crm";
import { STAGE_COLORS, formatCurrency } from "../../utils/format";

interface SalesFunnelCardProps {
  stages: FunnelStagePoint[];
}

export function SalesFunnelCard({ stages }: SalesFunnelCardProps) {
  const openValues = stages
    .filter((s) => s.stage !== "Won")
    .map((s) => s.total_value);
  const maxOpen = Math.max(0, ...openValues);
  const maxAll = Math.max(1, ...stages.map((s) => s.total_value));

  return (
    <div className="panel" aria-label="Sales funnel by stage">
      <div className="panel-head">
        <h2>Sales funnel by stage</h2>
        <span className="panel-meta">Current value snapshot</span>
      </div>
      <div className="geo-funnel">
        {stages.map((item) => {
          let pct: number;
          if (item.total_value === 0) {
            pct = 18;
          } else if (item.stage === "Won") {
            pct =
              maxOpen === 0 || item.total_value >= maxOpen
                ? 100
                : Math.max(24, Math.round((item.total_value / maxOpen) * 84));
          } else {
            const denom = maxOpen > 0 ? maxOpen : maxAll;
            pct = Math.max(24, Math.round((item.total_value / denom) * 84));
          }
          const colors = STAGE_COLORS[item.stage];
          const avgProb =
            item.total_value > 0
              ? Math.round((item.expected_revenue / item.total_value) * 100)
              : 0;

          return (
            <Link key={item.stage} to="/pipeline" className="geo-row">
              <div className="geo-label">
                {item.stage === "Won" ? "Won" : item.stage}
                <span className="geo-sub mono">
                  {item.deal_count} {item.deal_count === 1 ? "deal" : "deals"}
                </span>
              </div>
              <div className="geo-center">
                <div
                  className="geo-bar mono"
                  style={{
                    width: `${pct}%`,
                    background: colors.bg,
                    color: colors.text,
                  }}
                >
                  {formatCurrency(item.total_value)}
                </div>
              </div>
              <div className="geo-right">
                <div className="geo-val mono">
                  {formatCurrency(item.expected_revenue)}
                </div>
                <div className="geo-exp">
                  {item.stage === "Won"
                    ? "Closed won"
                    : `Expected (${avgProb}%)`}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
