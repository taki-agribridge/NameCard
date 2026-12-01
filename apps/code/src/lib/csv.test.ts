import { describe, expect, it } from "vitest";
import { buildCardsCsv, csvFileName, escapeCsvCell } from "@/lib/csv";
import type { CardListItem } from "@/lib/types";

describe("escapeCsvCell", () => {
  it("そのまま出せる値は変えない", () => {
    expect(escapeCsvCell("山田 太郎")).toBe("山田 太郎");
    expect(escapeCsvCell(null)).toBe("");
  });

  it("カンマ・改行・ダブルクォートを含む値は囲んでエスケープする", () => {
    expect(escapeCsvCell("A社, 本社")).toBe('"A社, 本社"');
    expect(escapeCsvCell('彼は"社長"')).toBe('"彼は""社長"""');
    expect(escapeCsvCell("1行目\n2行目")).toBe('"1行目\n2行目"');
  });

  it("数式として評価される値には ' を前置する", () => {
    expect(escapeCsvCell("=HYPERLINK(\"x\")")).toBe('"\'=HYPERLINK(""x"")"');
    expect(escapeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(escapeCsvCell("+cmd")).toBe("'+cmd");
  });

  it("+ で始まる国際電話番号も Excel に計算されないよう ' を前置する", () => {
    expect(escapeCsvCell("+81-90-1234-5678")).toBe("'+81-90-1234-5678");
    expect(escapeCsvCell("03-1234-5678")).toBe("03-1234-5678");
  });
});

describe("buildCardsCsv", () => {
  const card: CardListItem = {
    id: "1",
    created_by: null,
    image_path: null,
    name: "山田 太郎",
    name_kana: "やまだ たろう",
    company: "A社",
    department: null,
    title: "部長",
    email: "yamada@example.com",
    phone: "03-1234-5678",
    phone_mobile: null,
    address: null,
    received_at: "2026-11-30",
    memo: null,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    tags: [
      { id: "t1", name: "熊本" },
      { id: "t2", name: "展示会" },
    ],
    created_by_name: "篠塚",
  };

  it("BOM・見出し・CRLF 付きで出力する", () => {
    const csv = buildCardsCsv([card]);
    expect(csv.startsWith("﻿氏名,ふりがな,会社名")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe(
      "山田 太郎,やまだ たろう,A社,,部長,yamada@example.com,03-1234-5678,,,2026/11/30,熊本 / 展示会,,篠塚,2026/12/01 09:00,2026/12/01 09:00",
    );
    expect(lines[2]).toBe("");
  });
});

describe("csvFileName", () => {
  it("東京時間の日付を付ける", () => {
    expect(csvFileName(new Date("2026-11-30T16:00:00Z"))).toBe("名刺一覧_20261201.csv");
  });
});
