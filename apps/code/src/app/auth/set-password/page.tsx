import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { createClient } from "@/lib/supabase/server";
import { SetPasswordForm } from "./set-password-form";

// 招待受諾直後のパスワード設定（proxy 対象外のためここでセッションを確認する）
export default async function SetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <AuthCard title="パスワードの設定">
      <SetPasswordForm />
    </AuthCard>
  );
}
