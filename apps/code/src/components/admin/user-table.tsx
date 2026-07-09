"use client";

import { useState, useTransition } from "react";
import { resendInvite, setUserActive } from "@/actions/admin-users";
import { DeleteDialog } from "@/components/admin/delete-dialog";
import { EditDialog } from "@/components/admin/edit-dialog";
import { InviteDialog } from "@/components/admin/invite-dialog";
import { formatRelative } from "@/lib/format";
import type { AdminUserRow } from "@/lib/types";

const STATUS_BADGE = {
  active: { label: "有効", className: "bg-accent-light text-accent" },
  invited: { label: "招待中", className: "bg-[#fdf3e3] text-cta" },
  banned: { label: "無効", className: "bg-line-light text-muted" },
} as const;

const ROLE_BADGE = {
  admin: { label: "管理者", className: "bg-primary-light text-primary" },
  member: { label: "メンバー", className: "bg-line-light text-sub" },
} as const;

type Message = { type: "success" | "error"; text: string };

export function UserTable({ rows }: { rows: AdminUserRow[] }) {
  const [message, setMessage] = useState<Message | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminUserRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [pending, startTransition] = useTransition();

  const notify = (result: { success: string } | { error: string }) => {
    setMessage(
      "success" in result
        ? { type: "success", text: result.success }
        : { type: "error", text: result.error },
    );
  };

  const handleResend = (userId: string) => {
    startTransition(async () => notify(await resendInvite(userId)));
  };

  const handleReactivate = (userId: string) => {
    startTransition(async () => notify(await setUserActive(userId, true)));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted">合計 {rows.length} 名</span>
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="h-10 rounded-lg bg-cta px-4 text-sm font-bold text-white hover:opacity-90"
        >
          ユーザーを招待
        </button>
      </div>

      {message && (
        <p
          className={`rounded-lg px-4 py-3 text-sm ${
            message.type === "success"
              ? "bg-accent-light text-accent"
              : "bg-danger-light text-danger"
          }`}
        >
          {message.text}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-160 text-sm">
          <thead>
            <tr className="bg-accent-light text-left text-xs font-bold text-primary">
              <th className="px-3 py-3">メールアドレス</th>
              <th className="px-3 py-3">表示名</th>
              <th className="px-3 py-3">ロール</th>
              <th className="px-3 py-3">状態</th>
              <th className="px-3 py-3">MFA</th>
              <th className="px-3 py-3">最終ログイン</th>
              <th className="px-3 py-3">操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((user) => {
              const status = STATUS_BADGE[user.status];
              const role = ROLE_BADGE[user.role];
              return (
                <tr key={user.id} className="border-t border-line-light">
                  <td className="px-3 py-3 text-ink">{user.email}</td>
                  <td className="px-3 py-3 text-sub">{user.displayName}</td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${role.className}`}>
                      {role.label}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${status.className}`}>
                      {status.label}
                    </span>
                    {user.status === "invited" && (
                      <button
                        type="button"
                        onClick={() => handleResend(user.id)}
                        disabled={pending}
                        className="ml-2 text-xs text-primary underline hover:opacity-80 disabled:opacity-50"
                      >
                        再送
                      </button>
                    )}
                    {user.status === "banned" && (
                      <button
                        type="button"
                        onClick={() => handleReactivate(user.id)}
                        disabled={pending}
                        className="ml-2 text-xs text-primary underline hover:opacity-80 disabled:opacity-50"
                      >
                        再有効化
                      </button>
                    )}
                  </td>
                  <td className="px-3 py-3 text-sub">
                    {user.mfaEnrolled ? "登録済み" : "未登録"}
                  </td>
                  <td className="px-3 py-3 text-sub">
                    {user.lastSignInAt ? formatRelative(user.lastSignInAt) : "−"}
                  </td>
                  <td className="px-3 py-3">
                    {user.isSelf ? (
                      <span className="rounded-full bg-line-light px-2 py-0.5 text-xs text-muted">
                        あなた
                      </span>
                    ) : (
                      <span className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setEditTarget(user)}
                          className="text-xs text-primary underline hover:opacity-80"
                        >
                          編集
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(user)}
                          className="text-xs text-danger underline hover:opacity-80"
                        >
                          削除
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {inviteOpen && (
        <InviteDialog
          onClose={() => setInviteOpen(false)}
          onDone={(result) => {
            setInviteOpen(false);
            notify(result);
          }}
        />
      )}
      {editTarget && (
        <EditDialog
          user={editTarget}
          onClose={() => setEditTarget(null)}
          onDone={(result) => {
            setEditTarget(null);
            notify(result);
          }}
        />
      )}
      {deleteTarget && (
        <DeleteDialog
          user={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDone={(result) => {
            setDeleteTarget(null);
            notify(result);
          }}
        />
      )}
    </div>
  );
}
