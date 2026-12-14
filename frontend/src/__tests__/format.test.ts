import { describe, expect, it } from "vitest";
import {
  calcExpectedRevenue,
  findDuplicateContactEmail,
  findDuplicateOrganization,
  formatCurrency,
  getSafeExternalUrl,
  isDueTodayDate,
  isOpenDealOverdue,
  isOverdueDate,
} from "../utils/format";
import type { Contact, Organization } from "../types/crm";

describe("format and date helpers", () => {
  it("formats whole US dollars with currency symbol", () => {
    expect(formatCurrency(0)).toBe("$0");
    expect(formatCurrency(252000)).toBe("$252,000");
    expect(formatCurrency(1250000)).toBe("$1,250,000");
  });

  it("calculates expected revenue rounded to whole dollars", () => {
    expect(calcExpectedRevenue(20000, 25)).toBe(5000);
    expect(calcExpectedRevenue(14000, 60)).toBe(8400);
    expect(calcExpectedRevenue(100, 33)).toBe(33);
    expect(calcExpectedRevenue(50, 25)).toBe(13);
  });

  it("evaluates overdue strictly before today (< today)", () => {
    const today = "2026-12-11";
    expect(isOverdueDate("2026-12-10", today)).toBe(true);
    expect(isOverdueDate("2026-12-11", today)).toBe(false);
    expect(isOverdueDate("2026-12-12", today)).toBe(false);
    expect(isOverdueDate(null, today)).toBe(false);

    expect(isDueTodayDate("2026-12-11", today)).toBe(true);
    expect(isDueTodayDate("2026-12-10", today)).toBe(false);

    expect(isOpenDealOverdue("Proposal", "2026-12-10", today)).toBe(true);
    expect(isOpenDealOverdue("Proposal", "2026-12-11", today)).toBe(false);
    expect(isOpenDealOverdue("Proposal", null, today)).toBe(false);
    expect(isOpenDealOverdue("Won", "2026-12-01", today)).toBe(false);
    expect(isOpenDealOverdue("Lost", "2026-12-01", today)).toBe(false);
  });

  it("detects trimmed case-insensitive duplicate organization names and contact emails", () => {
    const orgs: Organization[] = [
      {
        id: 1,
        name: "Northstar Logistics",
        website: null,
        industry: "Logistics",
        notes: null,
        created_at: "",
        updated_at: "",
        contact_count: 0,
        deal_count: 0,
        open_deal_count: 0,
        open_deal_value: 0,
      },
    ];
    expect(findDuplicateOrganization(orgs, "  northstar logistics ")?.id).toBe(
      1,
    );
    expect(
      findDuplicateOrganization(orgs, "Northstar Logistics", 1),
    ).toBeUndefined();
    expect(findDuplicateOrganization(orgs, "Other Co")).toBeUndefined();

    const contacts: Contact[] = [
      {
        id: 5,
        name: "Elena Vasquez",
        email: "Elena@Northstar.example",
        phone: null,
        job_title: null,
        organization_id: 1,
        organization_name: "Northstar Logistics",
        status: "customer",
        deal_count: 1,
        created_at: "",
        updated_at: "",
      },
    ];
    expect(
      findDuplicateContactEmail(contacts, "  elena@northstar.example ")?.id,
    ).toBe(5);
    expect(
      findDuplicateContactEmail(contacts, "elena@northstar.example", 5),
    ).toBeUndefined();
    expect(findDuplicateContactEmail(contacts, "   ")).toBeUndefined();
  });

  it("allows only http:// and https:// external URLs", () => {
    expect(getSafeExternalUrl("https://example.com/path")).toBe(
      "https://example.com/path",
    );
    expect(getSafeExternalUrl("http://example.com")).toBe(
      "http://example.com/",
    );
    expect(getSafeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeExternalUrl("data:text/html,<h1>x</h1>")).toBeNull();
    expect(getSafeExternalUrl("example.com")).toBeNull();
    expect(getSafeExternalUrl("   ")).toBeNull();
  });
});
