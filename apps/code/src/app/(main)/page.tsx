import { CardList } from "@/components/card-list";
import { ExportCsvLink } from "@/components/export-csv-link";
import { Pagination } from "@/components/pagination";
import { SearchBar } from "@/components/search-bar";
import { cardListQuery, toCardListItems } from "@/lib/card-query";
import { PAGE_SIZE, parseListParams, totalPages } from "@/lib/list-params";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseListParams(await searchParams);
  const supabase = await createClient();

  const from = (params.page - 1) * PAGE_SIZE;
  // タグ一覧と名刺一覧は互いに依存しないので並行して取る
  const [{ data: tags }, { data, count, error }] = await Promise.all([
    supabase.from("tags").select("id, name").order("name"),
    cardListQuery(supabase, params, { count: true }).range(from, from + PAGE_SIZE - 1),
  ]);

  const items = toCardListItems(data);
  const total = count ?? 0;

  return (
    <main className="flex flex-col gap-4 pb-24">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-black text-primary">名刺一覧</h1>
        <span className="text-sm text-muted">全 {total} 件</span>
        <div className="flex-1" />
        {total > 0 && <ExportCsvLink params={params} label={`CSV 出力（${total} 件）`} />}
      </div>
      <SearchBar params={params} tags={tags ?? []} />
      {error ? (
        <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">
          名刺の取得に失敗しました。再読み込みしてください。
        </p>
      ) : (
        <>
          {/* ページ移動・条件変更で選択状態をリセットする */}
          <CardList key={JSON.stringify(params)} items={items} params={params} />
          <Pagination params={params} total={totalPages(total)} />
        </>
      )}
    </main>
  );
}
