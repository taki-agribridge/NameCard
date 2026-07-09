"use client";

import { useRef, useState, useTransition } from "react";
import { verifyMfa } from "@/actions/auth";

const MAX_ATTEMPTS = 5;

export function MfaCodeForm({ factorId }: { factorId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const [locked, setLocked] = useState(false);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const lock = () => {
    setLocked(true);
    // Supabase 側のレート制限（約 5 分）に合わせた再試行案内
    setTimeout(() => {
      setLocked(false);
      setFailures(0);
      setError(null);
    }, 5 * 60 * 1000);
  };

  const submit = (formData: FormData) => {
    const code = String(formData.get("code") ?? "").trim();
    if (!/^\d{6}$/.test(code)) {
      setError("6桁の数字を入力してください");
      return;
    }
    startTransition(async () => {
      const result = await verifyMfa(factorId, code);
      if (result?.error) {
        const next = failures + 1;
        setFailures(next);
        setError(result.error);
        if (inputRef.current) inputRef.current.value = "";
        if (next >= MAX_ATTEMPTS) lock();
      }
    });
  };

  return (
    <form action={submit} className="flex flex-col gap-4">
      {locked ? (
        <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">
          連続して失敗したため一時的にロックされています。5分ほど待ってからお試しください。
        </p>
      ) : (
        error && (
          <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">{error}</p>
        )
      )}
      <label className="flex flex-col gap-1.5 text-sm font-bold text-sub">
        認証コード（6桁）
        <input
          ref={inputRef}
          type="text"
          name="code"
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          required
          autoComplete="one-time-code"
          disabled={locked}
          className="h-12 rounded-lg border border-line bg-white px-3 text-center text-xl tracking-[0.5em] font-normal text-ink outline-none focus:border-accent disabled:bg-line-light"
        />
      </label>
      <button
        type="submit"
        disabled={pending || locked}
        className="h-11 rounded-lg bg-primary text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "確認中..." : "確認する"}
      </button>
    </form>
  );
}
