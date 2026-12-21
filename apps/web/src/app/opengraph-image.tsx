import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { DESCRIPTION, DESCRIPTION_LINES, SLOGAN } from "./slogan";

// The picture a shared link shows in Messenger, Facebook, Zalo and the like:
// set at the root, so every page has it unless a segment sets its own.
export const alt = `Flumii - ${SLOGAN}. ${DESCRIPTION}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Be Vietnam Pro as TTF, cut to the letters drawn. ImageResponse reads no
 * woff2 (the files in public/fonts), so the font comes from Google Fonts, as
 * next/font's do at build time.
 */
async function loadFont(weight: 500 | 600, text: string): Promise<ArrayBuffer> {
  const url = `https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@${weight}&text=${encodeURIComponent(text)}`;
  const css = await (await fetch(url)).text();
  const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
  if (!src) throw new Error(`Không tải được font Be Vietnam Pro ${weight}`);
  return (await fetch(src)).arrayBuffer();
}

export default async function Image() {
  const [logo, semibold, medium] = await Promise.all([
    readFile(join(process.cwd(), "public/logo-flumii.svg")),
    loadFont(600, SLOGAN),
    loadFont(500, DESCRIPTION),
  ]);
  const logoSrc = `data:image/svg+xml;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 40,
          background: "#f7f9fa",
          borderBottom: "16px solid #906309",
        }}
      >
        {/* viewBox 1294 × 412. ImageResponse draws only a plain <img>, never next/image. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} width={566} height={180} alt="" />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
          <div style={{ fontFamily: "Be Vietnam Pro", fontWeight: 600, fontSize: 60, color: "#1f3038" }}>
            {SLOGAN}
          </div>
          {/* Messenger shows no description under a link, so the picture carries it. */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              fontFamily: "Be Vietnam Pro",
              fontWeight: 500,
              fontSize: 32,
              lineHeight: 1.4,
              color: "#55666e",
            }}
          >
            {DESCRIPTION_LINES.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Be Vietnam Pro", data: semibold, weight: 600, style: "normal" },
        { name: "Be Vietnam Pro", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
