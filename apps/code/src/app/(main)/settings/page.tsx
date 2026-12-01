import Link from "next/link";
import { redirect } from "next/navigation";
import { DisplayNameForm, PasswordForm } from "@/components/account-settings-forms";
import { getUserClaims } from "@/lib/supabase/claims";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "アカウント設定 | アグリブリッジ 名刺管理" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const user = await getUserClaims(supabase);
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .single();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h1 className="text-lg font-black text-primary">アカウント設定</h1>
      <p className="text-sm text-muted">{user.email}</p>
      <DisplayNameForm initialName={profile?.display_name ?? ""} />
      <PasswordForm />
      <Link href="/" className="text-sm text-muted underline hover:text-ink">
        一覧へ戻る
      </Link>
    </main>
  );
}
