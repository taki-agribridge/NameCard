// ボタンや見出しの横に出す小さな回転アイコン。色は border-* で渡す（既定は白）
export function Spinner({ className = "border-white" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-t-transparent ${className}`}
    />
  );
}
