"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteCards } from "@/actions/cards";
import { ExportCsvLink } from "@/components/export-csv-link";
import { Spinner } from "@/components/spinner";
import { LinkPending, TopProgress } from "@/components/top-progress";
import { formatDate } from "@/lib/format";
import { listHref, nextSort, type ListParams, type SortKey } from "@/lib/list-params";
import type { CardListItem } from "@/lib/types";

function SortHeader({
  label,
  sortKey,
  params,
}: {
  label: string;
  sortKey: SortKey;
  params: ListParams;
}) {
  const active = params.sort === sortKey;
  return (
    <Link href={listHref(params, nextSort(params, sortKey))} className="hover:underline">
      {label}
      {active && <span aria-hidden> {params.order === "asc" ? "▲" : "▼"}</span>}
      <LinkPending />
    </Link>
  );
}

export function CardList({ items, params }: { items: CardListItem[]; params: ListParams }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );
  const [pending, startTransition] = useTransition();
  const [navigating, startNavigation] = useTransition();
  const open = (id: string) => startNavigation(() => router.push(`/cards/${id}`));

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = items.length > 0 && items.every((c) => selected.has(c.id));
  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(items.map((c) => c.id)));
  };

  const bulkDelete = () => {
    const ids = [...selected];
    if (!window.confirm(`選択した ${ids.length} 件の名刺を削除します。元に戻せません`)) return;
    startTransition(async () => {
      const result = await deleteCards(ids);
      if ("error" in result) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setSelected(new Set());
      setMessage({ type: "success", text: `${result.deletedCount} 件削除しました` });
      router.refresh();
    });
  };

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-white py-16 text-center text-sm text-muted">
        該当する名刺がありません
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {navigating && <TopProgress />}
      {message && (
        <p
          className={`rounded-lg px-4 py-3 text-sm ${
            message.type === "success"
              ? "bg-accent-light text-accent"
              : "bg-danger-light text-danger"
          }`}
        >
          {message.text}
        </p>
      )}

      {/* PC: テーブル表示 */}
      <div className="hidden overflow-hidden rounded-xl border border-line bg-white sm:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-accent-light text-left text-xs font-bold text-primary">
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="表示中の名刺をすべて選択"
                />
              </th>
              <th className="px-3 py-3">
                <SortHeader label="氏名" sortKey="name_kana" params={params} />
              </th>
              <th className="px-3 py-3">
                <SortHeader label="会社名" sortKey="company" params={params} />
              </th>
              <th className="px-3 py-3">役職</th>
              <th className="px-3 py-3">タグ</th>
              <th className="px-3 py-3">
                <SortHeader label="登録日" sortKey="created_at" params={params} />
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((card) => (
              <tr
                key={card.id}
                onClick={() => open(card.id)}
                onMouseEnter={() => router.prefetch(`/cards/${card.id}`)}
                className="cursor-pointer border-t border-line-light hover:bg-paper"
              >
                <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selected.has(card.id)}
                    onChange={() => toggle(card.id)}
                    aria-label={`${card.name} を選択`}
                  />
                </td>
                <td className="px-3 py-3">
                  <span className="font-bold text-ink">{card.name}</span>
                  {card.name_kana && (
                    <span className="ml-2 text-xs text-faint">{card.name_kana}</span>
                  )}
                </td>
                <td className="px-3 py-3 text-sub">{card.company}</td>
                <td className="px-3 py-3 text-sub">{card.title ?? "−"}</td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-1">
                    {card.tags.map((tag) => (
                      <span
                        key={tag.id}
                        className="rounded-full bg-accent-light px-2 py-0.5 text-xs text-accent"
                      >
                        {tag.name}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-3 py-3 text-sub tabular-nums">{formatDate(card.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* スマホ: カード表示 */}
      <div className="flex flex-col gap-2 sm:hidden">
        {items.map((card) => (
          <div
            key={card.id}
            className="flex items-start gap-3 rounded-xl border border-line bg-white p-4"
          >
            <input
              type="checkbox"
              checked={selected.has(card.id)}
              onChange={() => toggle(card.id)}
              className="mt-1"
              aria-label={`${card.name} を選択`}
            />
            <Link href={`/cards/${card.id}`} className="min-w-0 flex-1">
              <div className="font-bold text-ink">
                {card.name}
                {card.name_kana && (
                  <span className="ml-2 text-xs font-normal text-faint">{card.name_kana}</span>
                )}
              </div>
              <div className="mt-0.5 text-sm text-sub">
                {card.company}
                {card.title && <span className="ml-2 text-muted">{card.title}</span>}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                {card.tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="rounded-full bg-accent-light px-2 py-0.5 text-xs text-accent"
                  >
                    {tag.name}
                  </span>
                ))}
                <span className="ml-auto text-xs text-faint tabular-nums">
                  {formatDate(card.created_at)}
                </span>
              </div>
              <LinkPending />
            </Link>
          </div>
        ))}
      </div>

      {/* 一括操作バー */}
      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white px-4 py-3 shadow-[0_-4px_16px_rgba(0,40,50,0.08)]">
          <div className="mx-auto flex max-w-6xl items-center gap-4">
            <span className="text-sm font-bold text-ink">{selected.size} 件選択中</span>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="text-sm text-muted hover:text-ink"
            >
              選択解除
            </button>
            <div className="flex-1" />
            <ExportCsvLink params={params} ids={[...selected]} label="CSV 出力" variant="solid" />
            <button
              type="button"
              onClick={bulkDelete}
              disabled={pending}
              className="flex h-10 items-center gap-2 rounded-lg bg-danger px-5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {pending && <Spinner />}
              {pending ? "削除中..." : "削除"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
