import Link from "next/link";
import { LinkPending } from "@/components/top-progress";
import { listHref, pageWindow, type ListParams } from "@/lib/list-params";

export function Pagination({ params, total }: { params: ListParams; total: number }) {
  if (total <= 1) return null;
  const current = Math.min(params.page, total);

  return (
    <nav className="flex items-center justify-center gap-1" aria-label="ページ送り">
      {current > 1 ? (
        <Link
          href={listHref(params, { page: current - 1 })}
          className="flex h-9 items-center rounded-lg border border-line bg-white px-3 text-sm text-sub hover:bg-paper"
        >
          前へ
          <LinkPending />
        </Link>
      ) : (
        <span className="flex h-9 items-center rounded-lg border border-line-light px-3 text-sm text-faint">
          前へ
        </span>
      )}

      {pageWindow(current, total).map((page, i) =>
        page === null ? (
          <span key={`gap-${i}`} className="px-1 text-faint">
            …
          </span>
        ) : page === current ? (
          <span
            key={page}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white"
            aria-current="page"
          >
            {page}
          </span>
        ) : (
          <Link
            key={page}
            href={listHref(params, { page })}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-sm text-sub hover:bg-paper"
          >
            {page}
            <LinkPending />
          </Link>
        ),
      )}

      {current < total ? (
        <Link
          href={listHref(params, { page: current + 1 })}
          className="flex h-9 items-center rounded-lg border border-line bg-white px-3 text-sm text-sub hover:bg-paper"
        >
          次へ
          <LinkPending />
        </Link>
      ) : (
        <span className="flex h-9 items-center rounded-lg border border-line-light px-3 text-sm text-faint">
          次へ
        </span>
      )}
    </nav>
  );
}
