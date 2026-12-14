import { Link } from "react-router-dom";
import type { Activity } from "../../types/crm";
import { formatTimestamp } from "../../utils/format";
import { ActivityTypeBadge } from "../common/Badges";

export function RecentActivityList({ activities }: { activities: Activity[] }) {
  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Recent activity</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span className="panel-meta mono">Latest 10</span>
          <Link to="/activities" style={{ fontSize: 12.5, fontWeight: 600 }}>
            View all
          </Link>
        </div>
      </div>

      {activities.length === 0 ? (
        <div className="empty-state">
          <strong>No recent activity</strong>
          <span>
            Logged notes, calls, emails, and deal stage moves appear here.
          </span>
        </div>
      ) : (
        <div className="timeline">
          {activities.map((item) => {
            const href = item.deal_id
              ? `/deals/${item.deal_id}`
              : item.contact_id
                ? `/contacts/${item.contact_id}`
                : null;
            const targetName = item.deal_name || item.contact_name;

            return (
              <div key={item.id} className="tl-row">
                <div>
                  <ActivityTypeBadge type={item.type} />
                </div>
                <div>
                  <div className="tl-desc">{item.description}</div>
                  {href && targetName && (
                    <div className="tl-sub">
                      <Link to={href}>{targetName}</Link>
                    </div>
                  )}
                </div>
                <div className="tl-time mono">
                  {formatTimestamp(item.occurred_at)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
