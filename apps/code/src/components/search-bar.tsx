"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { TopProgress } from "@/components/top-progress";
import { listHref, SORT_KEYS, type ListParams, type SortKey } from "@/lib/list-params";
import type { Tag } from "@/lib/types";

const SORT_LABELS: Record<SortKey, string> = {
  name_kana: "ふりがな順",
  company: "会社名順",
  created_at: "登録日順",
};

export function SearchBar({ params, tags }: { params: ListParams; tags: Tag[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // 検索・絞り込み・並び替えは同じ画面のまま中身だけ入れ替わるので、待つ間は上端にバーを出す
  const go = (href: string) => startTransition(() => router.push(href));

  return (
    <div className="flex flex-wrap items-center gap-2">
      {pending && <TopProgress />}
      <form
        className="min-w-0 flex-1 sm:max-w-xs"
        action={(formData) => {
          const q = String(formData.get("q") ?? "").trim();
          go(listHref(params, { q: q || null, page: 1 }));
        }}
      >
        <input
          type="search"
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="氏名・会社名・メモで検索"
          className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus:border-accent"
        />
      </form>

      <select
        value={params.tag ?? ""}
        onChange={(e) => go(listHref(params, { tag: e.target.value || null, page: 1 }))}
        className="h-10 rounded-lg border border-line bg-white px-2 text-sm text-sub outline-none focus:border-accent"
        aria-label="タグで絞り込み"
      >
        <option value="">すべてのタグ</option>
        {tags.map((tag) => (
          <option key={tag.id} value={tag.id}>
            {tag.name}
          </option>
        ))}
      </select>

      <select
        value={`${params.sort}:${params.order}`}
        onChange={(e) => {
          const [sort, order] = e.target.value.split(":") as [SortKey, "asc" | "desc"];
          go(listHref(params, { sort, order, page: 1 }));
        }}
        className="h-10 rounded-lg border border-line bg-white px-2 text-sm text-sub outline-none focus:border-accent sm:hidden"
        aria-label="並び替え"
      >
        {SORT_KEYS.flatMap((key) => [
          <option key={`${key}:asc`} value={`${key}:asc`}>
            {SORT_LABELS[key]}（昇順）
          </option>,
          <option key={`${key}:desc`} value={`${key}:desc`}>
            {SORT_LABELS[key]}（降順）
          </option>,
        ])}
      </select>
    </div>
  );
}
