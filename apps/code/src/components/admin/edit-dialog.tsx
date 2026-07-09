"use client";

import { useState, useTransition } from "react";
import { updateUser, type AdminActionResult } from "@/actions/admin-users";
import type { AdminUserRow, Role } from "@/lib/types";

export function EditDialog({
  user,
  onClose,
  onDone,
}: {
  user: AdminUserRow;
  onClose: () => void;
  onDone: (result: AdminActionResult) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await updateUser(
        user.id,
        String(formData.get("displayName") ?? ""),
        String(formData.get("role") ?? user.role) as Role,
      );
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
        aria-label="ユーザーを編集"
        className="flex w-full max-w-md flex-col gap-4 rounded-xl bg-white p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-base font-black text-primary">ユーザーを編集</h2>
        {error && (
          <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">{error}</p>
        )}
        <form action={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold text-sub">メールアドレス</span>
            <p className="text-sm text-muted">{user.email}</p>
            <p className="text-xs text-faint">
              変更はできません。必要な場合は削除して再招待してください
            </p>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-sub">
              表示名<span className="ml-1 text-danger">必須</span>
            </span>
            <input
              name="displayName"
              required
              defaultValue={user.displayName}
              className="h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus:border-accent"
            />
          </label>
          <fieldset className="flex flex-col gap-1">
            <legend className="text-xs font-bold text-sub">ロール</legend>
            <div className="flex gap-4 pt-1">
              <label className="flex items-center gap-1.5 text-sm text-ink">
                <input
                  type="radio"
                  name="role"
                  value="member"
                  defaultChecked={user.role === "member"}
                />
                メンバー
              </label>
              <label className="flex items-center gap-1.5 text-sm text-ink">
                <input
                  type="radio"
                  name="role"
                  value="admin"
                  defaultChecked={user.role === "admin"}
                />
                管理者
              </label>
            </div>
          </fieldset>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="text-sm text-muted underline hover:text-ink"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={pending}
              className="h-10 rounded-lg bg-primary px-5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {pending ? "保存中..." : "保存"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
