const TOKYO = "Asia/Tokyo";

export function formatDate(iso: string | null): string {
  if (!iso) return "−";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "−";
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: TOKYO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "−";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "−";
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: TOKYO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatRelative(iso: string | null, now: Date = new Date()): string {
  if (!iso) return "−";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "−";
  const diffMs = now.getTime() - d.getTime();
  if (diffMs < 0) return formatDate(iso);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "たった今";
  if (minutes < 60) return `${minutes}分前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}時間前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}日前`;
  return formatDate(iso);
}
