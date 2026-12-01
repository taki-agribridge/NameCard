import { formatDate, formatDateTime } from "@/lib/format";
import type { CardListItem } from "@/lib/types";

// Excel で開いたときに数式として評価されないよう、先頭が = + - @ の値は ' を前置する。
// ただし +81-90-... や -（ハイフンだけ）のような電話番号・記号は数式にならないのでそのまま出す
const FORMULA_START = /^[=+\-@\t\r]/;
const PHONE_LIKE = /^[+\-]?[0-9()\- ]+$/;

export function escapeCsvCell(value: string | null | undefined): string {
  let v = value ?? "";
  if (FORMULA_START.test(v) && !PHONE_LIKE.test(v)) v = `'${v}`;
  if (/[",\r\n]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
  return v;
}

export const CARD_CSV_HEADERS = [
  "氏名",
  "ふりがな",
  "会社名",
  "部署",
  "役職",
  "メールアドレス",
  "電話番号（会社）",
  "携帯番号",
  "住所",
  "受領日",
  "タグ",
  "メモ",
  "登録者",
  "登録日時",
  "更新日時",
] as const;

export function cardToCsvRow(card: CardListItem): string[] {
  return [
    card.name,
    card.name_kana ?? "",
    card.company,
    card.department ?? "",
    card.title ?? "",
    card.email ?? "",
    card.phone ?? "",
    card.phone_mobile ?? "",
    card.address ?? "",
    card.received_at ? formatDate(card.received_at) : "",
    card.tags.map((t) => t.name).join(" / "),
    card.memo ?? "",
    card.created_by_name ?? "",
    formatDateTime(card.created_at),
    formatDateTime(card.updated_at),
  ];
}

// Excel（Windows）で文字化けしないよう UTF-8 の BOM を付け、改行は CRLF にする
export function buildCardsCsv(cards: CardListItem[]): string {
  const lines = [CARD_CSV_HEADERS as readonly string[], ...cards.map(cardToCsvRow)].map((row) =>
    row.map(escapeCsvCell).join(","),
  );
  return `﻿${lines.join("\r\n")}\r\n`;
}

export function csvFileName(now: Date = new Date()): string {
  const ymd = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" })
    .format(now)
    .replace(/-/g, "");
  return `名刺一覧_${ymd}.csv`;
}
