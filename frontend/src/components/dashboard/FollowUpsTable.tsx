import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import type { Activity } from "../../types/crm";
import { DueTodayBadge } from "../common/Badges";

interface FollowUpsTableProps {
  followUps: Activity[];
  busyId: number | null;
  onMarkDone: (activityId: number) => void;
}

export function FollowUpsTable({
  followUps,
  busyId,
  onMarkDone,
}: FollowUpsTableProps) {
  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Open follow-ups</h2>
        <span className="panel-meta">Mark done inline</span>
      </div>

      {followUps.length === 0 ? (
        <div className="empty-state">
          <strong>All caught up</strong>
          <span>
            Log a follow-up date on any contact or deal to see tasks here.
          </span>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 38 }}></th>
              <th>Follow-up</th>
              <th>Linked record</th>
              <th style={{ textAlign: "right" }}>Due</th>
            </tr>
          </thead>
          <tbody>
            {followUps.map((item) => {
              const recordHref = item.deal_id
                ? `/deals/${item.deal_id}`
                : item.contact_id
                  ? `/contacts/${item.contact_id}`
                  : "#";
              const recordLabel =
                item.deal_name || item.contact_name || "Linked record";

              return (
                <tr key={item.id}>
                  <td>
                    <button
                      type="button"
                      className="done-btn"
                      aria-label={`Mark "${item.description}" done`}
                      disabled={busyId === item.id}
                      onClick={() => onMarkDone(item.id)}
                    >
                      {busyId === item.id ? <Check size={12} /> : null}
                    </button>
                  </td>
                  <td>{item.description}</td>
                  <td>
                    <Link
                      to={recordHref}
                      style={{ fontWeight: 500, fontSize: 13 }}
                    >
                      {recordLabel}
                    </Link>
                  </td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    {item.is_overdue ? (
                      <span className="pill pill-alert mono">
                        {item.follow_up_date}
                      </span>
                    ) : item.is_due_today ? (
                      <DueTodayBadge />
                    ) : (
                      <span
                        className="mono"
                        style={{
                          color: "var(--color-ink-muted)",
                          fontSize: 12.5,
                        }}
                      >
                        {item.follow_up_date}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
