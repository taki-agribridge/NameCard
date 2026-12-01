"use client";

import { useState, useTransition } from "react";
import { deleteCard } from "@/actions/cards";
import { Spinner } from "@/components/spinner";

export function DeleteCardButton({ cardId, cardName }: { cardId: string; cardName: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleDelete = () => {
    if (!window.confirm(`「${cardName}」の名刺を削除します。元に戻せません`)) return;
    startTransition(async () => {
      const result = await deleteCard(cardId);
      if (result && "error" in result) setError(result.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleDelete}
        disabled={pending}
        className="flex h-10 items-center gap-2 rounded-lg border border-danger px-4 text-sm font-bold text-danger hover:bg-danger-light disabled:opacity-50"
      >
        {pending && <Spinner className="border-danger" />}
        {pending ? "削除中..." : "削除"}
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}
