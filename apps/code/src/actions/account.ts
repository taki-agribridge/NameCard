"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { updateUserSchema } from "@/lib/validation";

export type AccountFormState = { error?: string; success?: string } | null;

export async function updateDisplayName(
  _prev: AccountFormState,
  formData: FormData,
): Promise<AccountFormState> {
  const parsed = updateUserSchema.shape.displayName.safeParse(formData.get("displayName"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "表示名を入力してください" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data })
    .eq("id", user.id);
  if (error) return { error: "表示名を変更できませんでした" };

  revalidatePath("/", "layout");
  return { success: "表示名を変更しました" };
}

export async function changePassword(
  _prev: AccountFormState,
  formData: FormData,
): Promise<AccountFormState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: "パスワードは8文字以上にしてください" };
  if (password !== confirm) return { error: "確認用パスワードが一致しません" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return {
      error: error.code === "same_password"
        ? "現在と同じパスワードは設定できません"
        : "パスワードを変更できませんでした",
    };
  }
  return { success: "パスワードを変更しました" };
}
