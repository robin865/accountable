import { Link } from "react-router-dom";
import { Check, Pencil, Trash2 } from "lucide-react";
import type { Activity } from "../../types/crm";
import { formatTimestamp } from "../../utils/format";
import {
  ActivityTypeBadge,
  DueTodayBadge,
  OverdueBadge,
} from "../common/Badges";

interface ActivityTimelineProps {
  items: Activity[];
  subtitle?: string;
  showOrganization?: boolean;
  hideHeader?: boolean;
  emptyTitle?: string;
  emptySubtitle?: string;
  onLogNew?: () => void;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  onToggleDone: (activity: Activity) => void;
}

function FollowUpStatusBadge({ item }: { item: Activity }) {
  if (item.is_done) {
    return <span className="pill pill-primary">Done</span>;
  }
  if (item.is_overdue) {
    return <OverdueBadge />;
  }
  if (item.is_due_today) {
    return <DueTodayBadge />;
  }
  return <span className="pill pill-neutral">Upcoming</span>;
}

interface ActivityRowActionsProps {
  item: Activity;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  onToggleDone: (activity: Activity) => void;
}

function ActivityRowActions({
  item,
  onEdit,
  onDelete,
  onToggleDone,
}: ActivityRowActionsProps) {
  if (item.is_system) return null;
  const toggleLabel = item.is_done
    ? "Mark follow-up open"
    : "Mark follow-up done";

  return (
    <div className="row-actions">
      {item.follow_up_date && (
        <button
          type="button"
          className="icon-btn"
          title={toggleLabel}
          aria-label={toggleLabel}
          onClick={() => onToggleDone(item)}
        >
          <Check size={14} />
        </button>
      )}
      <button
        type="button"
        className="icon-btn"
        title="Edit activity"
        aria-label="Edit activity"
        onClick={() => onEdit(item)}
      >
        <Pencil size={14} />
      </button>
      <button
        type="button"
        className="icon-btn danger"
        title="Delete activity"
        aria-label="Delete activity"
        onClick={() => onDelete(item)}
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

interface ActivityTimelineItemProps {
  item: Activity;
  showOrganization: boolean;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  onToggleDone: (activity: Activity) => void;
}

function ActivityTimelineItem({
  item,
  showOrganization,
  onEdit,
  onDelete,
  onToggleDone,
}: ActivityTimelineItemProps) {
  return (
    <div className="tl-row">
      <div>
        <ActivityTypeBadge type={item.type} />
      </div>

      <div>
        <div className="tl-desc">{item.description}</div>
        <div className="tl-sub">
          {item.deal_id && item.deal_name && (
            <Link to={`/deals/${item.deal_id}`}>{item.deal_name}</Link>
          )}
          {item.contact_id && item.contact_name && (
            <Link to={`/contacts/${item.contact_id}`}>{item.contact_name}</Link>
          )}
          {showOrganization &&
            item.organization_id &&
            item.organization_name && (
              <Link
                to={`/organizations/${item.organization_id}`}
                style={{ color: "var(--color-ink-muted)" }}
              >
                {item.organization_name}
              </Link>
            )}
          {item.follow_up_date && (
            <>
              <span className="mono">Follow-up {item.follow_up_date}</span>
              <FollowUpStatusBadge item={item} />
            </>
          )}
        </div>
      </div>

      <div className="tl-right">
        <span className="tl-time mono">
          {formatTimestamp(item.occurred_at)}
        </span>
        <ActivityRowActions
          item={item}
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleDone={onToggleDone}
        />
      </div>
    </div>
  );
}

export function ActivityTimeline({
  items,
  subtitle,
  showOrganization = false,
  hideHeader = false,
  emptyTitle = "No activity recorded yet",
  emptySubtitle = "Log a note, call, or email to start this timeline.",
  onLogNew,
  onEdit,
  onDelete,
  onToggleDone,
}: ActivityTimelineProps) {
  const content =
    items.length === 0 ? (
      <div className="empty-state">
        <strong>{emptyTitle}</strong>
        <span>{emptySubtitle}</span>
      </div>
    ) : (
      <div className="timeline">
        {items.map((item) => (
          <ActivityTimelineItem
            key={item.id}
            item={item}
            showOrganization={showOrganization}
            onEdit={onEdit}
            onDelete={onDelete}
            onToggleDone={onToggleDone}
          />
        ))}
      </div>
    );

  if (hideHeader) {
    return content;
  }

  return (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h2>Activity timeline</h2>
          {subtitle && <span className="panel-meta">{subtitle}</span>}
        </div>
        {onLogNew && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onLogNew}
          >
            Log activity
          </button>
        )}
      </div>

      {content}
    </div>
  );
}
