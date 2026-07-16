import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // 名刺写真のアップロード用。クライアント側で縮小するが、縮小できない環境の保険
      // （Vercel のリクエスト上限 4.5MB の範囲内に収める）
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;
