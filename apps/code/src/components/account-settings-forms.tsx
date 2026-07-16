"use client";

import { useActionState } from "react";
import {
  changePassword,
  updateDisplayName,
  type AccountFormState,
} from "@/actions/account";

function StateMessage({ state }: { state: AccountFormState }) {
  if (!state) return null;
  if (state.error) {
    return (
      <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">{state.error}</p>
    );
  }
  return (
    <p className="rounded-lg bg-accent-light px-4 py-3 text-sm text-accent">{state.success}</p>
  );
}

const inputClass =
  "h-11 rounded-lg border border-line bg-white px-3 text-sm font-normal text-ink outline-none focus:border-accent";

export function DisplayNameForm({ initialName }: { initialName: string }) {
  const [state, action, pending] = useActionState<AccountFormState, FormData>(
    updateDisplayName,
    null,
  );

  return (
    <form action={action} className="flex flex-col gap-4 rounded-xl border border-line bg-white p-4">
      <h2 className="text-sm font-black text-primary">表示名</h2>
      <StateMessage state={state} />
      <label className="flex flex-col gap-1.5 text-sm font-bold text-sub">
        表示名
        <input
          type="text"
          name="displayName"
          defaultValue={initialName}
          required
          maxLength={50}
          className={inputClass}
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="h-11 rounded-lg bg-primary text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "変更中..." : "表示名を変更"}
      </button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<AccountFormState, FormData>(
    changePassword,
    null,
  );

  return (
    <form action={action} className="flex flex-col gap-4 rounded-xl border border-line bg-white p-4">
      <h2 className="text-sm font-black text-primary">パスワード変更</h2>
      <p className="text-sm text-muted">
        メールアドレスでログインする際のパスワードです（8文字以上）。
      </p>
      <StateMessage state={state} />
      <label className="flex flex-col gap-1.5 text-sm font-bold text-sub">
        新しいパスワード
        <input
          type="password"
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-bold text-sub">
        新しいパスワード（確認）
        <input
          type="password"
          name="confirm"
          required
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="h-11 rounded-lg bg-primary text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "変更中..." : "パスワードを変更"}
      </button>
    </form>
  );
}
