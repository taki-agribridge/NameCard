"use client";

import { useState, useTransition } from "react";
import { inviteUser, type AdminActionResult } from "@/actions/admin-users";
import type { Role } from "@/lib/types";

export function InviteDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: (result: AdminActionResult) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await inviteUser(
        String(formData.get("email") ?? ""),
        String(formData.get("role") ?? "member") as Role,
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
        aria-label="ユーザーを招待"
        className="flex w-full max-w-md flex-col gap-4 rounded-xl bg-white p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-base font-black text-primary">ユーザーを招待</h2>
        {error && (
          <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">{error}</p>
        )}
        <form action={handleSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-sub">
              メールアドレス<span className="ml-1 text-danger">必須</span>
            </span>
            <input
              type="email"
              name="email"
              required
              placeholder="taro@agri-bridge.co.jp"
              className="h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus:border-accent"
            />
          </label>
          <fieldset className="flex flex-col gap-1">
            <legend className="text-xs font-bold text-sub">ロール</legend>
            <div className="flex gap-4 pt-1">
              <label className="flex items-center gap-1.5 text-sm text-ink">
                <input type="radio" name="role" value="member" defaultChecked />
                メンバー
              </label>
              <label className="flex items-center gap-1.5 text-sm text-ink">
                <input type="radio" name="role" value="admin" />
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
              className="h-10 rounded-lg bg-cta px-5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {pending ? "送信中..." : "招待を送信"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
