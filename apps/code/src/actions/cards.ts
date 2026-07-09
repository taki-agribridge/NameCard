"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type BulkDeleteResult = { deletedCount: number } | { error: string };

// 一括削除（docs/03 §4.3）
export async function deleteCards(ids: string[]): Promise<BulkDeleteResult> {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 100) {
    return { error: "削除対象が不正です" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "権限がありません" };

  // 削除前に画像パスを確保（削除後は取得できない）
  const { data: rows, error: selectError } = await supabase
    .from("cards")
    .select("id, image_path")
    .in("id", ids);
  if (selectError || !rows) return { error: "削除に失敗しました" };

  const { error: deleteError } = await supabase.from("cards").delete().in("id", ids);
  if (deleteError) return { error: "削除に失敗しました" };

  const paths = rows.map((r) => r.image_path).filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    // 画像削除の失敗は名刺削除の成功を妨げない（孤児画像は許容）
    await supabase.storage.from("card-images").remove(paths);
  }

  revalidatePath("/");
  return { deletedCount: rows.length };
}
