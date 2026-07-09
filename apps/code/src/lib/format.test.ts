import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatRelative } from "@/lib/format";

describe("formatDate / formatDateTime", () => {
  it("Asia/Tokyo で整形する", () => {
    expect(formatDate("2026-07-09T00:30:00+09:00")).toBe("2026/07/09");
    // UTC 15:30 は東京では翌日
    expect(formatDate("2026-07-08T15:30:00Z")).toBe("2026/07/09");
    expect(formatDateTime("2026-07-09T09:05:00+09:00")).toBe("2026/07/09 09:05");
  });

  it("null・不正値は − を返す", () => {
    expect(formatDate(null)).toBe("−");
    expect(formatDate("invalid")).toBe("−");
    expect(formatDateTime(null)).toBe("−");
  });
});

describe("formatRelative", () => {
  const now = new Date("2026-07-09T12:00:00+09:00");

  it("経過時間に応じて表記を切り替える", () => {
    expect(formatRelative("2026-07-09T11:59:30+09:00", now)).toBe("たった今");
    expect(formatRelative("2026-07-09T11:55:00+09:00", now)).toBe("5分前");
    expect(formatRelative("2026-07-09T09:00:00+09:00", now)).toBe("3時間前");
    expect(formatRelative("2026-07-06T12:00:00+09:00", now)).toBe("3日前");
  });

  it("30日以上前と未来は日付表記にする", () => {
    expect(formatRelative("2026-05-01T00:00:00+09:00", now)).toBe("2026/05/01");
    expect(formatRelative("2026-08-01T00:00:00+09:00", now)).toBe("2026/08/01");
  });

  it("null は − を返す", () => {
    expect(formatRelative(null, now)).toBe("−");
  });
});
