import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-lg font-black text-primary">ページが見つかりません</h1>
      <p className="text-sm text-muted">URL が正しいかご確認ください。</p>
      <Link
        href="/"
        className="flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-bold text-white hover:opacity-90"
      >
        一覧へ戻る
      </Link>
    </main>
  );
}
