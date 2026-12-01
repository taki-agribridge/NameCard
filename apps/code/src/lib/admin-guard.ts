import { notFound, redirect } from "next/navigation";
import { getUserClaims } from "@/lib/supabase/claims";
import { createClient } from "@/lib/supabase/server";

// 管理画面・管理系 Server Actions の共通ガード（docs/06 §3）
export async function requireAdmin() {
  const supabase = await createClient();

  const user = await getUserClaims(supabase);
  if (!user) redirect("/login");
  if (user.aal !== "aal2") redirect("/mfa/verify");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  // member には管理画面の存在を隠す
  if (profile?.role !== "admin") notFound();

  return { userId: user.id, email: user.email };
}
