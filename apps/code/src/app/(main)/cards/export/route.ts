import type { NextRequest } from "next/server";
import { cardListQuery, toCardListItems } from "@/lib/card-query";
import { buildCardsCsv, csvFileName } from "@/lib/csv";
import { parseListParams } from "@/lib/list-params";
import { getUserClaims } from "@/lib/supabase/claims";
import { createClient } from "@/lib/supabase/server";
import type { CardListItem } from "@/lib/types";

// 名刺の CSV 出力。一覧の検索条件（q / tag / sort / order）に合う全件、
// または ids（カンマ区切り、最大 100 件）で指定した名刺を出す
const BATCH = 1000;
const MAX_ROWS = 10_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const user = await getUserClaims(supabase);
  // proxy と RLS でも止まるが、ここでも 2段階認証済みであることを確かめる
  if (!user || user.aal !== "aal2") {
    return new Response("権限がありません", { status: 401 });
  }

  const search = Object.fromEntries(request.nextUrl.searchParams);
  const params = parseListParams(search);

  const ids = (search.ids ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (ids.length > 100 || ids.some((id) => !UUID.test(id))) {
    return new Response("出力する名刺の指定が正しくありません", { status: 400 });
  }

  const cards: CardListItem[] = [];
  for (let from = 0; from < MAX_ROWS; from += BATCH) {
    let query = cardListQuery(supabase, params);
    if (ids.length > 0) query = query.in("id", ids);
    const { data, error } = await query.range(from, from + BATCH - 1);
    if (error) return new Response("名刺の取得に失敗しました", { status: 500 });
    cards.push(...toCardListItems(data));
    if (!data || data.length < BATCH) break;
  }

  const fileName = csvFileName();
  return new Response(buildCardsCsv(cards), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cards.csv"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Cache-Control": "no-store",
    },
  });
}
