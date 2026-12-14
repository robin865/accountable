import type { Deal, DealStage } from "../../types/crm";
import { OPEN_STAGES, STAGE_COLORS, formatCurrency } from "../../utils/format";

interface PipelineMeterBarProps {
  dealsByStage: Record<DealStage, Deal[]>;
}

export function PipelineMeterBar({ dealsByStage }: PipelineMeterBarProps) {
  const openStageTotals = OPEN_STAGES.map((stage) => {
    const list = dealsByStage[stage] ?? [];
    return {
      stage,
      value: list.reduce((sum, d) => sum + d.value, 0),
      expected: list.reduce((sum, d) => sum + d.expected_revenue, 0),
      count: list.length,
    };
  });

  const openPipelineValue = openStageTotals.reduce((s, x) => s + x.value, 0);
  const openExpectedRevenue = openStageTotals.reduce(
    (s, x) => s + x.expected,
    0,
  );
  const openDealCount = openStageTotals.reduce((s, x) => s + x.count, 0);

  return (
    <section className="meter-panel" aria-label="Open pipeline distribution">
      <div className="meter-top">
        <div className="meter-stats">
          <div>
            <span className="meter-stat-label">Open pipeline</span>
            <span
              className="meter-stat-val mono"
              data-testid="pipeline-open-total"
            >
              {formatCurrency(openPipelineValue)}
            </span>
          </div>
          <div>
            <span className="meter-stat-label">Expected revenue</span>
            <span
              className="meter-stat-val green mono"
              data-testid="pipeline-open-expected"
            >
              {formatCurrency(openExpectedRevenue)}
            </span>
          </div>
          <div>
            <span className="meter-stat-label">Open deals</span>
            <span
              className="meter-stat-val mono"
              data-testid="pipeline-open-count"
            >
              {openDealCount}
            </span>
          </div>
        </div>

        <div className="meter-legend">
          {openStageTotals.map((s) => {
            const share =
              openPipelineValue > 0
                ? Math.round((s.value / openPipelineValue) * 100)
                : 0;
            return (
              <span key={s.stage} className="legend-item">
                <span
                  className="legend-dot"
                  style={{ background: STAGE_COLORS[s.stage].bg }}
                />
                {s.stage} <span className="mono">{share}%</span>
              </span>
            );
          })}
        </div>
      </div>

      <div
        className="meter-bar"
        role="img"
        aria-label="Stage share of open pipeline value"
      >
        {openStageTotals.map((s) => {
          const widthPct =
            openPipelineValue > 0 ? (s.value / openPipelineValue) * 100 : 0;
          if (widthPct <= 0) return null;
          return (
            <div
              key={s.stage}
              className="meter-seg"
              style={{
                width: `${widthPct}%`,
                background: STAGE_COLORS[s.stage].bg,
              }}
            />
          );
        })}
      </div>
    </section>
  );
}
