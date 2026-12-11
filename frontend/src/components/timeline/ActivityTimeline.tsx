import { Link } from "react-router-dom";
import { Check, Pencil, Trash2 } from "lucide-react";
import type { Activity } from "../../types/crm";
import { formatTimestamp } from "../../utils/format";
import { ActivityTypeBadge, DueTodayBadge, OverdueBadge } from "../common/Badges";

interface ActivityTimelineProps {
  items: Activity[];
  onLogNew: () => void;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  onToggleDone: (activity: Activity) => void;
}

export function ActivityTimeline({
  items,
  onLogNew,
  onEdit,
  onDelete,
  onToggleDone,
}: ActivityTimelineProps) {
  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Activity timeline</h2>
        <button type="button" className="btn btn-primary btn-sm" onClick={onLogNew}>
          Log activity
        </button>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <strong>No activity recorded yet</strong>
          <span>Log a note, call, or email to start this timeline.</span>
        </div>
      ) : (
        <div className="timeline">
          {items.map((item) => (
            <div key={item.id} className="tl-row">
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
                    <Link to={`/contacts/${item.contact_id}`}>
                      {item.contact_name}
                    </Link>
                  )}
                  {item.follow_up_date && (
                    <>
                      <span className="mono">Follow-up {item.follow_up_date}</span>
                      {item.is_done ? (
                        <span className="pill pill-primary">Done</span>
                      ) : item.is_overdue ? (
                        <OverdueBadge />
                      ) : item.is_due_today ? (
                        <DueTodayBadge />
                      ) : (
                        <span className="pill pill-neutral">Upcoming</span>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="tl-right">
                <span className="tl-time mono">
                  {formatTimestamp(item.occurred_at)}
                </span>
                {!item.is_system && (
                  <div className="row-actions">
                    {item.follow_up_date && (
                      <button
                        type="button"
                        className="icon-btn"
                        title={
                          item.is_done ? "Mark follow-up open" : "Mark follow-up done"
                        }
                        aria-label={
                          item.is_done ? "Mark follow-up open" : "Mark follow-up done"
                        }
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
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
