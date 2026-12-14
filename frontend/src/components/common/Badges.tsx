import { Lock } from "lucide-react";
import type {
  AllActivityType,
  ContactStatus,
  DealStage,
} from "../../types/crm";
import { STAGE_COLORS } from "../../utils/format";

export function StageBadge({ stage }: { stage: DealStage }) {
  const { bg, text } = STAGE_COLORS[stage];
  return (
    <span className="pill" style={{ background: bg, color: text }}>
      {stage}
    </span>
  );
}

export function StatusBadge({ status }: { status: ContactStatus }) {
  if (status === "lead") {
    return <span className="pill pill-info">Lead</span>;
  }
  if (status === "qualified") {
    return <span className="pill pill-marigold">Qualified</span>;
  }
  return <span className="pill pill-primary">Customer</span>;
}

export function ActivityTypeBadge({ type }: { type: AllActivityType }) {
  if (type === "call") return <span className="pill pill-primary">Call</span>;
  if (type === "email") return <span className="pill pill-info">Email</span>;
  if (type === "stage_change") {
    return (
      <span className="pill pill-system">
        <Lock size={11} aria-hidden="true" />
        Stage
      </span>
    );
  }
  return <span className="pill pill-neutral">Note</span>;
}

export function OverdueBadge({ label = "Overdue" }: { label?: string }) {
  return <span className="pill pill-alert">{label}</span>;
}

export function DueTodayBadge() {
  return <span className="pill pill-marigold">Due today</span>;
}
