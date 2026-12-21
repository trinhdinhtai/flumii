import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The English paths the app used before its paths were in Vietnamese, kept
  // so old bookmarks and sign-in emails still land on the right page.
  async redirects() {
    return [
      { source: "/sign-in", destination: "/dang-nhap", permanent: true },
      { source: "/learn/decks", destination: "/tu-vung", permanent: true },
      // Curated Decks used to be listed for Enrollment at /hoc/bo-tu.
      { source: "/hoc/bo-tu", destination: "/tu-vung", permanent: true },
      { source: "/learn/review", destination: "/tu-vung/on-tap", permanent: true },
      // Ôn tập moved into Từ vựng, the only part of the app it reviews.
      { source: "/hoc/on-tap", destination: "/tu-vung/on-tap", permanent: true },
      // Từ vựng của tôi became Sổ tay từ vựng.
      { source: "/tu-vung/cua-toi/:path*", destination: "/tu-vung/so-tay/:path*", permanent: true },
      // Từ điển was a page before it opened over any page. Not permanent, so
      // the address can be a page again.
      { source: "/tu-vung/tu-dien", destination: "/tu-vung", permanent: false },
      { source: "/learn/progress", destination: "/hoc/tien-do", permanent: true },
      { source: "/learn", destination: "/", permanent: true },
      // Trang chủ, once Hôm nay, moved from /hoc to /.
      { source: "/hoc", destination: "/", permanent: true },
      { source: "/admin", destination: "/quan-ly", permanent: true },
      // Từ vựng moved out of /hoc. Old Deck pages, named by the Deck's slug,
      // are sent on by src/app/(khung)/hoc/tu-vung/[khoa-hoc]/[bo-tu].
      { source: "/hoc/tu-vung", destination: "/tu-vung", permanent: true },
      // A Course filtered to one level is now that level's page.
      {
        source: "/hoc/tu-vung/:course",
        has: [{ type: "query", key: "trinh-do", value: "(?<level>.+)" }],
        destination: "/tu-vung/:course/:level",
        permanent: true,
      },
      { source: "/hoc/tu-vung/:course", destination: "/tu-vung/:course", permanent: true },
      // Luyện chính tả became Luyện nghe.
      { source: "/luyen-chinh-ta/:path*", destination: "/luyen-nghe/:path*", permanent: true },
      { source: "/quan-ly/luyen-chinh-ta/:path*", destination: "/quan-ly/luyen-nghe/:path*", permanent: true },
      // Tìm bạn became the name box of the Bạn bè page; ?q= is passed on.
      { source: "/ban-be/tim-kiem", destination: "/ban-be", permanent: true },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
