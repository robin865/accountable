import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import {
  Building2,
  CircleDollarSign,
  Kanban,
  LayoutDashboard,
  Users,
} from "lucide-react";
import { GlobalSearch } from "./GlobalSearch";

interface AppShellProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  error?: string | null;
  onRetry?: () => void;
  children: ReactNode;
}

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2, end: false },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/deals", label: "Deals", icon: CircleDollarSign, end: false },
  { to: "/pipeline", label: "Pipeline", icon: Kanban, end: false },
];

export function AppShell({
  title,
  subtitle,
  actions,
  error,
  onRetry,
  children,
}: AppShellProps) {
  const formattedToday = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="app-layout">
      <aside className="command-rail">
        <div>
          <div className="rail-brand">
            <NavLink to="/" className="rail-brand-title">
              <span className="rail-dot" aria-hidden="true" />
              Accountable
            </NavLink>
            <div className="rail-sub">Daily sales desk</div>
          </div>

          <nav className="rail-nav" aria-label="Primary">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `rail-link${isActive ? " active" : ""}`
                }
              >
                <Icon size={17} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="rail-meta">
          <strong>Offline SQLite</strong>
          {formattedToday}
        </div>
      </aside>

      <main className="workspace">
        <header className="header-bar">
          <div className="header-title">
            <h1>{title}</h1>
            {subtitle && <div className="header-quote">{subtitle}</div>}
          </div>
          <div className="header-actions">
            <GlobalSearch />
            {actions}
          </div>
        </header>

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            {onRetry && (
              <button type="button" onClick={onRetry}>
                Retry
              </button>
            )}
          </div>
        )}

        {children}
      </main>
    </div>
  );
}
