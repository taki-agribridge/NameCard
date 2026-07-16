import { UserTable } from "@/components/admin/user-table";
import { requireAdmin } from "@/lib/admin-guard";
import { resolveUserStatus } from "@/lib/admin-users";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AdminUserRow, Role } from "@/lib/types";

export default async function AdminUsersPage() {
  const me = await requireAdmin();
  const admin = createAdminClient();

  const [{ data: usersData, error: usersError }, { data: profiles, error: profilesError }] =
    await Promise.all([
      // 数十名規模のため 1 ページで全件取得できる前提（docs/06 §5）
      admin.auth.admin.listUsers({ perPage: 100 }),
      admin.from("profiles").select("id, display_name, role"),
    ]);

  // listUsers のレスポンスには factors が含まれないため、MFA 登録状況は個別に取得する
  const mfaByUserId = new Map<string, boolean>();
  if (usersData) {
    await Promise.all(
      usersData.users.map(async (user) => {
        const { data } = await admin.auth.admin.mfa.listFactors({ userId: user.id });
        mfaByUserId.set(
          user.id,
          (data?.factors ?? []).some((f) => f.status === "verified"),
        );
      }),
    );
  }

  if (usersError || profilesError || !usersData || !profiles) {
    return (
      <main className="flex flex-col gap-4">
        <h1 className="text-lg font-black text-primary">ユーザー管理</h1>
        <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">
          ユーザー情報の取得に失敗しました。再読み込みしてください。
        </p>
      </main>
    );
  }

  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const rows: AdminUserRow[] = usersData.users
    .map((user) => {
      const profile = profileById.get(user.id);
      const bannedUntil = (user as { banned_until?: string | null }).banned_until ?? null;
      return {
        id: user.id,
        email: user.email ?? "",
        displayName: profile?.display_name ?? user.email?.split("@")[0] ?? "",
        role: (profile?.role ?? "member") as Role,
        status: resolveUserStatus(bannedUntil, user.last_sign_in_at ?? null),
        mfaEnrolled: mfaByUserId.get(user.id) ?? false,
        lastSignInAt: user.last_sign_in_at ?? null,
        isSelf: user.id === me.userId,
      };
    })
    .sort((a, b) => a.email.localeCompare(b.email));

  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-lg font-black text-primary">ユーザー管理</h1>
      <UserTable rows={rows} />
    </main>
  );
}
