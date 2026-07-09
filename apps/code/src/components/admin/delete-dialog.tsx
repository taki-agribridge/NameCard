"use client";

import { useState, useTransition } from "react";
import { deleteUser, setUserActive, type AdminActionResult } from "@/actions/admin-users";
import type { AdminUserRow } from "@/lib/types";

export function DeleteDialog({
  user,
  onClose,
  onDone,
}: {
  user: AdminUserRow;
  onClose: () => void;
  onDone: (result: AdminActionResult) => void;
}) {
  const [mode, setMode] = useState<"ban" | "delete">("ban");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const canSubmit = mode === "ban" || confirmEmail.trim().toLowerCase() === user.email.toLowerCase();

  const handleSubmit = () => {
    startTransition(async () => {
      const result =
        mode === "ban"
          ? await setUserActive(user.id, false)
          : await deleteUser(user.id, confirmEmail);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      onDone(result);
    });
  };

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-ink/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="ユーザーの無効化・削除"
        className="flex w-full max-w-md flex-col gap-4 rounded-xl bg-white p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-base font-black text-primary">ユーザーの無効化・削除</h2>
        <p className="text-sm text-sub">
          対象: <span className="font-bold text-ink">{user.displayName}</span>（{user.email}）
        </p>
        {error && (
          <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">{error}</p>
        )}

        <div className="flex flex-col gap-2">
          <label className="flex items-start gap-2 rounded-lg border border-line p-3 text-sm">
            <input
              type="radio"
              name="mode"
              checked={mode === "ban"}
              onChange={() => setMode("ban")}
              className="mt-0.5"
            />
            <span>
              <span className="font-bold text-ink">無効化（推奨）</span>
              <span className="block text-xs text-muted">
                ログインできなくなります。後から再有効化できます
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2 rounded-lg border border-line p-3 text-sm">
            <input
              type="radio"
              name="mode"
              checked={mode === "delete"}
              onChange={() => setMode("delete")}
              className="mt-0.5"
            />
            <span>
              <span className="font-bold text-danger">完全削除</span>
              <span className="block text-xs text-muted">
                元に戻せません。登録した名刺データは残ります
              </span>
            </span>
          </label>
        </div>

        {mode === "delete" && (
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-sub">
              確認のため対象のメールアドレスを入力してください
            </span>
            <input
              type="email"
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
              placeholder={user.email}
              className="h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus:border-accent"
            />
          </label>
        )}

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted underline hover:text-ink"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={pending || !canSubmit}
            className="h-10 rounded-lg bg-danger px-5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            {pending ? "実行中..." : mode === "ban" ? "無効化する" : "削除する"}
          </button>
        </div>
      </div>
    </div>
  );
}
