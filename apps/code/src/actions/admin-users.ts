"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/admin-guard";
import { hasOtherAdmin } from "@/lib/admin-users";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Role } from "@/lib/types";
import { inviteUserSchema, updateUserSchema } from "@/lib/validation";

export type AdminActionResult = { success: string } | { error: string };

const GENERIC_ERROR = "操作に失敗しました。時間をおいて再試行してください";

// Supabase 標準メールは 1 時間に 2 通まで。上限到達はユーザーに理由を伝える
function mailErrorMessage(error: { code?: string } | null): string {
  if (error?.code === "over_email_send_rate_limit") {
    return "メール送信の上限に達しました（標準設定では1時間に2通まで）。1時間ほど待ってから再試行してください";
  }
  if (error?.code === "email_exists") {
    return "このメールアドレスは既に登録されています";
  }
  return GENERIC_ERROR;
}

// 招待メールのリンク検証後の着地先（/auth/confirm がセッションを確立する）
async function inviteRedirectTo(): Promise<string | undefined> {
  const origin = (await headers()).get("origin");
  return origin ? `${origin}/auth/confirm` : undefined;
}

// 招待（docs/06 §4）
export async function inviteUser(email: string, role: Role): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = inviteUserSchema.safeParse({ email, role });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "入力内容が正しくありません" };
  }

  const admin = createAdminClient();
  const normalized = parsed.data.email.toLowerCase();

  // 数十名規模のため 1 ページで全件取得できる前提（docs/06 §5）
  const { data: existing, error: listError } = await admin.auth.admin.listUsers({
    perPage: 100,
  });
  if (listError) {
    console.error("inviteUser listUsers failed:", listError);
    return { error: GENERIC_ERROR };
  }
  if (existing.users.some((u) => u.email?.toLowerCase() === normalized)) {
    return { error: "このメールアドレスは既に登録されています" };
  }

  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
    normalized,
    { redirectTo: await inviteRedirectTo() },
  );
  if (inviteError || !invited.user) {
    console.error("inviteUser invite failed:", inviteError);
    return { error: mailErrorMessage(inviteError) };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: invited.user.id,
    display_name: normalized.split("@")[0],
    role: parsed.data.role,
  });
  if (profileError) {
    console.error("inviteUser profile insert failed:", profileError);
    return { error: GENERIC_ERROR };
  }

  revalidatePath("/admin");
  return { success: "招待メールを送信しました" };
}

// 招待の再送（docs/06 §4）
export async function resendInvite(userId: string): Promise<AdminActionResult> {
  await requireAdmin();
  const admin = createAdminClient();

  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user?.email) {
    console.error("resendInvite getUserById failed:", error);
    return { error: GENERIC_ERROR };
  }
  if (data.user.last_sign_in_at) return { error: "このユーザーは既にログイン済みです" };

  const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(data.user.email, {
    redirectTo: await inviteRedirectTo(),
  });
  if (inviteError) {
    console.error("resendInvite failed:", inviteError);
    return { error: mailErrorMessage(inviteError) };
  }

  return { success: "招待メールを再送しました" };
}

// 表示名・ロール変更（docs/06 §4）
export async function updateUser(
  userId: string,
  displayName: string,
  role: Role,
): Promise<AdminActionResult> {
  const me = await requireAdmin();
  const parsed = updateUserSchema.safeParse({ displayName, role });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "入力内容が正しくありません" };
  }

  const admin = createAdminClient();

  if (parsed.data.role === "member") {
    if (userId === me.userId) return { error: "自分自身に対しては実行できません" };
    const { data: profiles, error } = await admin.from("profiles").select("id, role");
    if (error || !profiles) {
      console.error("updateUser profiles fetch failed:", error);
      return { error: GENERIC_ERROR };
    }
    if (!hasOtherAdmin(profiles, userId)) {
      return { error: "管理者が不在になるため変更できません" };
    }
  }

  const { error: updateError } = await admin
    .from("profiles")
    .update({ display_name: parsed.data.displayName, role: parsed.data.role })
    .eq("id", userId);
  if (updateError) {
    console.error("updateUser failed:", updateError);
    return { error: GENERIC_ERROR };
  }

  revalidatePath("/admin");
  return { success: "保存しました" };
}

// 無効化 / 再有効化（docs/06 §4）
export async function setUserActive(
  userId: string,
  active: boolean,
): Promise<AdminActionResult> {
  const me = await requireAdmin();
  if (userId === me.userId) return { error: "自分自身に対しては実行できません" };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, {
    ban_duration: active ? "none" : "876000h",
  });
  if (error) {
    console.error("setUserActive failed:", error);
    return { error: GENERIC_ERROR };
  }

  revalidatePath("/admin");
  return { success: active ? "再有効化しました" : "無効化しました" };
}

// 完全削除（docs/06 §4）: profiles は cascade、cards.created_by は set null、画像は残す
export async function deleteUser(
  userId: string,
  confirmEmail: string,
): Promise<AdminActionResult> {
  const me = await requireAdmin();
  if (userId === me.userId) return { error: "自分自身に対しては実行できません" };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user?.email) {
    console.error("deleteUser getUserById failed:", error);
    return { error: GENERIC_ERROR };
  }
  if (data.user.email.toLowerCase() !== confirmEmail.trim().toLowerCase()) {
    return { error: "メールアドレスが一致しません" };
  }

  const { data: profiles, error: profilesError } = await admin
    .from("profiles")
    .select("id, role");
  if (profilesError || !profiles) {
    console.error("deleteUser profiles fetch failed:", profilesError);
    return { error: GENERIC_ERROR };
  }
  const target = profiles.find((p) => p.id === userId);
  if (target?.role === "admin" && !hasOtherAdmin(profiles, userId)) {
    return { error: "管理者が不在になるため実行できません" };
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error("deleteUser failed:", deleteError);
    return { error: GENERIC_ERROR };
  }

  revalidatePath("/admin");
  return { success: "ユーザーを削除しました" };
}
