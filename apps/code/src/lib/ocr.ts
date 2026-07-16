import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import type { OcrFields } from "@/lib/types";

// Claude API の vision が受け付ける形式（HEIC は非対応 → OCR 失敗として手入力へ）
const VISION_MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type VisionMediaType = (typeof VISION_MEDIA_TYPES)[number];

const OCR_TOOL: Anthropic.Tool = {
  name: "record_card_fields",
  description: "名刺から読み取った項目を記録する",
  input_schema: {
    type: "object",
    properties: {
      name: { type: ["string", "null"], description: "氏名" },
      name_kana: {
        type: ["string", "null"],
        description: "氏名のふりがな（ひらがな）。印字がなければ氏名から推定する",
      },
      company: { type: ["string", "null"], description: "会社名" },
      department: { type: ["string", "null"], description: "部署" },
      title: { type: ["string", "null"], description: "役職" },
      email: { type: ["string", "null"], description: "メールアドレス" },
      phone: {
        type: ["string", "null"],
        description: "会社の電話番号（TEL・代表・直通・FAX 以外の固定電話）",
      },
      phone_mobile: {
        type: ["string", "null"],
        description:
          "携帯電話番号（携帯・Mobile 表記のもの。日本では 070/080/090 で始まることが多い）",
      },
      address: { type: ["string", "null"], description: "住所" },
    },
    required: [
      "name",
      "name_kana",
      "company",
      "department",
      "title",
      "email",
      "phone",
      "phone_mobile",
      "address",
    ],
  },
};

const PROMPT =
  "この画像は日本語の名刺です。記載されている項目を読み取って record_card_fields で記録してください。" +
  "ふりがなが印字されていない場合は氏名から推定してひらがなで返してください。" +
  "電話番号は会社の固定電話（phone）と携帯電話（phone_mobile）を区別してください。FAX 番号は記録しないでください。" +
  "ロゴや装飾文字、キャッチコピーは無視してください。読み取れない項目は null にしてください。";

export function parseOcrToolInput(input: unknown): OcrFields {
  const obj = (typeof input === "object" && input !== null ? input : {}) as Record<
    string,
    unknown
  >;
  const pick = (key: string): string | null => {
    const v = obj[key];
    if (typeof v !== "string") return null;
    const t = v.trim();
    return t === "" ? null : t;
  };
  return {
    name: pick("name"),
    name_kana: pick("name_kana"),
    company: pick("company"),
    department: pick("department"),
    title: pick("title"),
    email: pick("email"),
    phone: pick("phone"),
    phone_mobile: pick("phone_mobile"),
    address: pick("address"),
  };
}

export async function extractFieldsFromImage(
  imageBase64: string,
  mediaType: string,
): Promise<OcrFields | null> {
  if (!VISION_MEDIA_TYPES.includes(mediaType as VisionMediaType)) return null;

  const client = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
    timeout: 30_000,
    maxRetries: 1,
  });

  try {
    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      tools: [OCR_TOOL],
      tool_choice: { type: "tool", name: "record_card_fields" },
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mediaType as VisionMediaType,
                data: imageBase64,
              },
            },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    });

    const toolUse = response.content.find((block) => block.type === "tool_use");
    if (!toolUse) return null;
    return parseOcrToolInput(toolUse.input);
  } catch {
    return null;
  }
}
