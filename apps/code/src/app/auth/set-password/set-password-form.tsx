"use client";

import { useActionState } from "react";
import { setPassword, type FormState } from "@/actions/auth";

export function SetPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(setPassword, null);

  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        今後のログインに使用するパスワードを設定してください（8文字以上）。
      </p>
      {state?.error && (
        <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">{state.error}</p>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-bold text-sub">
        パスワード
        <input
          type="password"
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
          className="h-11 rounded-lg border border-line bg-white px-3 text-sm font-normal text-ink outline-none focus:border-accent"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-bold text-sub">
        パスワード（確認）
        <input
          type="password"
          name="confirm"
          required
          minLength={8}
          autoComplete="new-password"
          className="h-11 rounded-lg border border-line bg-white px-3 text-sm font-normal text-ink outline-none focus:border-accent"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="h-11 rounded-lg bg-primary text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "設定中..." : "設定して次へ"}
      </button>
    </form>
  );
}
