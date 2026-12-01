"use client";

import { useLinkStatus } from "next/link";

// 画面上端に出す読み込み中のバー。画面遷移・検索・並び替えの待ち時間に出す
export function TopProgress() {
  return (
    <div
      role="progressbar"
      aria-label="読み込み中"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-accent-light"
    >
      <div className="top-progress-bar h-full w-1/3 bg-accent" />
    </div>
  );
}

// <Link> の子に置くと、そのリンクの遷移中だけバーを出す
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <TopProgress /> : null;
}
