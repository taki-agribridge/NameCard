import "server-only";

import { toSearchPattern, type ListParams } from "@/lib/list-params";
import type { createClient } from "@/lib/supabase/server";
import type { Card, CardListItem, Tag } from "@/lib/types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

type CardRow = Card & {
  card_tags: { tags: Tag | null }[] | null;
  profiles: { display_name: string } | null;
};

// 一覧・CSV 出力で共通の検索条件（キーワード・タグ・並び順）を組み立てる
export function cardListQuery(
  supabase: Supabase,
  params: Pick<ListParams, "q" | "tag" | "sort" | "order">,
  options: { count?: boolean } = {},
) {
  // タグ絞り込み時は同一リレーションを別名で inner join し、表示用タグとは分離する
  const select = params.tag
    ? "*, filter_tags:card_tags!inner(tag_id), card_tags(tags(id, name)), profiles(display_name)"
    : "*, card_tags(tags(id, name)), profiles(display_name)";

  let query = supabase
    .from("cards")
    .select(select, options.count ? { count: "exact" } : undefined);

  if (params.tag) query = query.eq("filter_tags.tag_id", params.tag);
  if (params.q) {
    const pattern = toSearchPattern(params.q);
    query = query.or(
      `name.ilike.${pattern},name_kana.ilike.${pattern},company.ilike.${pattern},memo.ilike.${pattern}`,
    );
  }

  return query
    .order(params.sort, { ascending: params.order === "asc", nullsFirst: false })
    .order("created_at", { ascending: false })
    .order("id");
}

export function toCardListItems(data: unknown): CardListItem[] {
  return ((data ?? []) as CardRow[]).map(({ card_tags, profiles, ...row }) => ({
    ...row,
    tags: (card_tags ?? []).map((ct) => ct.tags).filter((t): t is Tag => t !== null),
    created_by_name: profiles?.display_name ?? null,
  }));
}
