import { describe, expect, it } from "vitest";
import {
  listHref,
  nextSort,
  pageWindow,
  parseListParams,
  toSearchPattern,
  totalPages,
  type ListParams,
} from "@/lib/list-params";

const defaults: ListParams = { q: null, tag: null, sort: "created_at", order: "desc", page: 1 };

describe("parseListParams", () => {
  it("未指定はデフォルト値になる", () => {
    expect(parseListParams({})).toEqual(defaults);
  });

  it("有効な値を取り込む", () => {
    expect(
      parseListParams({ q: " 田中 ", tag: "t1", sort: "name_kana", order: "asc", page: "3" }),
    ).toEqual({ q: "田中", tag: "t1", sort: "name_kana", order: "asc", page: 3 });
  });

  it("不正な sort・order・page はデフォルトへフォールバック", () => {
    expect(parseListParams({ sort: "evil", order: "up", page: "0" })).toEqual(defaults);
    expect(parseListParams({ page: "abc" }).page).toBe(1);
    expect(parseListParams({ page: "1.5" }).page).toBe(1);
  });

  it("配列で渡されたパラメータは無視する", () => {
    expect(parseListParams({ q: ["a", "b"] }).q).toBeNull();
  });
});

describe("toSearchPattern", () => {
  it("前後を % で囲む", () => {
    expect(toSearchPattern("田中")).toBe("%田中%");
  });

  it("or() 構文を壊す文字を除去する", () => {
    expect(toSearchPattern("a,b(c)")).toBe("%a b c%");
  });

  it("ilike ワイルドカードをエスケープする", () => {
    expect(toSearchPattern("100%_\\")).toBe("%100\\%\\_\\\\%");
  });
});

describe("listHref", () => {
  it("デフォルト値はクエリを省略する", () => {
    expect(listHref(defaults)).toBe("/");
  });

  it("検索語・タグ・ページを反映する", () => {
    expect(listHref(defaults, { q: "田中", page: 2 })).toBe("/?q=%E7%94%B0%E4%B8%AD&page=2");
    expect(listHref(defaults, { tag: "t1" })).toBe("/?tag=t1");
  });

  it("デフォルト以外のソートは sort と order を両方付ける", () => {
    expect(listHref(defaults, { sort: "company", order: "asc" })).toBe(
      "/?sort=company&order=asc",
    );
    expect(listHref(defaults, { order: "asc" })).toBe("/?sort=created_at&order=asc");
  });
});

describe("nextSort", () => {
  it("同じ列なら昇降をトグルしてページを 1 に戻す", () => {
    expect(nextSort({ ...defaults, sort: "company", order: "asc", page: 3 }, "company")).toEqual({
      sort: "company",
      order: "desc",
      page: 1,
    });
  });

  it("別の列なら自然な初期順（登録日のみ降順）", () => {
    expect(nextSort(defaults, "name_kana")).toEqual({ sort: "name_kana", order: "asc", page: 1 });
    expect(nextSort({ ...defaults, sort: "company" }, "created_at")).toEqual({
      sort: "created_at",
      order: "desc",
      page: 1,
    });
  });
});

describe("totalPages", () => {
  it("PAGE_SIZE=20 で切り上げ、最低 1 ページ", () => {
    expect(totalPages(0)).toBe(1);
    expect(totalPages(20)).toBe(1);
    expect(totalPages(21)).toBe(2);
  });
});

describe("pageWindow", () => {
  it("7 ページ以下は全ページを返す", () => {
    expect(pageWindow(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("多いページ数は現在ページ周辺 + 両端 + 省略で構成する", () => {
    expect(pageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(pageWindow(1, 10)).toEqual([1, 2, null, 10]);
    expect(pageWindow(10, 10)).toEqual([1, null, 9, 10]);
  });
});
