"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getUserClaims } from "@/lib/supabase/claims";
import { createClient } from "@/lib/supabase/server";
import type { DuplicateCandidate } from "@/lib/types";
import { BULK_MAX, cardSchema, fieldErrors, type CardInput } from "@/lib/validation";

type Supabase = Awaited<ReturnType<typeof createClient>>;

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
  supabase: Supabase,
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

// タグ名を upsert して ID を返す（docs/03 §4.4）
async function resolveTagIds(supabase: Supabase, tags: string[]): Promise<string[]> {
  if (tags.length === 0) return [];
  const names = [...new Set(tags)];

  await supabase
    .from("tags")
    .upsert(names.map((name) => ({ name })), { onConflict: "name", ignoreDuplicates: true });

  const { data: tagRows } = await supabase.from("tags").select("id").in("name", names);
  return (tagRows ?? []).map((t) => t.id);
}

async function linkTags(supabase: Supabase, cardId: string, tagIds: string[]): Promise<void> {
  if (tagIds.length === 0) return;
  await supabase.from("card_tags").insert(tagIds.map((tagId) => ({ card_id: cardId, tag_id: tagId })));
}

// タグ upsert + card_tags 紐付け（docs/03 §4.4）
async function attachTags(supabase: Supabase, cardId: string, tags: string[]): Promise<void> {
  await linkTags(supabase, cardId, await resolveTagIds(supabase, tags));
}

// 1 件の名刺を保存する（単票登録・一括登録で共通）。重複チェックは force でなければ行う。
// tagIds を渡すとタグの解決を省く（一括登録では全件共通のタグを 1 回だけ解決する）
async function insertCard(
  supabase: Supabase,
  userId: string,
  input: CardInput,
  imagePath: string | null,
  force: boolean,
  tagIds?: string[],
): Promise<{ id: string } | { duplicates: DuplicateCandidate[] } | { error: string }> {
  if (!force) {
    const duplicates = await findDuplicates(supabase, input);
    if (duplicates === null) return { error: "保存に失敗しました" };
    if (duplicates.length > 0) return { duplicates };
  }

  const { tags, ...fields } = input;
  const { data: card, error: insertError } = await supabase
    .from("cards")
    .insert({ ...fields, image_path: imagePath, created_by: userId })
    .select("id")
    .single();
  if (insertError || !card) return { error: "保存に失敗しました" };

  // 本体は保存済みのためタグ紐付け失敗でも登録は成立させる（編集で再付与可能）
  if (tagIds) await linkTags(supabase, card.id, tagIds);
  else await attachTags(supabase, card.id, tags);
  return { id: card.id };
}

// 名刺登録（docs/03 §4.3）
export async function createCard(formData: FormData): Promise<CreateCardResult> {
  const parsed = parseCardForm(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const user = await getUserClaims(supabase);
  if (!user) return { error: "権限がありません" };

  const imagePath = formData.get("image_path");
  const result = await insertCard(
    supabase,
    user.id,
    parsed.data,
    typeof imagePath === "string" && imagePath !== "" ? imagePath : null,
    formData.get("force") === "true",
  );
  if (!("id" in result)) return result;

  revalidatePath("/");
  redirect(`/cards/${result.id}`);
}

export type BulkCardItem = {
  key: string;
  values: Record<string, string>;
  imagePath: string | null;
  force: boolean;
};

export type BulkCardItemResult =
  | { key: string; status: "created"; id: string }
  | { key: string; status: "duplicates"; duplicates: DuplicateCandidate[] }
  | { key: string; status: "invalid"; fieldErrors: Record<string, string> }
  | { key: string; status: "error"; error: string };

// 一括登録（docs/08）: 受領日・タグは全件共通。1 件ずつ検証・重複チェックし、結果を件ごとに返す
export async function createCardsBulk(
  items: BulkCardItem[],
  common: { received_at: string; tags: string[] },
): Promise<{ results: BulkCardItemResult[] } | { error: string }> {
  if (!Array.isArray(items) || items.length < 1 || items.length > BULK_MAX) {
    return { error: `一度に登録できるのは ${BULK_MAX} 件までです` };
  }

  const supabase = await createClient();
  const user = await getUserClaims(supabase);
  if (!user) return { error: "権限がありません" };

  const results: BulkCardItemResult[] = [];
  // 共通タグの ID は最初に保存する名刺のときに 1 回だけ解決する
  let tagIds: string[] | null = null;
  // 重複チェックが同じバッチ内の他の名刺も見られるよう、1 件ずつ順に保存する
  for (const item of items) {
    const parsed = cardSchema.safeParse({
      ...item.values,
      received_at: common.received_at,
      memo: item.values.memo ?? null,
      tags: common.tags,
    });
    if (!parsed.success) {
      results.push({ key: item.key, status: "invalid", fieldErrors: fieldErrors(parsed.error) });
      continue;
    }
    const imagePath =
      typeof item.imagePath === "string" && /^[0-9a-f-]{36}\.(jpg|png|webp|heic)$/.test(item.imagePath)
        ? item.imagePath
        : null;
    tagIds ??= await resolveTagIds(supabase, parsed.data.tags);
    const result = await insertCard(
      supabase,
      user.id,
      parsed.data,
      imagePath,
      item.force === true,
      tagIds,
    );
    if ("id" in result) results.push({ key: item.key, status: "created", id: result.id });
    else if ("duplicates" in result)
      results.push({ key: item.key, status: "duplicates", duplicates: result.duplicates });
    else results.push({ key: item.key, status: "error", error: result.error });
  }

  if (results.some((r) => r.status === "created")) revalidatePath("/");
  return { results };
}

// 名刺更新（docs/03 §4.3）: card_tags は delete-insert で洗い替え。重複チェックは登録時のみ
export async function updateCard(id: string, formData: FormData): Promise<CreateCardResult> {
  const parsed = parseCardForm(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const user = await getUserClaims(supabase);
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
  const user = await getUserClaims(supabase);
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
  const user = await getUserClaims(supabase);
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
