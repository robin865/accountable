import type { Contact, DealStage, Organization } from "../types/crm";

export const DEAL_STAGES: DealStage[] = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
];

export const OPEN_STAGES: DealStage[] = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
];

export const STAGE_DEFAULT_PROBABILITY: Record<DealStage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
};

export const STAGE_COLORS: Record<DealStage, { bg: string; text: string }> = {
  New: { bg: "var(--color-primary)", text: "var(--color-on-brand)" },
  Qualified: { bg: "var(--color-secondary)", text: "var(--color-on-brand)" },
  Proposal: { bg: "var(--color-tertiary)", text: "var(--color-on-brand)" },
  Negotiation: { bg: "var(--color-info)", text: "var(--color-on-dark)" },
  Won: { bg: "var(--color-stage-won)", text: "var(--color-on-dark)" },
  Lost: { bg: "var(--color-alert)", text: "var(--color-on-dark)" },
};

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatCurrency(amount: number): string {
  return usdFormatter.format(Math.round(amount));
}

export function calcExpectedRevenue(
  value: number,
  probability: number,
): number {
  return Math.round((value * probability) / 100);
}

export function localTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isOverdueDate(
  dateStr: string | null | undefined,
  today: string = localTodayIso(),
): boolean {
  if (!dateStr) return false;
  return dateStr < today;
}

export function isDueTodayDate(
  dateStr: string | null | undefined,
  today: string = localTodayIso(),
): boolean {
  if (!dateStr) return false;
  return dateStr === today;
}

export function isOpenDealOverdue(
  stage: DealStage,
  closeDate: string | null | undefined,
  today: string = localTodayIso(),
): boolean {
  if (!OPEN_STAGES.includes(stage)) return false;
  return isOverdueDate(closeDate, today);
}

export function formatTimestamp(
  iso: string,
  today: string = localTodayIso(),
): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const datePart = localTodayIso(dt);
  if (datePart === today) {
    return dt.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }
  return dt.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
}

export function findDuplicateOrganization(
  organizations: Organization[],
  name: string,
  excludeId?: number,
): Organization | undefined {
  const target = name.trim().toLowerCase();
  if (!target) return undefined;
  return organizations.find(
    (o) => o.id !== excludeId && o.name.trim().toLowerCase() === target,
  );
}

export function findDuplicateContactEmail(
  contacts: Contact[],
  email: string,
  excludeId?: number,
): Contact | undefined {
  const target = email.trim().toLowerCase();
  if (!target) return undefined;
  return contacts.find(
    (c) =>
      c.id !== excludeId && c.email && c.email.trim().toLowerCase() === target,
  );
}

export function getSafeExternalUrl(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function toDatetimeLocalValue(iso?: string | null): string {
  const dt = iso ? new Date(iso) : new Date();
  if (Number.isNaN(dt.getTime())) return "";
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  const hh = String(dt.getHours()).padStart(2, "0");
  const mm = String(dt.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function fromDatetimeLocalValue(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) return null;
  const dt = new Date(trimmed);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString().replace(/\.\d{3}Z$/, "Z");
}
