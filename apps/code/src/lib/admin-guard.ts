import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// 管理画面・管理系 Server Actions の共通ガード（docs/06 §3）
export async function requireAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") redirect("/mfa/verify");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  // member には管理画面の存在を隠す
  if (profile?.role !== "admin") notFound();

  return { userId: user.id, email: user.email ?? "" };
}
