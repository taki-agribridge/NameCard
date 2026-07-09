import { describe, expect, it } from "vitest";
import { hasOtherAdmin, resolveUserStatus } from "@/lib/admin-users";
import type { Role } from "@/lib/types";

const now = new Date("2026-07-09T12:00:00+09:00");

describe("resolveUserStatus", () => {
  it("banned_until が未来なら無効", () => {
    expect(resolveUserStatus("2126-01-01T00:00:00Z", "2026-07-01T00:00:00Z", now)).toBe("banned");
    expect(resolveUserStatus("2126-01-01T00:00:00Z", null, now)).toBe("banned");
  });

  it("未ログインなら招待中", () => {
    expect(resolveUserStatus(null, null, now)).toBe("invited");
    // ban 期限切れでも未ログインなら招待中
    expect(resolveUserStatus("2026-01-01T00:00:00Z", null, now)).toBe("invited");
  });

  it("ログイン済みかつ ban なしなら有効", () => {
    expect(resolveUserStatus(null, "2026-07-01T00:00:00Z", now)).toBe("active");
    expect(resolveUserStatus("2026-01-01T00:00:00Z", "2026-07-01T00:00:00Z", now)).toBe("active");
  });
});

describe("hasOtherAdmin", () => {
  const profiles: { id: string; role: Role }[] = [
    { id: "u1", role: "admin" },
    { id: "u2", role: "member" },
    { id: "u3", role: "admin" },
  ];

  it("対象以外に admin がいれば true", () => {
    expect(hasOtherAdmin(profiles, "u1")).toBe(true);
  });

  it("最後の admin を除外すると false", () => {
    expect(hasOtherAdmin([{ id: "u1", role: "admin" }], "u1")).toBe(false);
    expect(
      hasOtherAdmin(
        [
          { id: "u1", role: "admin" },
          { id: "u2", role: "member" },
        ],
        "u1",
      ),
    ).toBe(false);
  });
});
