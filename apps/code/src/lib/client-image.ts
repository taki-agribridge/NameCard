// ブラウザ側でだけ使う画像処理（名刺の単票登録・一括登録で共通）

// Server Action の body 上限（4MB）に収めるため送信前に縮小する。
// HEIC もデコードできれば JPEG に変換され、OCR 対象になる。失敗時は元ファイルのまま送る。
export async function compressImage(file: File): Promise<File> {
  const MAX_DIM = 2000;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_DIM / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8),
    );
    if (!blob) return file;
    if (blob.size >= file.size && file.type !== "image/heic") return file;
    return new File([blob], "card.jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}
