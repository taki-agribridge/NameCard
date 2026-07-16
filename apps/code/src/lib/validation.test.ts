import { describe, expect, it } from "vitest";
import {
  cardSchema,
  fieldErrors,
  todayInTokyo,
  validateCardImage,
} from "@/lib/validation";

const base = { name: "山田 太郎", company: "アグリブリッジ", tags: [] };

describe("cardSchema", () => {
  it("必須項目のみで通る", () => {
    const result = cardSchema.safeParse(base);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBeNull();
      expect(result.data.received_at).toBeNull();
    }
  });

  it("氏名・会社名が空だと弾く", () => {
    const result = cardSchema.safeParse({ ...base, name: "  ", company: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = fieldErrors(result.error);
      expect(errors.name).toBe("氏名を入力してください");
      expect(errors.company).toBe("会社名を入力してください");
    }
  });

  it("氏名は100文字まで", () => {
    expect(cardSchema.safeParse({ ...base, name: "あ".repeat(100) }).success).toBe(true);
    expect(cardSchema.safeParse({ ...base, name: "あ".repeat(101) }).success).toBe(false);
  });

  it("空文字の任意項目は null に正規化される", () => {
    const result = cardSchema.safeParse({ ...base, email: "", phone: " ", memo: "" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBeNull();
      expect(result.data.phone).toBeNull();
      expect(result.data.memo).toBeNull();
    }
  });

  it("メール形式を検証する", () => {
    expect(cardSchema.safeParse({ ...base, email: "taro@example.com" }).success).toBe(true);
    expect(cardSchema.safeParse({ ...base, email: "not-an-email" }).success).toBe(false);
  });

  it("電話番号は数字・記号のみ", () => {
    expect(cardSchema.safeParse({ ...base, phone: "03-1234-5678" }).success).toBe(true);
    expect(cardSchema.safeParse({ ...base, phone: "+81 (3) 1234 5678" }).success).toBe(true);
    expect(cardSchema.safeParse({ ...base, phone: "０３１２３４" }).success).toBe(false);
  });

  it("携帯番号も同じルールで検証し、空は null になる", () => {
    expect(cardSchema.safeParse({ ...base, phone_mobile: "090-1234-5678" }).success).toBe(true);
    expect(cardSchema.safeParse({ ...base, phone_mobile: "０９０" }).success).toBe(false);
    const result = cardSchema.safeParse({ ...base, phone_mobile: "" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.phone_mobile).toBeNull();
  });

  it("受領日は今日まで（未来は不可）", () => {
    const today = todayInTokyo();
    const [y, m, d] = today.split("-").map(Number);
    const tomorrowStr = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);

    expect(cardSchema.safeParse({ ...base, received_at: today }).success).toBe(true);
    expect(cardSchema.safeParse({ ...base, received_at: tomorrowStr }).success).toBe(false);
    expect(cardSchema.safeParse({ ...base, received_at: "2026/07/09" }).success).toBe(false);
  });

  it("タグは10個・各30文字まで", () => {
    const tags10 = Array.from({ length: 10 }, (_, i) => `タグ${i}`);
    expect(cardSchema.safeParse({ ...base, tags: tags10 }).success).toBe(true);
    expect(cardSchema.safeParse({ ...base, tags: [...tags10, "超過"] }).success).toBe(false);
    expect(cardSchema.safeParse({ ...base, tags: ["あ".repeat(31)] }).success).toBe(false);
  });

  it("メモは2000文字まで", () => {
    expect(cardSchema.safeParse({ ...base, memo: "あ".repeat(2000) }).success).toBe(true);
    expect(cardSchema.safeParse({ ...base, memo: "あ".repeat(2001) }).success).toBe(false);
  });
});

describe("validateCardImage", () => {
  it("対応形式かつ10MB以内なら null", () => {
    expect(validateCardImage({ type: "image/jpeg", size: 10 * 1024 * 1024 })).toBeNull();
    expect(validateCardImage({ type: "image/heic", size: 1024 })).toBeNull();
  });

  it("非対応形式・サイズ超過はエラー文言を返す", () => {
    expect(validateCardImage({ type: "image/gif", size: 1024 })).toContain("対応していない");
    expect(
      validateCardImage({ type: "image/png", size: 10 * 1024 * 1024 + 1 }),
    ).toContain("10MB");
  });
});
