"use client";

import { useActionState } from "react";
import { login, signInWithGoogle, type FormState } from "@/actions/auth";

export function LoginForm({ initialError }: { initialError?: string }) {
  const [loginState, loginAction, loginPending] = useActionState<FormState, FormData>(
    login,
    null,
  );
  const [googleState, googleAction, googlePending] = useActionState<FormState, FormData>(
    async () => signInWithGoogle(),
    null,
  );

  const error = loginState?.error ?? googleState?.error ?? initialError;

  return (
    <div className="flex flex-col gap-5">
      {error && (
        <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">{error}</p>
      )}

      <form action={googleAction}>
        <button
          type="submit"
          disabled={googlePending}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-line bg-white text-sm font-bold text-sub hover:bg-paper disabled:opacity-50"
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.1 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.4 17.7 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
            <path fill="#FBBC05" d="M10.4 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.8-6.1z" />
            <path fill="#34A853" d="M24 48c6.1 0 11.2-2 15-5.5l-7.5-5.8c-2.1 1.4-4.7 2.2-7.5 2.2-6.3 0-11.7-3.9-13.6-9.4l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
          </svg>
          Google でログイン
        </button>
      </form>

      <div className="flex items-center gap-3 text-xs text-faint">
        <span className="h-px flex-1 bg-line" />
        または
        <span className="h-px flex-1 bg-line" />
      </div>

      <form action={loginAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-bold text-sub">
          メールアドレス
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            className="h-11 rounded-lg border border-line bg-white px-3 text-sm font-normal text-ink outline-none focus:border-accent"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-bold text-sub">
          パスワード
          <input
            type="password"
            name="password"
            required
            autoComplete="current-password"
            className="h-11 rounded-lg border border-line bg-white px-3 text-sm font-normal text-ink outline-none focus:border-accent"
          />
        </label>
        <button
          type="submit"
          disabled={loginPending}
          className="h-11 rounded-lg bg-primary text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
        >
          {loginPending ? "ログイン中..." : "ログイン"}
        </button>
      </form>
    </div>
  );
}
