"use client";

import { useRef, useState, useTransition } from "react";
import { extractCardInfo } from "@/actions/ocr";
import type { OcrFields } from "@/lib/types";
import { validateCardImage } from "@/lib/validation";

export type UploadOutcome = {
  imagePath: string | null;
  fields: OcrFields | null;
  ocrError: string | null;
};

// Server Action の body 上限（4MB）に収めるため送信前に縮小する。
// HEIC もデコードできれば JPEG に変換され、OCR 対象になる。失敗時は元ファイルのまま送る。
async function compressImage(file: File): Promise<File> {
  const MAX_DIM = 2000;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_DIM / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8),
    );
    if (!blob) return file;
    if (blob.size >= file.size && file.type !== "image/heic") return file;
    return new File([blob], "card.jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export function ImageUpload({ onDone }: { onDone: (outcome: UploadOutcome) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File | null) => {
    setError(null);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    // フォーム送信時に FormData へ含まれるよう input 側にも反映する
    if (inputRef.current) {
      const dt = new DataTransfer();
      dt.items.add(file);
      inputRef.current.files = dt.files;
    }
    handleFile(file);
  };

  const handleSubmit = (formData: FormData) => {
    const file = formData.get("image");
    if (!(file instanceof File) || file.size === 0) {
      setError("画像を選択してください");
      return;
    }
    const invalid = validateCardImage(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    startTransition(async () => {
      formData.set("image", await compressImage(file));
      const result = await extractCardInfo(formData);
      if (result.fields) {
        onDone({ imagePath: result.imagePath, fields: result.fields, ocrError: null });
        return;
      }
      if (result.imagePath) {
        // OCR 失敗でも画像は保存済み → 手入力フォームへフォールバック
        onDone({ imagePath: result.imagePath, fields: null, ocrError: result.error });
        return;
      }
      setError(result.error);
    });
  };

  return (
    <form action={handleSubmit} className="flex flex-col gap-4">
      {error && (
        <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">{error}</p>
      )}

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex min-h-48 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed bg-white p-4 text-center hover:border-accent ${
          dragging ? "border-accent bg-accent-light" : "border-line"
        }`}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- ローカル Blob URL のプレビュー
          <img src={preview} alt="名刺のプレビュー" className="max-h-64 rounded-lg" />
        ) : (
          <>
            <span className="text-sm font-bold text-primary">名刺の写真を選択</span>
            <span className="text-xs text-muted">スマホではカメラで撮影できます</span>
            <span className="hidden text-xs text-muted sm:inline">
              ここに画像をドラッグ＆ドロップでも OK
            </span>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          name="image"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
      </label>

      <button
        type="submit"
        disabled={pending || !preview}
        className="flex h-12 items-center justify-center gap-2 rounded-lg bg-cta text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
      >
        {pending && (
          <span
            aria-hidden
            className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
          />
        )}
        {pending ? "読み取り中..." : "読み取る"}
      </button>

      <button
        type="button"
        onClick={() => onDone({ imagePath: null, fields: null, ocrError: null })}
        className="text-center text-sm text-muted underline hover:text-ink"
      >
        写真なしで入力
      </button>
    </form>
  );
}
