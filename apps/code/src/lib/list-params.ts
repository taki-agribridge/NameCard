export const PAGE_SIZE = 20;

export const SORT_KEYS = ["name_kana", "company", "created_at"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type SortOrder = "asc" | "desc";

export type ListParams = {
  q: string | null;
  tag: string | null;
  sort: SortKey;
  order: SortOrder;
  page: number;
};

export function parseListParams(
  searchParams: Record<string, string | string[] | undefined>,
): ListParams {
  const get = (key: string) => {
    const v = searchParams[key];
    return typeof v === "string" ? v : undefined;
  };

  const q = (get("q") ?? "").trim() || null;
  const tag = get("tag") || null;

  const rawSort = get("sort");
  const sort = (SORT_KEYS as readonly string[]).includes(rawSort ?? "")
    ? (rawSort as SortKey)
    : "created_at";

  const order: SortOrder = get("order") === "asc" ? "asc" : "desc";

  const rawPage = Number(get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  return { q, tag, sort, order, page };
}

// PostgREST の or() 構文を壊す文字を除去し、ilike のワイルドカードをエスケープする
export function toSearchPattern(q: string): string {
  const cleaned = q.replace(/[,()]/g, " ").replace(/\s+/g, " ").trim();
  const escaped = cleaned.replace(/[\\%_]/g, (m) => `\\${m}`);
  return `%${escaped}%`;
}

export function listHref(params: ListParams, overrides: Partial<ListParams> = {}): string {
  const merged = { ...params, ...overrides };
  const sp = new URLSearchParams();
  if (merged.q) sp.set("q", merged.q);
  if (merged.tag) sp.set("tag", merged.tag);
  if (merged.sort !== "created_at" || merged.order !== "desc") {
    sp.set("sort", merged.sort);
    sp.set("order", merged.order);
  }
  if (merged.page > 1) sp.set("page", String(merged.page));
  const s = sp.toString();
  return s ? `/?${s}` : "/";
}

// 列ヘッダクリック時の次のソート状態（同列なら昇降トグル、別列なら自然な初期順）
export function nextSort(
  params: ListParams,
  key: SortKey,
): { sort: SortKey; order: SortOrder; page: number } {
  if (params.sort === key) {
    return { sort: key, order: params.order === "asc" ? "desc" : "asc", page: 1 };
  }
  return { sort: key, order: key === "created_at" ? "desc" : "asc", page: 1 };
}

export function totalPages(count: number): number {
  return Math.max(1, Math.ceil(count / PAGE_SIZE));
}

// ページ番号の表示ウィンドウ（省略は null で表現）
export function pageWindow(current: number, total: number): (number | null)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total]);
  for (let p = current - 1; p <= current + 1; p++) {
    if (p >= 1 && p <= total) pages.add(p);
  }
  const sorted = [...pages].sort((a, b) => a - b);
  const result: (number | null)[] = [];
  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) result.push(null);
    result.push(p);
    prev = p;
  }
  return result;
}
