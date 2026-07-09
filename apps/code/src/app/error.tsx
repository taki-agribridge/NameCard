"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-lg font-black text-primary">エラーが発生しました</h1>
      <p className="text-sm text-muted">
        時間をおいて再度お試しください。解消しない場合は管理者にお問い合わせください。
      </p>
      <button
        type="button"
        onClick={reset}
        className="h-10 rounded-lg bg-primary px-5 text-sm font-bold text-white hover:opacity-90"
      >
        再試行
      </button>
    </main>
  );
}
