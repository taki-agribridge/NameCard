"use client";

import { useState } from "react";
import { createCard } from "@/actions/cards";
import { CardForm } from "@/components/card-form";
import { ImageUpload, type UploadOutcome } from "@/components/image-upload";
import type { Tag } from "@/lib/types";

export function NewCardFlow({ allTags }: { allTags: Tag[] }) {
  const [outcome, setOutcome] = useState<UploadOutcome | null>(null);

  if (!outcome) {
    return <ImageUpload onDone={setOutcome} />;
  }

  const { fields, imagePath, ocrError } = outcome;
  return (
    <CardForm
      initial={
        fields
          ? {
              name: fields.name ?? "",
              name_kana: fields.name_kana ?? "",
              company: fields.company ?? "",
              department: fields.department ?? "",
              title: fields.title ?? "",
              email: fields.email ?? "",
              phone: fields.phone ?? "",
              phone_mobile: fields.phone_mobile ?? "",
              address: fields.address ?? "",
            }
          : undefined
      }
      allTags={allTags}
      imagePath={imagePath}
      notice={fields ? "OCR の読み取り結果です。内容を確認してください" : ocrError}
      submit={createCard}
      submitLabel="登録する"
      cancelHref="/"
    />
  );
}
