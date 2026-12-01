"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createCardsBulk, type BulkCardItemResult } from "@/actions/cards";
import { extractCardInfo } from "@/actions/ocr";
import { Spinner } from "@/components/spinner";
import { compressImage } from "@/lib/client-image";
import { formatDate } from "@/lib/format";
import type { DuplicateCandidate, OcrFields, Tag } from "@/lib/types";
import { BULK_MAX, todayInTokyo, validateCardImage } from "@/lib/validation";

// 名刺の写真をまとめて選び、OCR の結果を一覧で確かめてから一括で登録する（docs/08）

const OCR_CONCURRENCY = 3;

const FIELDS = [
  { name: "name", label: "氏名", required: true },
  { name: "name_kana", label: "ふりがな" },
  { name: "company", label: "会社名", required: true },
  { name: "department", label: "部署" },
  { name: "title", label: "役職" },
  { name: "email", label: "メールアドレス", type: "email" },
  { name: "phone", label: "電話番号（会社）", type: "tel" },
  { name: "phone_mobile", label: "携帯番号", type: "tel" },
  { name: "address", label: "住所", wide: true },
] as const satisfies readonly {
  name: keyof OcrFields;
  label: string;
  required?: boolean;
  type?: string;
  wide?: boolean;
}[];

type Status =
  | "queued" // 読み取り待ち
  | "reading" // 読み取り中
  | "ready" // 確認・登録待ち
  | "saving"
  | "created"
  | "duplicates"
  | "invalid"
  | "error";

type Item = {
  key: string;
  file: File;
  preview: string;
  status: Status;
  imagePath: string | null;
  values: Record<string, string>;
  notice: string | null;
  fieldErrors: Record<string, string>;
  duplicates: DuplicateCandidate[];
  force: boolean;
  createdId: string | null;
  error: string | null;
};

const inputClass =
  "h-9 w-full rounded-lg border border-line bg-white px-2.5 text-sm text-ink outline-none focus:border-accent";

function emptyValues(): Record<string, string> {
  return Object.fromEntries(FIELDS.map((f) => [f.name, ""]));
}

function fromOcr(fields: OcrFields): Record<string, string> {
  return Object.fromEntries(FIELDS.map((f) => [f.name, fields[f.name] ?? ""]));
}

export function BulkCardFlow({ allTags }: { allTags: Tag[] }) {
  const [items, setItems] = useState<Item[]>([]);
  const [phase, setPhase] = useState<"select" | "review">("select");
  const [selectError, setSelectError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [receivedAt, setReceivedAt] = useState(todayInTokyo());
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const update = (key: string, patch: Partial<Item>) =>
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  // プレビュー用の Blob URL は画面を離れるときに解放する
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => () => itemsRef.current.forEach((it) => URL.revokeObjectURL(it.preview)), []);

  const pendingSave = phase === "review" && items.some((it) => it.status !== "created");
  // 登録前に画面を閉じようとしたら確かめる
  useEffect(() => {
    if (!pendingSave) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [pendingSave]);

  // 選んだ画像を一覧に足し、足せた分を返す
  const addFiles = (files: FileList | File[]): Item[] => {
    const list = [...files];
    const errors: string[] = [];
    const accepted: Item[] = [];
    for (const file of list) {
      const invalid = validateCardImage(file);
      if (invalid) {
        errors.push(`${file.name}: ${invalid}`);
        continue;
      }
      accepted.push({
        key: crypto.randomUUID(),
        file,
        preview: URL.createObjectURL(file),
        status: "queued",
        imagePath: null,
        values: emptyValues(),
        notice: null,
        fieldErrors: {},
        duplicates: [],
        force: false,
        createdId: null,
        error: null,
      });
    }
    const room = Math.max(0, BULK_MAX - items.length);
    if (accepted.length > room) {
      errors.push(
        `一度に扱えるのは ${BULK_MAX} 枚までです（${accepted.length - room} 枚を外しました）`,
      );
      accepted.slice(room).forEach((it) => URL.revokeObjectURL(it.preview));
    }
    const added = accepted.slice(0, room);
    setItems((prev) => [...prev, ...added]);
    setSelectError(errors.length > 0 ? errors.join("\n") : null);
    return added;
  };

  // 外した名刺・画面を離れたあとの名刺は、まだ読み取っていなければ読み取らない
  // （読まずに済めば、画像のアップロードと OCR の料金がかからない）
  const cancelledRef = useRef(new Set<string>());
  const unmountedRef = useRef(false);
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const remove = (key: string) => {
    cancelledRef.current.add(key);
    setItems((prev) => {
      const target = prev.find((it) => it.key === key);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((it) => it.key !== key);
    });
  };

  const readOne = async (item: Item) => {
    if (unmountedRef.current || cancelledRef.current.has(item.key)) return;
    update(item.key, { status: "reading" });
    try {
      const formData = new FormData();
      formData.set("image", await compressImage(item.file));
      const result = await extractCardInfo(formData);
      if (result.fields) {
        update(item.key, {
          status: "ready",
          imagePath: result.imagePath,
          values: fromOcr(result.fields),
        });
      } else {
        update(item.key, {
          status: "ready",
          imagePath: result.imagePath,
          notice: result.imagePath
            ? "読み取れませんでした。手入力してください"
            : "画像を保存できませんでした。手入力すると写真なしで登録します",
        });
      }
    } catch {
      update(item.key, {
        status: "ready",
        notice: "読み取りに失敗しました。手入力すると写真なしで登録します",
      });
    }
  };

  // 同時に OCR_CONCURRENCY 枚ずつ読み取る
  const readAll = async (queue: Item[]) => {
    let next = 0;
    const worker = async () => {
      while (next < queue.length) await readOne(queue[next++]);
    };
    await Promise.all(Array.from({ length: Math.min(OCR_CONCURRENCY, queue.length) }, worker));
  };

  const startReading = () => {
    setPhase("review");
    void readAll(items.filter((it) => it.status === "queued"));
  };

  const restart = () => {
    items.forEach((it) => {
      cancelledRef.current.add(it.key);
      URL.revokeObjectURL(it.preview);
    });
    setItems([]);
    setSaveError(null);
    setSelectError(null);
    setPhase("select");
    window.scrollTo({ top: 0 });
  };

  const addTag = () => {
    const name = newTag.trim();
    if (name && !tags.includes(name)) setTags((prev) => [...prev, name]);
    setNewTag("");
  };

  const reading = items.filter((it) => it.status === "queued" || it.status === "reading").length;
  const created = items.filter((it) => it.status === "created").length;
  const toSave = items.filter((it) => it.status !== "created");

  const save = async () => {
    setSaving(true);
    setSaveError(null);
    const keys = new Set(toSave.map((it) => it.key));
    setItems((prev) => prev.map((it) => (keys.has(it.key) ? { ...it, status: "saving" } : it)));
    try {
      const response = await createCardsBulk(
        toSave.map((it) => ({
          key: it.key,
          values: it.values,
          imagePath: it.imagePath,
          force: it.force,
        })),
        { received_at: receivedAt, tags },
      );
      if ("error" in response) {
        setSaveError(response.error);
        setItems((prev) =>
          prev.map((it) => (keys.has(it.key) ? { ...it, status: "ready" } : it)),
        );
        return;
      }
      const byKey = new Map<string, BulkCardItemResult>(response.results.map((r) => [r.key, r]));
      setItems((prev) =>
        prev.map((it) => {
          const r = byKey.get(it.key);
          if (!r) return it;
          switch (r.status) {
            case "created":
              return { ...it, status: "created", createdId: r.id, fieldErrors: {}, error: null };
            case "duplicates":
              return {
                ...it,
                status: "duplicates",
                duplicates: r.duplicates,
                fieldErrors: {},
                error: null,
              };
            case "invalid":
              return { ...it, status: "invalid", fieldErrors: r.fieldErrors, error: null };
            default:
              return { ...it, status: "error", error: r.error };
          }
        }),
      );
      if (response.results.some((r) => r.status !== "created")) window.scrollTo({ top: 0 });
    } catch {
      setSaveError("保存に失敗しました。通信状況を確かめて、もう一度お試しください");
      setItems((prev) => prev.map((it) => (keys.has(it.key) ? { ...it, status: "ready" } : it)));
    } finally {
      setSaving(false);
    }
  };

  // ---- 1. 写真を選ぶ ----
  if (phase === "select") {
    return (
      <div className="flex flex-col gap-4">
        {selectError && (
          <p className="whitespace-pre-line rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">
            {selectError}
          </p>
        )}
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
          }}
          className={`flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed bg-white p-4 text-center hover:border-accent ${
            dragging ? "border-accent bg-accent-light" : "border-line"
          }`}
        >
          <span className="text-sm font-bold text-primary">名刺の写真をまとめて選択</span>
          <span className="text-xs text-muted">
            1 枚の写真に 1 枚の名刺。{BULK_MAX} 枚まで。あとから追加もできます
          </span>
          <span className="hidden text-xs text-muted sm:inline">
            ここに画像をまとめてドラッグ＆ドロップでも OK
          </span>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>

        {items.length > 0 && (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {items.map((it) => (
              <li key={it.key} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- ローカル Blob URL のプレビュー */}
                <img
                  src={it.preview}
                  alt={it.file.name}
                  className="aspect-[4/3] w-full rounded-lg border border-line bg-white object-cover"
                />
                <button
                  type="button"
                  onClick={() => remove(it.key)}
                  className="absolute right-1 top-1 rounded-full bg-white/90 px-2 text-xs text-sub shadow hover:text-danger"
                  aria-label={`${it.file.name} を外す`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={startReading}
          disabled={items.length === 0}
          className="h-12 rounded-lg bg-cta text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
        >
          {items.length > 0 ? `${items.length} 枚を読み取る` : "写真を選んでください"}
        </button>
        <Link href="/cards/new" className="text-center text-sm text-muted underline hover:text-ink">
          1 枚ずつ登録する
        </Link>
      </div>
    );
  }

  // ---- 2. 読み取り結果を確かめて登録する ----
  const allDone = items.length > 0 && created === items.length;
  const others = allTags.map((t) => t.name).filter((n) => !tags.includes(n));

  return (
    <div className="flex flex-col gap-4 pb-28">
      {allDone ? (
        <div className="flex flex-col gap-2 rounded-xl border border-accent bg-accent-light p-4">
          <p className="text-sm font-bold text-accent">{created} 件の名刺を登録しました</p>
          <div className="flex gap-4 text-sm">
            <Link href="/" className="text-primary underline">
              名刺一覧へ
            </Link>
            <button type="button" onClick={restart} className="text-primary underline">
              続けてまとめて登録する
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            {reading > 0 && <Spinner className="border-accent" />}
            {reading > 0
              ? `読み取り中 ${items.length - reading} / ${items.length} 枚`
              : `読み取りが終わりました（${items.length} 枚）。内容を確かめて登録してください`}
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-line-light">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${((items.length - reading) / Math.max(1, items.length)) * 100}%` }}
            />
          </div>
        </div>
      )}

      {saveError && (
        <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">{saveError}</p>
      )}

      {/* 全件共通の項目 */}
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4">
        <h2 className="text-sm font-bold text-primary">全件共通</h2>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold text-sub">受領日</span>
          <input
            type="date"
            value={receivedAt}
            max={todayInTokyo()}
            onChange={(e) => setReceivedAt(e.target.value)}
            className={`${inputClass} w-44`}
          />
        </label>
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-sub">タグ</span>
          <div className="flex flex-wrap gap-2">
            {tags.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setTags((prev) => prev.filter((t) => t !== name))}
                className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-white hover:opacity-90"
              >
                {name} ×
              </button>
            ))}
            {others.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setTags((prev) => [...prev, name])}
                className="rounded-full border border-line bg-white px-3 py-1 text-xs text-sub hover:border-accent hover:text-accent"
              >
                {name}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addTag();
                }
              }}
              placeholder="新しいタグを追加（例: 展示会名）"
              className={`${inputClass} w-56`}
            />
            <button
              type="button"
              onClick={addTag}
              className="h-9 rounded-lg border border-line bg-white px-4 text-sm text-sub hover:bg-paper"
            >
              追加
            </button>
          </div>
        </div>
      </section>

      <ol className="flex flex-col gap-3">
        {items.map((it, index) => (
          <li
            key={it.key}
            className={`flex flex-col gap-3 rounded-xl border bg-white p-4 sm:flex-row ${
              it.status === "created"
                ? "border-accent"
                : it.status === "duplicates" || it.status === "invalid" || it.status === "error"
                  ? "border-cta"
                  : "border-line"
            }`}
          >
            <div className="flex shrink-0 flex-row items-start gap-3 sm:w-48 sm:flex-col">
              {/* eslint-disable-next-line @next/next/no-img-element -- ローカル Blob URL のプレビュー */}
              <img
                src={it.preview}
                alt={`${index + 1} 枚目の名刺`}
                className="w-32 rounded-lg border border-line object-contain sm:w-full"
              />
              <span className="text-xs text-faint">{index + 1} 枚目</span>
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-3">
              {(it.status === "queued" || it.status === "reading") && (
                <div className="flex items-center gap-2 py-6 text-sm text-muted">
                  {it.status === "reading" ? (
                    <>
                      <Spinner className="border-accent" />
                      読み取り中...
                    </>
                  ) : (
                    "読み取り待ち"
                  )}
                </div>
              )}

              {it.status === "created" && (
                <p className="text-sm text-accent">
                  登録しました：{it.values.name} / {it.values.company}
                  {it.createdId && (
                    <Link href={`/cards/${it.createdId}`} target="_blank" className="ml-2 underline">
                      詳細
                    </Link>
                  )}
                </p>
              )}

              {!["queued", "reading", "created"].includes(it.status) && (
                <>
                  {it.notice && (
                    <p className="rounded-lg bg-primary-light px-3 py-2 text-xs text-primary">
                      {it.notice}
                    </p>
                  )}
                  {it.error && (
                    <p className="rounded-lg bg-danger-light px-3 py-2 text-xs text-danger">
                      {it.error}
                    </p>
                  )}
                  {it.status === "duplicates" && (
                    <div className="flex flex-col gap-1 rounded-lg border border-cta px-3 py-2">
                      <p className="text-xs font-bold text-cta">
                        同じ名刺が既に登録されている可能性があります
                      </p>
                      <ul className="text-xs text-sub">
                        {it.duplicates.map((d) => (
                          <li key={d.id}>
                            <Link href={`/cards/${d.id}`} target="_blank" className="text-primary underline">
                              {d.name} / {d.company}
                            </Link>
                            <span className="ml-2 text-faint">
                              {formatDate(d.created_at)} 登録
                              {d.created_by_name && ` / ${d.created_by_name}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <label className="flex items-center gap-2 text-xs text-ink">
                        <input
                          type="checkbox"
                          checked={it.force}
                          onChange={(e) => update(it.key, { force: e.target.checked })}
                        />
                        それでも登録する（しない場合は「外す」で一覧から除いてください）
                      </label>
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {FIELDS.map((f) => (
                      <label
                        key={f.name}
                        className={`flex flex-col gap-0.5 ${"wide" in f && f.wide ? "sm:col-span-2" : ""}`}
                      >
                        <span className="text-xs font-bold text-sub">
                          {f.label}
                          {"required" in f && f.required && (
                            <span className="ml-1 text-danger">必須</span>
                          )}
                        </span>
                        <input
                          type={"type" in f ? f.type : "text"}
                          value={it.values[f.name] ?? ""}
                          disabled={it.status === "saving"}
                          onChange={(e) =>
                            update(it.key, {
                              values: { ...it.values, [f.name]: e.target.value },
                            })
                          }
                          className={inputClass}
                        />
                        {it.fieldErrors[f.name] && (
                          <span className="text-xs text-danger">{it.fieldErrors[f.name]}</span>
                        )}
                      </label>
                    ))}
                  </div>
                  {it.fieldErrors.received_at && (
                    <p className="text-xs text-danger">受領日: {it.fieldErrors.received_at}</p>
                  )}
                  {it.fieldErrors.tags && (
                    <p className="text-xs text-danger">タグ: {it.fieldErrors.tags}</p>
                  )}
                </>
              )}
            </div>

            {it.status !== "created" && it.status !== "saving" && (
              <button
                type="button"
                onClick={() => remove(it.key)}
                className="self-start text-xs text-muted underline hover:text-danger"
              >
                外す
              </button>
            )}
          </li>
        ))}
      </ol>

      {!allDone && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white px-4 py-3 shadow-[0_-4px_16px_rgba(0,40,50,0.08)]">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <span className="text-sm text-sub">
              {created > 0 && `登録済み ${created} 件 / `}未登録 {toSave.length} 件
            </span>
            <div className="flex-1" />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={saving || items.length >= BULK_MAX}
              className="h-11 whitespace-nowrap rounded-lg border border-line bg-white px-3 text-sm text-sub hover:bg-paper disabled:opacity-50 sm:px-4"
            >
              写真を追加
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                if (!e.target.files) return;
                const added = addFiles(e.target.files);
                e.target.value = "";
                // 追加した分だけ読み取る
                void readAll(added);
              }}
            />
            <button
              type="button"
              onClick={save}
              disabled={saving || reading > 0 || toSave.length === 0}
              className="flex h-11 items-center gap-2 rounded-lg bg-cta px-6 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {saving && <Spinner />}
              {saving
                ? "登録中..."
                : reading > 0
                  ? "読み取り中..."
                  : `${toSave.length} 件をまとめて登録`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
