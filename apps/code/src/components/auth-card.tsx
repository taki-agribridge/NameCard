import Image from "next/image";

export function AuthCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-3">
          <Image src="/logo-ab.png" alt="Agri Bridge" width={36} height={36} />
          <span className="text-lg font-black text-primary">アグリブリッジ 名刺管理</span>
        </div>
        <div className="rounded-2xl border border-line bg-white p-8 shadow-sm">
          <h1 className="mb-6 text-center text-xl font-bold text-ink">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
