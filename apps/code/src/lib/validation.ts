import { z } from "zod";

const emptyToNull = (v: unknown) => {
  if (typeof v === "string") {
    const t = v.trim();
    return t === "" ? null : t;
  }
  return v ?? null;
};

// 利用者は日本国内前提のため、未来日判定は Asia/Tokyo の「今日」を基準にする
export function todayInTokyo(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());
}

const phoneField = (label: string) =>
  z.preprocess(
    emptyToNull,
    z
      .string()
      .max(20, `${label}は20文字以内で入力してください`)
      .regex(/^[0-9+\-() ]+$/, `${label}に使えない文字が含まれています`)
      .nullable(),
  );

const optionalText = (max: number, label: string) =>
  z.preprocess(
    emptyToNull,
    z.string().max(max, `${label}は${max}文字以内で入力してください`).nullable(),
  );

export const cardSchema = z.object({
  name: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v),
    z
      .string({ error: "氏名を入力してください" })
      .min(1, "氏名を入力してください")
      .max(100, "氏名は100文字以内で入力してください"),
  ),
  name_kana: optionalText(100, "ふりがな"),
  company: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v),
    z
      .string({ error: "会社名を入力してください" })
      .min(1, "会社名を入力してください")
      .max(100, "会社名は100文字以内で入力してください"),
  ),
  department: optionalText(100, "部署"),
  title: optionalText(100, "役職"),
  email: z.preprocess(
    emptyToNull,
    z
      .email("メールアドレスの形式が正しくありません")
      .max(254, "メールアドレスは254文字以内で入力してください")
      .nullable(),
  ),
  phone: phoneField("電話番号（会社）"),
  phone_mobile: phoneField("携帯番号"),
  address: optionalText(200, "住所"),
  received_at: z.preprocess(
    emptyToNull,
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "受領日の形式が正しくありません")
      .refine((v) => v <= todayInTokyo(), "受領日に未来の日付は指定できません")
      .nullable(),
  ),
  memo: optionalText(2000, "メモ"),
  tags: z
    .array(
      z
        .string()
        .trim()
        .min(1, "タグを入力してください")
        .max(30, "タグは30文字以内で入力してください"),
    )
    .max(10, "タグは10個までです"),
});

export type CardInput = z.infer<typeof cardSchema>;

// 一括登録で一度に扱える枚数（docs/08）
export const BULK_MAX = 30;

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export function validateCardImage(file: { type: string; size: number }): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return "対応していない画像形式です（JPEG / PNG / WebP / HEIC）";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "画像サイズは10MB以内にしてください";
  }
  return null;
}

// 管理画面（docs/06 §4）
export const inviteUserSchema = z.object({
  email: z.preprocess(
    emptyToNull,
    z
      .email("メールアドレスの形式が正しくありません")
      .max(254, "メールアドレスは254文字以内で入力してください"),
  ),
  role: z.enum(["admin", "member"]),
});

export const updateUserSchema = z.object({
  displayName: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v),
    z
      .string({ error: "表示名を入力してください" })
      .min(1, "表示名を入力してください")
      .max(50, "表示名は50文字以内で入力してください"),
  ),
  role: z.enum(["admin", "member"]),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!(key in result)) result[key] = issue.message;
  }
  return result;
}
