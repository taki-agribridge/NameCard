import type { AdminUserRow, Role } from "@/lib/types";

// 状態判定（docs/06 §5）: banned_until が未来 → 無効 / last_sign_in_at なし → 招待中 / それ以外 → 有効
export function resolveUserStatus(
  bannedUntil: string | null | undefined,
  lastSignInAt: string | null | undefined,
  now: Date = new Date(),
): AdminUserRow["status"] {
  if (bannedUntil && new Date(bannedUntil) > now) return "banned";
  if (!lastSignInAt) return "invited";
  return "active";
}

// 最後の admin 保護（docs/06 §4）: 対象を除いて admin が 1 人以上残るか
export function hasOtherAdmin(
  profiles: { id: string; role: Role }[],
  excludeId: string,
): boolean {
  return profiles.some((p) => p.role === "admin" && p.id !== excludeId);
}
