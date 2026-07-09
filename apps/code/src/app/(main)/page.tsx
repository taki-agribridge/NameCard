import { CardList } from "@/components/card-list";
import { Pagination } from "@/components/pagination";
import { SearchBar } from "@/components/search-bar";
import {
  PAGE_SIZE,
  parseListParams,
  toSearchPattern,
  totalPages,
} from "@/lib/list-params";
import { createClient } from "@/lib/supabase/server";
import type { Card, CardListItem, Tag } from "@/lib/types";

type CardRow = Card & {
  card_tags: { tags: Tag | null }[] | null;
  profiles: { display_name: string } | null;
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseListParams(await searchParams);
  const supabase = await createClient();

  const { data: tags } = await supabase.from("tags").select("id, name").order("name");

  // タグ絞り込み時は同一リレーションを別名で inner join し、表示用タグとは分離する
  const select = params.tag
    ? "*, filter_tags:card_tags!inner(tag_id), card_tags(tags(id, name)), profiles(display_name)"
    : "*, card_tags(tags(id, name)), profiles(display_name)";

  let query = supabase.from("cards").select(select, { count: "exact" });

  if (params.tag) query = query.eq("filter_tags.tag_id", params.tag);
  if (params.q) {
    const pattern = toSearchPattern(params.q);
    query = query.or(
      `name.ilike.${pattern},name_kana.ilike.${pattern},company.ilike.${pattern},memo.ilike.${pattern}`,
    );
  }

  const from = (params.page - 1) * PAGE_SIZE;
  const { data, count, error } = await query
    .order(params.sort, { ascending: params.order === "asc", nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  const items: CardListItem[] = ((data ?? []) as unknown as CardRow[]).map((row) => ({
    ...row,
    tags: (row.card_tags ?? []).map((ct) => ct.tags).filter((t): t is Tag => t !== null),
    created_by_name: row.profiles?.display_name ?? null,
  }));

  const total = count ?? 0;

  return (
    <main className="flex flex-col gap-4 pb-24">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-black text-primary">名刺一覧</h1>
        <span className="text-sm text-muted">全 {total} 件</span>
      </div>
      <SearchBar params={params} tags={tags ?? []} />
      {error ? (
        <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">
          名刺の取得に失敗しました。再読み込みしてください。
        </p>
      ) : (
        <>
          {/* ページ移動・条件変更で選択状態をリセットする */}
          <CardList
            key={JSON.stringify(params)}
            items={items}
            params={params}
          />
          <Pagination params={params} total={totalPages(total)} />
        </>
      )}
    </main>
  );
}
