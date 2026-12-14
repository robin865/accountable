export type ContactStatus = "lead" | "qualified" | "customer";
export type DealStage =
  "New" | "Qualified" | "Proposal" | "Negotiation" | "Won" | "Lost";
export type UserActivityType = "note" | "call" | "email";
export type AllActivityType = UserActivityType | "stage_change";

export interface OrganizationSummary {
  id: number;
  name: string;
  industry: string | null;
}

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  contact_count: number;
  deal_count: number;
  open_deal_count: number;
  open_deal_value: number;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
  timeline: Activity[];
}

export interface OrganizationDeleteImpact {
  contacts_to_delete: number;
  deals_to_delete: number;
  activities_to_delete: number;
}

export interface ContactSummary {
  id: number;
  name: string;
  email: string | null;
  job_title: string | null;
  status: ContactStatus;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: ContactStatus;
  deal_count: number;
  created_at: string;
  updated_at: string;
}

export interface ContactDetail extends Contact {
  organization: OrganizationSummary | null;
  deals: Deal[];
  timeline: Activity[];
}

export interface ContactDeleteImpact {
  deals_to_unlink: number;
  activities_to_delete: number;
  activities_to_unlink: number;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number;
  organization_name: string;
  contact_id: number | null;
  contact_name: string | null;
  stage: DealStage;
  value: number;
  probability: number;
  expected_revenue: number;
  close_date: string | null;
  position: number;
  is_overdue: boolean;
  created_at: string;
  updated_at: string;
}

export interface DealDetail extends Deal {
  organization: OrganizationSummary;
  contact: ContactSummary | null;
  timeline: Activity[];
}

export interface DealDeleteImpact {
  activities_to_delete: number;
  activities_to_unlink: number;
}

export interface BoardColumnSummary {
  stage: DealStage;
  deal_count: number;
  total_value: number;
  expected_revenue: number;
}

export interface BoardSummary {
  open_pipeline_value: number;
  open_expected_revenue: number;
  open_deal_count: number;
  columns: BoardColumnSummary[];
}

export interface DealMoveResponse {
  deal: Deal;
  board_summary: BoardSummary;
}

export interface Activity {
  id: number;
  type: AllActivityType;
  is_system: boolean;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  organization_id?: number | null;
  organization_name?: string | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  is_done: boolean;
  is_overdue: boolean;
  is_due_today: boolean;
  created_at: string;
  updated_at: string;
}

export interface DashboardKpis {
  open_pipeline_value: number;
  open_expected_revenue: number;
  open_deal_count: number;
  overdue_open_deals: number;
  won_revenue_12m: number;
  won_deals_12m: number;
  open_follow_ups: number;
  overdue_follow_ups: number;
  due_today_follow_ups: number;
}

export interface MonthlyWonPoint {
  month: string;
  label: string;
  deals_won: number;
  revenue_won: number;
}

export interface FunnelStagePoint {
  stage: DealStage;
  deal_count: number;
  total_value: number;
  expected_revenue: number;
}

export interface DashboardData {
  kpis: DashboardKpis;
  monthly_won: MonthlyWonPoint[];
  sales_funnel: FunnelStagePoint[];
  recent_activities: Activity[];
  open_follow_ups: Activity[];
}

export interface GlobalSearchResult {
  organizations: OrganizationSummary[];
  contacts: ContactSummary[];
  deals: Array<{ id: number; name: string; stage: DealStage; value: number }>;
}
