import { apiRequest } from "./client";
import type {
  Activity,
  AllActivityType,
  Contact,
  ContactDeleteImpact,
  ContactDetail,
  ContactStatus,
  DashboardData,
  Deal,
  DealDeleteImpact,
  DealDetail,
  DealMoveResponse,
  DealStage,
  GlobalSearchResult,
  Organization,
  OrganizationDeleteImpact,
  OrganizationDetail,
  UserActivityType,
} from "../types/crm";

export const crmApi = {
  getDashboard: () => apiRequest<DashboardData>("/dashboard"),

  search: (q: string) =>
    apiRequest<GlobalSearchResult>(`/search?q=${encodeURIComponent(q)}`),

  // Organizations
  listOrganizations: () => apiRequest<Organization[]>("/organizations"),
  getOrganization: (id: number) =>
    apiRequest<OrganizationDetail>(`/organizations/${id}`),
  createOrganization: (payload: {
    name: string;
    website?: string | null;
    industry?: string | null;
    notes?: string | null;
  }) =>
    apiRequest<Organization>("/organizations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateOrganization: (
    id: number,
    payload: {
      name?: string;
      website?: string | null;
      industry?: string | null;
      notes?: string | null;
    }
  ) =>
    apiRequest<Organization>(`/organizations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  getOrganizationDeleteImpact: (id: number) =>
    apiRequest<OrganizationDeleteImpact>(`/organizations/${id}/delete-impact`),
  deleteOrganization: (id: number) =>
    apiRequest<void>(`/organizations/${id}`, { method: "DELETE" }),

  // Contacts
  listContacts: (params?: { status?: ContactStatus; organization_id?: number }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.organization_id !== undefined) {
      qs.set("organization_id", String(params.organization_id));
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<Contact[]>(`/contacts${suffix}`);
  },
  getContact: (id: number) => apiRequest<ContactDetail>(`/contacts/${id}`),
  createContact: (payload: {
    name: string;
    email?: string | null;
    phone?: string | null;
    job_title?: string | null;
    organization_id?: number | null;
    status: ContactStatus;
  }) =>
    apiRequest<Contact>("/contacts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateContact: (
    id: number,
    payload: {
      name?: string;
      email?: string | null;
      phone?: string | null;
      job_title?: string | null;
      organization_id?: number | null;
      status?: ContactStatus;
    }
  ) =>
    apiRequest<Contact>(`/contacts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  getContactDeleteImpact: (id: number) =>
    apiRequest<ContactDeleteImpact>(`/contacts/${id}/delete-impact`),
  deleteContact: (id: number) =>
    apiRequest<void>(`/contacts/${id}`, { method: "DELETE" }),

  // Deals
  listDeals: () => apiRequest<Deal[]>("/deals"),
  getDeal: (id: number) => apiRequest<DealDetail>(`/deals/${id}`),
  createDeal: (payload: {
    name: string;
    organization_id: number;
    contact_id?: number | null;
    stage: DealStage;
    value: number;
    probability?: number;
    close_date?: string | null;
  }) =>
    apiRequest<Deal>("/deals", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateDeal: (
    id: number,
    payload: {
      name?: string;
      organization_id?: number;
      contact_id?: number | null;
      stage?: DealStage;
      value?: number;
      probability?: number;
      close_date?: string | null;
    }
  ) =>
    apiRequest<Deal>(`/deals/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  moveDeal: (id: number, stage: DealStage, position: number) =>
    apiRequest<DealMoveResponse>(`/deals/${id}/move`, {
      method: "POST",
      body: JSON.stringify({ stage, position }),
    }),
  getDealDeleteImpact: (id: number) =>
    apiRequest<DealDeleteImpact>(`/deals/${id}/delete-impact`),
  deleteDeal: (id: number) =>
    apiRequest<void>(`/deals/${id}`, { method: "DELETE" }),

  // Activities
  listActivities: (params?: {
    type?: AllActivityType;
    organization_id?: number;
    contact_id?: number;
    deal_id?: number;
    follow_up?: "all" | "open" | "overdue" | "done";
    q?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.type) qs.set("type", params.type);
    if (params?.organization_id !== undefined) {
      qs.set("organization_id", String(params.organization_id));
    }
    if (params?.contact_id !== undefined) {
      qs.set("contact_id", String(params.contact_id));
    }
    if (params?.deal_id !== undefined) {
      qs.set("deal_id", String(params.deal_id));
    }
    if (params?.follow_up && params.follow_up !== "all") {
      qs.set("follow_up", params.follow_up);
    }
    if (params?.q && params.q.trim()) {
      qs.set("q", params.q.trim());
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<Activity[]>(`/activities${suffix}`);
  },
  createActivity: (payload: {
    type: UserActivityType;
    contact_id?: number | null;
    deal_id?: number | null;
    description: string;
    occurred_at?: string | null;
    follow_up_date?: string | null;
    is_done?: boolean;
  }) =>
    apiRequest<Activity>("/activities", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateActivity: (
    id: number,
    payload: {
      type?: UserActivityType;
      contact_id?: number | null;
      deal_id?: number | null;
      description?: string;
      occurred_at?: string | null;
      follow_up_date?: string | null;
      is_done?: boolean;
    }
  ) =>
    apiRequest<Activity>(`/activities/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteActivity: (id: number) =>
    apiRequest<void>(`/activities/${id}`, { method: "DELETE" }),
};
