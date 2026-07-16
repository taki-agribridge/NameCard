"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { DuplicateCandidate } from "@/lib/types";
import { cardSchema, fieldErrors, type CardInput } from "@/lib/validation";

export type CreateCardResult =
  | { fieldErrors: Record<string, string> }
  | { duplicates: DuplicateCandidate[] }
  | { error: string };

function parseCardForm(formData: FormData) {
  return cardSchema.safeParse({
    name: formData.get("name"),
    name_kana: formData.get("name_kana"),
    company: formData.get("company"),
    department: formData.get("department"),
    title: formData.get("title"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    phone_mobile: formData.get("phone_mobile"),
    address: formData.get("address"),
    received_at: formData.get("received_at"),
    memo: formData.get("memo"),
    tags: formData.getAll("tags").map(String),
  });
}

// ilike 用エスケープ（ワイルドカードなし = 大文字小文字を無視した完全一致）
const escapeExact = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

type DuplicateRow = Omit<DuplicateCandidate, "created_by_name"> & {
  profiles: { display_name: string } | null;
};

// 重複チェック（docs/03 §4.4）: email の lower 一致 or 氏名+会社名の完全一致
async function findDuplicates(
  supabase: Awaited<ReturnType<typeof createClient>>,
  input: CardInput,
): Promise<DuplicateCandidate[] | null> {
  const select = "id, name, company, title, created_at, profiles(display_name)";
  const found = new Map<string, DuplicateRow>();

  if (input.email) {
    const { data, error } = await supabase
      .from("cards")
      .select(select)
      .ilike("email", escapeExact(input.email))
      .limit(5);
    if (error) return null;
    for (const row of (data ?? []) as unknown as DuplicateRow[]) found.set(row.id, row);
  }

  const { data, error } = await supabase
    .from("cards")
    .select(select)
    .eq("name", input.name)
    .eq("company", input.company)
    .limit(5);
  if (error) return null;
  for (const row of (data ?? []) as unknown as DuplicateRow[]) found.set(row.id, row);

  return [...found.values()].slice(0, 5).map(({ profiles, ...row }) => ({
    ...row,
    created_by_name: profiles?.display_name ?? null,
  }));
}

// タグ upsert + card_tags 紐付け（docs/03 §4.4）
async function attachTags(
  supabase: Awaited<ReturnType<typeof createClient>>,
  cardId: string,
  tags: string[],
): Promise<void> {
  if (tags.length === 0) return;
  const names = [...new Set(tags)];

  await supabase
    .from("tags")
    .upsert(names.map((name) => ({ name })), { onConflict: "name", ignoreDuplicates: true });

  const { data: tagRows } = await supabase.from("tags").select("id").in("name", names);
  if (!tagRows || tagRows.length === 0) return;

  await supabase
    .from("card_tags")
    .insert(tagRows.map((t) => ({ card_id: cardId, tag_id: t.id })));
}

// 名刺登録（docs/03 §4.3）
export async function createCard(formData: FormData): Promise<CreateCardResult> {
  const parsed = parseCardForm(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "権限がありません" };

  if (formData.get("force") !== "true") {
    const duplicates = await findDuplicates(supabase, parsed.data);
    if (duplicates === null) return { error: "保存に失敗しました" };
    if (duplicates.length > 0) return { duplicates };
  }

  const { tags, ...fields } = parsed.data;
  const imagePath = formData.get("image_path");
  const { data: card, error: insertError } = await supabase
    .from("cards")
    .insert({
      ...fields,
      image_path: typeof imagePath === "string" && imagePath !== "" ? imagePath : null,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (insertError || !card) return { error: "保存に失敗しました" };

  // 本体は保存済みのためタグ紐付け失敗でも登録は成立させる（編集で再付与可能）
  await attachTags(supabase, card.id, tags);

  revalidatePath("/");
  redirect(`/cards/${card.id}`);
}

// 名刺更新（docs/03 §4.3）: card_tags は delete-insert で洗い替え。重複チェックは登録時のみ
export async function updateCard(id: string, formData: FormData): Promise<CreateCardResult> {
  const parsed = parseCardForm(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "権限がありません" };

  const { tags, ...fields } = parsed.data;
  const { error: updateError } = await supabase.from("cards").update(fields).eq("id", id);
  if (updateError) return { error: "保存に失敗しました" };

  const { error: clearError } = await supabase.from("card_tags").delete().eq("card_id", id);
  if (!clearError) await attachTags(supabase, id, tags);

  revalidatePath("/");
  revalidatePath(`/cards/${id}`);
  redirect(`/cards/${id}`);
}

// 名刺削除（docs/03 §4.3）
export async function deleteCard(id: string): Promise<{ error: string } | never> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "権限がありません" };

  const { data: row, error: selectError } = await supabase
    .from("cards")
    .select("image_path")
    .eq("id", id)
    .single();
  if (selectError || !row) return { error: "削除に失敗しました" };

  const { error: deleteError } = await supabase.from("cards").delete().eq("id", id);
  if (deleteError) return { error: "削除に失敗しました" };

  if (row.image_path) {
    // 画像削除の失敗は名刺削除の成功を妨げない（孤児画像は許容）
    await supabase.storage.from("card-images").remove([row.image_path]);
  }

  revalidatePath("/");
  redirect("/");
}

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
