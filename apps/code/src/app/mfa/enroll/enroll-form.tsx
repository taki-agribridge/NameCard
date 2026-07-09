"use client";

import { useEffect, useState } from "react";
import { enrollTotp, type EnrollResult } from "@/actions/auth";
import { MfaCodeForm } from "@/components/mfa-code-form";

export function EnrollForm() {
  const [result, setResult] = useState<EnrollResult | null>(null);

  useEffect(() => {
    enrollTotp().then(setResult);
  }, []);

  if (!result) {
    return <p className="text-center text-sm text-muted">QR コードを準備しています...</p>;
  }

  if ("error" in result) {
    return (
      <p className="rounded-lg bg-danger-light px-4 py-3 text-sm text-danger">{result.error}</p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm leading-relaxed text-muted">
        Google Authenticator などの認証アプリで以下の QR コードをスキャンし、表示された
        6桁コードを入力してください。
      </p>
      <div className="flex justify-center">
        {/* Supabase が返す QR コード（SVG データ URL） */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={result.qrCode} alt="TOTP QR コード" className="h-44 w-44 rounded-lg border border-line bg-white p-2" />
      </div>
      <details className="text-xs text-muted">
        <summary className="cursor-pointer">QR コードをスキャンできない場合</summary>
        <p className="mt-2">
          認証アプリに次のセットアップキーを手動で入力してください:
          <code className="mt-1 block break-all rounded bg-paper px-2 py-1 font-mono text-ink">
            {result.secret}
          </code>
        </p>
      </details>
      <MfaCodeForm factorId={result.factorId} />
    </div>
  );
}
