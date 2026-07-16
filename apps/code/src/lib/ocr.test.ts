import { describe, expect, it } from "vitest";
import { parseOcrToolInput } from "@/lib/ocr";

describe("parseOcrToolInput", () => {
  it("文字列項目を trim して取り込む", () => {
    const fields = parseOcrToolInput({
      name: " 山田 太郎 ",
      name_kana: "やまだ たろう",
      company: "アグリブリッジ株式会社",
      department: null,
      title: "部長",
      email: "taro@example.com",
      phone: "03-1234-5678",
      phone_mobile: "090-1234-5678",
      address: "東京都千代田区1-1",
    });
    expect(fields.name).toBe("山田 太郎");
    expect(fields.department).toBeNull();
    expect(fields.email).toBe("taro@example.com");
    expect(fields.phone).toBe("03-1234-5678");
    expect(fields.phone_mobile).toBe("090-1234-5678");
  });

  it("空文字・文字列以外・欠落キーは null にする", () => {
    const fields = parseOcrToolInput({ name: "", company: 123, title: undefined });
    expect(fields.name).toBeNull();
    expect(fields.company).toBeNull();
    expect(fields.title).toBeNull();
    expect(fields.phone).toBeNull();
  });

  it("オブジェクト以外の入力は全項目 null", () => {
    const fields = parseOcrToolInput("not an object");
    expect(Object.values(fields).every((v) => v === null)).toBe(true);
  });
});
