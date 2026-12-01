import { TopProgress } from "@/components/top-progress";

// 各画面の loading.tsx で出す読み込み中の骨組み。実際の画面と同じ幅・並びにして、表示の切り替わりで画面が跳ねないようにする

function Bar({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-md bg-line-light ${className}`} />;
}

function Loading({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <TopProgress />
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function ListSkeleton() {
  return (
    <Loading label="名刺一覧を読み込み中">
      <main className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-black text-primary">名刺一覧</h1>
          <Bar className="h-4 w-16" />
        </div>
        <div className="flex gap-2">
          <Bar className="h-10 flex-1 sm:max-w-xs" />
          <Bar className="h-10 w-32" />
        </div>
        <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-white">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 border-t border-line-light px-4 py-4 first:border-t-0">
              <Bar className="h-4 w-4" />
              <Bar className="h-4 w-32" />
              <Bar className="h-4 w-40" />
              <Bar className="hidden h-4 w-20 sm:block" />
              <div className="flex-1" />
              <Bar className="h-4 w-20" />
            </div>
          ))}
        </div>
      </main>
    </Loading>
  );
}

export function DetailSkeleton() {
  return (
    <Loading label="名刺を読み込み中">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <div className="flex items-center gap-3">
          <h1 className="flex-1 text-lg font-black text-primary">名刺詳細</h1>
          <Bar className="h-10 w-16" />
          <Bar className="h-10 w-16" />
        </div>
        <Bar className="h-48 w-80 max-w-full rounded-xl" />
        <div className="rounded-xl border border-line bg-white px-4 py-2">
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="flex gap-4 border-b border-line-light py-3 last:border-b-0">
              <Bar className="h-4 w-24" />
              <Bar className="h-4 w-48" />
            </div>
          ))}
        </div>
      </main>
    </Loading>
  );
}

export function FormSkeleton({ title }: { title: string }) {
  return (
    <Loading label={`${title}を読み込み中`}>
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <h1 className="text-lg font-black text-primary">{title}</h1>
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex flex-col gap-1">
              <Bar className="h-3 w-20" />
              <Bar className="h-10 w-full" />
            </div>
          ))}
        </div>
        <Bar className="h-11 w-32" />
      </main>
    </Loading>
  );
}

export function TableSkeleton({ title }: { title: string }) {
  return (
    <Loading label={`${title}を読み込み中`}>
      <main className="flex flex-col gap-4">
        <h1 className="text-lg font-black text-primary">{title}</h1>
        <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-white">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 border-t border-line-light px-4 py-4 first:border-t-0">
              <Bar className="h-4 w-40" />
              <Bar className="h-4 w-24" />
              <div className="flex-1" />
              <Bar className="h-4 w-16" />
            </div>
          ))}
        </div>
      </main>
    </Loading>
  );
}
