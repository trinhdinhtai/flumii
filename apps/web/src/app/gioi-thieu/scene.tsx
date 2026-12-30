// The place the sloth lives, behind the top of the
// introduction page. By day in the light theme, by night in the dark one; the
// shapes and motion are in scene.css. Nothing moves under prefers-reduced-motion.
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import "./scene.css";

const LEAF = "M0 0C-15 -24 -15 -58 0 -92C15 -58 15 -24 0 0Z";
const FERN = [-78, -54, -30, -8, 16, 40, 66];

/** [x %, y %, size px] of the stars, clear of the words on the left. */
const STARS = [
  [6, 5, 3], [18, 3, 2], [31, 7, 3], [43, 4, 2], [50, 16, 3], [56, 8, 2], [60, 26, 3], [64, 5, 3], [71, 3, 2],
  [79, 6, 3], [97, 34, 3], [95, 52, 2], [52, 36, 2], [61, 44, 2],
];

/** [x %, y %, delay s] of the fireflies, over the hills. */
const FIREFLIES = [
  [7, 76, 0], [16, 84, 1.4], [27, 70, 2.3], [36, 88, 0.7], [58, 74, 1.9], [63, 90, 3.1], [94, 80, 1.1],
];

const COLOURS_BY_DAY = "[--below:#e6f2f0] dark:[--below:#11212a] [--sky:#d9eeec] [--orb:#ffe7a3] [--far:#c5e2de] [--middle:#a5d0cb] [--near:#7fb9b4] [--leaf-dark:#3f8d8d] [--leaf-light:#5aa5a3]";
const COLOURS_BY_NIGHT =
  "dark:[--sky:#17333b] dark:[--orb:#f7e6b0] dark:[--far:#1a3a42] dark:[--middle:#16313a] dark:[--near:#102730] dark:[--leaf-dark:#0b1d24] dark:[--leaf-light:#14313a]";

const COLOURS_AT_DUSK = "[--below:var(--background)] [--sky-top:#fdf1e1] dark:[--sky-top:var(--background)] [--sky:#fbe3c6] [--orb:#ffc46b] [--far:#e6d3bb] [--middle:#b4c5b9] [--near:#83aaa5] [--leaf-dark:#3a7f80] [--leaf-light:#5a9a98]";

/** By dusk it closes the page: the sun is down in the middle, and the words,
    which are in the middle too, keep the sky above them clear. */
export function Scene({ dusk = false }: { dusk?: boolean }) {
  const stars = dusk ? STARS.filter(([x]) => x < 22 || x > 78) : STARS;
  return (
    <div aria-hidden className={cn("scene-scene", dusk ? COLOURS_AT_DUSK : COLOURS_BY_DAY, COLOURS_BY_NIGHT)}>
      <div className="hidden dark:block">
        {stars.map(([x, y, size], i) => (
          <span
            key={i}
            className={cn("scene-star", y < 40 && "max-lg:hidden")}
            style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, animationDelay: `${(i % 5) * 0.8}s` }}
          />
        ))}
      </div>
      <div className={cn("scene-sun", dusk && "scene-sunset", "dark:hidden")} />
      <div className={cn("scene-moon", dusk && "scene-moonrise", "hidden dark:block")} />
      <Cloud className={dusk ? "top-[30%] left-[8%] w-44 max-lg:hidden" : "top-[41%] left-[3%] w-20 sm:w-32 lg:top-[12%] lg:left-[43%] lg:w-36"} />
      <Cloud className={cn("max-lg:hidden", dusk ? "top-[15%] left-[80%] w-36" : "top-[4%] left-[56%] w-24")} slow />

      <svg viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" className="scene-land">
        <path
          className="scene-far"
          d="M0 178C140 92 262 96 392 158C520 218 640 116 800 92C976 66 1080 172 1210 150C1310 132 1382 98 1440 108V420H0Z"
        />
        <path
          className="scene-middle"
          d="M0 262C180 196 330 236 486 262C668 292 780 194 960 206C1140 218 1252 290 1440 222V420H0Z"
        />
        <path className="scene-near" d="M0 372C240 322 470 334 720 344C980 354 1190 322 1440 352V420H0Z" />
      </svg>
      <Fern className="-bottom-2 -left-10 w-52 sm:w-72" />
      <Fern className="-right-12 -bottom-2 w-52 sm:w-72" />
      {/* The ground ends on a rolling edge, in the colour of what comes below. */}
      <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="absolute -bottom-1 -left-1 h-9 w-[calc(100%+0.5rem)] sm:h-15">
        <path fill="var(--below)" d="M0 34C220 4 430 8 700 26C980 45 1200 40 1440 14V60H0Z" />
      </svg>

      <div className="hidden dark:block">
        {FIREFLIES.map(([x, y, delay], i) => (
          <span key={i} className="scene-firefly" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${delay}s` }} />
        ))}
      </div>
    </div>
  );
}

function Fern({ className }: { className: string }) {
  return (
    <svg viewBox="-110 -110 220 120" className={cn("absolute", className)}>
      {FERN.map((turn, i) => (
        <path
          key={turn}
          d={LEAF}
          transform={`rotate(${turn}) scale(${1 + (i % 3) * 0.1})`}
          className={i % 2 ? "scene-leafLight" : "scene-leafDark"}
        />
      ))}
    </svg>
  );
}

function Cloud({ className, slow = false }: { className: string; slow?: boolean }) {
  return (
    <svg viewBox="0 -10 120 54" className={cn("scene-cloud", slow && "scene-slow", "dark:hidden", className)}>
      <path d="M22 42A15 15 0 0 1 22 13A23 23 0 0 1 65 10A17 17 0 0 1 95 18A12 12 0 0 1 98 42Z" />
    </svg>
  );
}

const COLOURS = ["#f2b12e", "#3d9b9d", "#e2725b", "#f9cd57", "#86d3cf"];

/** Paper falling once over the top of the page, when the three Words are done. */
export function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
      {Array.from({ length: 44 }, (_, i) => (
        <span
          key={i}
          className="scene-paper"
          style={
            {
              left: `${(i * 37) % 100}%`,
              background: COLOURS[i % COLOURS.length],
              width: 7 + (i % 3) * 2,
              height: i % 2 ? 7 : 14,
              animationDelay: `${(i % 11) * 70}ms`,
              "--drift": `${((i * 53) % 120) - 60}px`,
              "--turn": `${360 + ((i * 97) % 540)}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
