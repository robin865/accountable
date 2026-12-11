import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Deal, DealStage } from "../../types/crm";
import { STAGE_COLORS, formatCurrency } from "../../utils/format";
import { DealCard } from "./DealCard";

interface PipelineColumnProps {
  stage: DealStage;
  deals: Deal[];
  onAddDeal: (stage: DealStage) => void;
}

const WON_COLLAPSE_LIMIT = 3;

export function PipelineColumn({ stage, deals, onAddDeal }: PipelineColumnProps) {
  const [showAllWon, setShowAllWon] = useState(false);
  const { setNodeRef, isOver } = useDroppable({
    id: `col-${stage}`,
    data: { stage },
  });

  const totalValue = deals.reduce((sum, d) => sum + d.value, 0);
  const expectedRevenue = deals.reduce((sum, d) => sum + d.expected_revenue, 0);

  const isCollapsedWon =
    stage === "Won" && !showAllWon && deals.length > WON_COLLAPSE_LIMIT;
  const visibleDeals = isCollapsedWon
    ? deals.slice(0, WON_COLLAPSE_LIMIT)
    : deals;
  const hiddenDeals = isCollapsedWon ? deals.slice(WON_COLLAPSE_LIMIT) : [];
  const hiddenTotal = hiddenDeals.reduce((sum, d) => sum + d.value, 0);

  return (
    <div
      ref={setNodeRef}
      className={`pipeline-column${isOver ? " over" : ""}`}
      data-testid={`pipeline-col-${stage}`}
      aria-label={`${stage} stage column`}
    >
      <div className="col-top">
        <div className="col-head-row">
          <span className="stage-badge-inline">
            <span
              className="stage-swatch"
              style={{ background: STAGE_COLORS[stage].bg }}
            />
            {stage}{" "}
            <span
              className="mono"
              style={{ color: "var(--color-ink-muted)", fontWeight: 500 }}
              data-testid={`col-count-${stage}`}
            >
              {deals.length}
            </span>
          </span>
          <button
            type="button"
            className="add-stage-btn"
            title={`Add deal in ${stage}`}
            aria-label={`Add deal in ${stage}`}
            onClick={() => onAddDeal(stage)}
          >
            +
          </button>
        </div>

        <div className="col-numbers mono">
          <span data-testid={`col-total-${stage}`}>{formatCurrency(totalValue)}</span>
          <span className="col-expected" data-testid={`col-expected-${stage}`}>
            {stage === "Won" ? "100%" : `Exp ${formatCurrency(expectedRevenue)}`}
          </span>
        </div>
      </div>

      <SortableContext
        items={visibleDeals.map((d) => `deal-${d.id}`)}
        strategy={verticalListSortingStrategy}
      >
        {visibleDeals.length === 0 ? (
          <div className="col-empty">Drop a deal here</div>
        ) : (
          visibleDeals.map((deal) => <DealCard key={deal.id} deal={deal} />)
        )}
      </SortableContext>

      {isCollapsedWon && (
        <button
          type="button"
          className="won-summary-chip mono"
          aria-expanded={false}
          onClick={() => setShowAllWon(true)}
        >
          + {hiddenDeals.length} earlier won
          <br />({formatCurrency(hiddenTotal)})
        </button>
      )}
      {stage === "Won" && showAllWon && deals.length > WON_COLLAPSE_LIMIT && (
        <button
          type="button"
          className="won-summary-chip"
          aria-expanded={true}
          onClick={() => setShowAllWon(false)}
        >
          Show fewer won
        </button>
      )}
    </div>
  );
}
