"use client";

import { useState } from "react";
import { csvFileName } from "@/lib/csv";
import type { ListParams } from "@/lib/list-params";
import { Spinner } from "@/components/spinner";

function exportUrl(params: ListParams, ids?: string[]): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.tag) sp.set("tag", params.tag);
  sp.set("sort", params.sort);
  sp.set("order", params.order);
  if (ids && ids.length > 0) sp.set("ids", ids.join(","));
  return `/cards/export?${sp.toString()}`;
}

// 件数が多いと数秒かかるため、ダウンロードが終わるまで「出力中」を出す
export function ExportCsvLink({
  params,
  ids,
  label,
  variant = "outline",
}: {
  params: ListParams;
  ids?: string[];
  label: string;
  variant?: "outline" | "solid";
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(exportUrl(params, ids));
      // ログインが切れているとログイン画面へ転送される。その HTML を CSV として保存しない
      if (!res.ok || !res.headers.get("content-type")?.startsWith("text/csv")) {
        if (res.redirected) {
          window.location.assign(res.url);
          return;
        }
        throw new Error(await res.text());
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = csvFileName();
      a.click();
      // すぐに解放するとダウンロードが始まらないブラウザがあるため、少し待つ
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      const truncated = res.headers.get("x-cards-truncated");
      if (truncated && truncated !== "0") {
        setError(`件数が多いため先頭の ${truncated} 件だけを出力しました。条件で絞ってください`);
      }
    } catch {
      setError("CSV の出力に失敗しました");
    } finally {
      setPending(false);
    }
  };

  const className =
    variant === "solid"
      ? "h-10 rounded-lg bg-primary px-4 text-sm font-bold text-white hover:opacity-90"
      : "h-9 rounded-lg border border-line bg-white px-3 text-sm text-sub hover:bg-paper";

  return (
    <span className="flex items-center gap-2">
      {error && <span className="text-xs text-danger">{error}</span>}
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className={`flex items-center gap-2 whitespace-nowrap disabled:opacity-60 ${className}`}
      >
        {pending && <Spinner className={variant === "solid" ? "border-white" : "border-sub"} />}
        {pending ? "出力中..." : label}
      </button>
    </span>
  );
}
