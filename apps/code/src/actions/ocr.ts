"use server";

import { extractFieldsFromImage } from "@/lib/ocr";
import { getUserClaims } from "@/lib/supabase/claims";
import { createClient } from "@/lib/supabase/server";
import type { OcrFields } from "@/lib/types";
import { validateCardImage } from "@/lib/validation";

export type ExtractResult =
  | { imagePath: string; fields: OcrFields }
  | { imagePath: string | null; fields: null; error: string };

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

// 画像アップロード + OCR（docs/03 §4.2）
export async function extractCardInfo(formData: FormData): Promise<ExtractResult> {
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) {
    return { imagePath: null, fields: null, error: "画像を選択してください" };
  }

  const invalid = validateCardImage(file);
  if (invalid) return { imagePath: null, fields: null, error: invalid };

  const supabase = await createClient();
  const user = await getUserClaims(supabase);
  if (!user) return { imagePath: null, fields: null, error: "権限がありません" };

  const path = `${crypto.randomUUID()}.${EXTENSIONS[file.type] ?? "jpg"}`;
  const { error: uploadError } = await supabase.storage
    .from("card-images")
    .upload(path, file, { contentType: file.type });
  if (uploadError) {
    return { imagePath: null, fields: null, error: "画像の保存に失敗しました" };
  }

  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  const fields = await extractFieldsFromImage(base64, file.type);
  if (!fields) {
    return { imagePath: path, fields: null, error: "読み取れませんでした。手入力してください" };
  }

  return { imagePath: path, fields };
}
