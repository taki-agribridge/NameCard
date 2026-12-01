"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import type { CreateCardResult } from "@/actions/cards";
import { Spinner } from "@/components/spinner";
import { formatDate } from "@/lib/format";
import type { DuplicateCandidate, Tag } from "@/lib/types";
import { todayInTokyo } from "@/lib/validation";

export type CardFormValues = {
  name: string;
  name_kana: string;
  company: string;
  department: string;
  title: string;
  email: string;
  phone: string;
  phone_mobile: string;
  address: string;
  received_at: string;
  memo: string;
  tags: string[];
};

function Field({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-bold text-sub">
        {label}
        {required && <span className="ml-1 text-danger">必須</span>}
      </span>
      {children}
      {error && <span className="text-xs text-danger">{error}</span>}
    </label>
  );
}

const inputClass =
  "h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus:border-accent";

export function CardForm({
  initial,
  allTags,
  imagePath,
  notice,
  submit,
  submitLabel,
  cancelHref,
}: {
  initial?: Partial<CardFormValues>;
  allTags: Tag[];
  imagePath: string | null;
  notice?: string | null;
  submit: (formData: FormData) => Promise<CreateCardResult>;
  submitLabel: string;
  cancelHref: string;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[] | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>(initial?.tags ?? []);
  const [newTag, setNewTag] = useState("");
  const [pending, startTransition] = useTransition();
  const lastSubmission = useRef<FormData | null>(null);

  const toggleTag = (name: string) => {
    setSelectedTags((prev) =>
      prev.includes(name) ? prev.filter((t) => t !== name) : [...prev, name],
    );
  };

  const addNewTag = () => {
    const name = newTag.trim();
    if (!name) return;
    if (!selectedTags.includes(name)) setSelectedTags((prev) => [...prev, name]);
    setNewTag("");
  };

  const run = (formData: FormData) => {
    startTransition(async () => {
      const result = await submit(formData);
      // 成功時は redirect が投げられるためここへは戻らない
      setErrors("fieldErrors" in result ? result.fieldErrors : {});
      setFormError("error" in result ? result.error : null);
      setDuplicates("duplicates" in result ? result.duplicates : null);
      if ("duplicates" in result || "error" in result) window.scrollTo({ top: 0 });
    });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.delete("tags");
    for (const tag of selectedTags) formData.append("tags", tag);
    if (imagePath) formData.set("image_path", imagePath);
    lastSubmission.current = formData;
    run(formData);
  };

  const forceSubmit = () => {
    if (!lastSubmission.current) return;
    lastSubmission.current.set("force", "true");
    run(lastSubmission.current);
  };

  const others = allTags.filter((t) => !selectedTags.includes(t.name)).map((t) => t.name);

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {duplicates && (
        <div className="flex flex-col gap-3 rounded-xl border border-cta bg-white p-4">
          <p className="text-sm font-bold text-cta">
            同じ名刺が既に登録されている可能性があります
          </p>
          <ul className="flex flex-col gap-1">
            {duplicates.map((d) => (
              <li key={d.id} className="text-sm text-sub">
                <Link
                  href={`/cards/${d.id}`}
                  target="_blank"
                  className="text-primary underline hover:opacity-80"
                >
                  {d.name} / {d.company}
                  {d.title && `（${d.title}）`}
                </Link>
                <span className="ml-2 text-xs text-faint">
                  {formatDate(d.created_at)} 登録
                  {d.created_by_name && ` / ${d.created_by_name}`}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={forceSubmit}
              disabled={pending}
              className="h-10 rounded-lg bg-cta px-4 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              このまま登録する
            </button>
            <Link href="/" className="text-sm text-muted underline hover:text-ink">
              登録をやめる
            </Link>
          </div>
        </div>
      )}

      {formError && (
        <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">{formError}</p>
      )}
      {notice && (
        <p className="rounded-lg bg-primary-light px-4 py-3 text-sm text-primary">{notice}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="氏名" required error={errors.name}>
          <input name="name" defaultValue={initial?.name ?? ""} className={inputClass} />
        </Field>
        <Field label="ふりがな" error={errors.name_kana}>
          <input name="name_kana" defaultValue={initial?.name_kana ?? ""} className={inputClass} />
        </Field>
        <Field label="会社名" required error={errors.company}>
          <input name="company" defaultValue={initial?.company ?? ""} className={inputClass} />
        </Field>
        <Field label="部署" error={errors.department}>
          <input
            name="department"
            defaultValue={initial?.department ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="役職" error={errors.title}>
          <input name="title" defaultValue={initial?.title ?? ""} className={inputClass} />
        </Field>
        <Field label="メールアドレス" error={errors.email}>
          <input
            type="email"
            name="email"
            defaultValue={initial?.email ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="電話番号（会社）" error={errors.phone}>
          <input type="tel" name="phone" defaultValue={initial?.phone ?? ""} className={inputClass} />
        </Field>
        <Field label="携帯番号" error={errors.phone_mobile}>
          <input
            type="tel"
            name="phone_mobile"
            defaultValue={initial?.phone_mobile ?? ""}
            className={inputClass}
          />
        </Field>
        <Field label="受領日" error={errors.received_at}>
          <input
            type="date"
            name="received_at"
            defaultValue={initial?.received_at ?? todayInTokyo()}
            max={todayInTokyo()}
            className={inputClass}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="住所" error={errors.address}>
            <input name="address" defaultValue={initial?.address ?? ""} className={inputClass} />
          </Field>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold text-sub">タグ{errors.tags && (
          <span className="ml-2 font-normal text-danger">{errors.tags}</span>
        )}</span>
        <div className="flex flex-wrap gap-2">
          {selectedTags.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => toggleTag(name)}
              className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-white hover:opacity-90"
            >
              {name} ×
            </button>
          ))}
          {others.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => toggleTag(name)}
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
                addNewTag();
              }
            }}
            placeholder="新しいタグを追加"
            className={`${inputClass} w-48`}
          />
          <button
            type="button"
            onClick={addNewTag}
            className="h-10 rounded-lg border border-line bg-white px-4 text-sm text-sub hover:bg-paper"
          >
            追加
          </button>
        </div>
      </div>

      <Field label="メモ" error={errors.memo}>
        <textarea
          name="memo"
          defaultValue={initial?.memo ?? ""}
          rows={4}
          className="rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent"
        />
      </Field>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="flex h-11 items-center gap-2 rounded-lg bg-cta px-8 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
        >
          {pending && <Spinner />}
          {pending ? "保存中..." : submitLabel}
        </button>
        <Link href={cancelHref} className="text-sm text-muted underline hover:text-ink">
          キャンセル
        </Link>
      </div>
    </form>
  );
}
