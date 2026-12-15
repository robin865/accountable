import { Link } from "react-router-dom";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Deal } from "../../types/crm";
import { STAGE_DEFAULT_PROBABILITY, formatCurrency } from "../../utils/format";

interface DealCardProps {
  deal: Deal;
  isOverlay?: boolean;
}

export function DealCardContent({ deal, isOverlay = false }: DealCardProps) {
  const isCustomProb =
    deal.probability !== STAGE_DEFAULT_PROBABILITY[deal.stage];

  return (
    <>
      {deal.is_overdue && (
        <span
          className="pill pill-alert"
          style={{
            alignSelf: "flex-start",
            fontSize: 10.5,
            padding: "2px 7px",
          }}
        >
          Overdue
        </span>
      )}
      <div className="card-row1">
        {isOverlay ? (
          <span className="card-title">{deal.name}</span>
        ) : (
          <Link
            to={`/deals/${deal.id}`}
            className="card-title"
            draggable={false}
          >
            {deal.name}
          </Link>
        )}
        <span className="card-val mono">{formatCurrency(deal.value)}</span>
      </div>
      <div className="card-org">{deal.organization_name}</div>
      <div className="card-row3">
        <span
          className={deal.close_date ? "mono" : undefined}
          style={
            deal.is_overdue
              ? { color: "var(--color-alert-text)", fontWeight: 600 }
              : undefined
          }
        >
          {deal.close_date || "No close date"}
        </span>
        <span className={`prob-tag mono${isCustomProb ? " custom" : ""}`}>
          {deal.probability}%
        </span>
      </div>
    </>
  );
}

export function DealCard({ deal }: { deal: Deal }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `deal-${deal.id}`,
    data: { deal },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`deal-card${isDragging ? " dragging" : ""}`}
      data-testid={`deal-card-${deal.id}`}
      data-deal-name={deal.name}
      {...attributes}
      {...listeners}
    >
      <DealCardContent deal={deal} />
    </article>
  );
}
