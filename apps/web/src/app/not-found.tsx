import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Không tìm thấy trang · Flumii",
};

/**
 * The 404 page for any address Flumii does not have, and for notFound()
 * where no closer not-found.tsx catches it. "404" is written large, with
 * the mascot as its 0, all sitting on the Quiet Desk as on the offline
 * page.
 */
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-center sm:px-6">
      {/* Hovered or touched, the mascot shakes its head and its bubble jumps. */}
      <div aria-hidden className="group relative flex flex-col items-center">
        {/* Clipped at the desk's edge, so the mascot rises from behind it. */}
        <div className="flex items-end gap-1 px-2 [clip-path:inset(-50%_-50%_0_-50%)] sm:gap-2">
          <Four />
          <WonderingMascot />
          <Four delay="120ms" />
        </div>
        {/* The desk runs on past the 4s, to leave room for its things. */}
        <div className="h-3 w-[calc(100%+6rem)] rounded-full bg-muted ring-1 ring-border sm:w-[calc(100%+10rem)]" />
        <Books />
        <MugAndPencil />
      </div>

      <h1 className="mt-8 text-2xl font-semibold tracking-tight text-balance">
        <span className="sr-only">Lỗi 404: </span>
        Không tìm thấy trang này
      </h1>
      <p className="mt-2 max-w-sm text-sm text-pretty text-muted-foreground">
        Flumii lục khắp bàn học mà chẳng thấy đâu. Có thể đường dẫn bị gõ nhầm, hoặc trang đã được dời đi.
      </p>
      <Link href="/" className={buttonVariants({ className: "mt-6" })}>
        Về trang chủ
      </Link>
    </main>
  );
}

/*
 * The things on the desk: solid, flat shapes in the mascot's own golden
 * browns and yellows (its body, its face, the "Aa" card it holds in
 * public/mascot-chao.svg): its deeper tones on light grounds, so they
 * stand out from the frost, and its brighter ones on dark grounds. Decoration only. They drop onto the desk
 * just after the 4s.
 */

/** Two books lying one on the other, at the desk's left end. */
function Books() {
  return (
    <svg
      viewBox="0 0 48 30"
      className="absolute bottom-3 -left-[2.75rem] w-11 motion-safe:animate-drop-in sm:-left-[4.5rem] sm:w-16"
      style={{ animationDelay: "220ms" }}
    >
      <rect x="2" y="17" width="42" height="12" rx="2" className="fill-[#9e6406] dark:fill-[#bf7c0f]" />
      <rect x="36" y="19" width="7" height="8" rx="1" fill="#fffaf0" />
      <rect x="9" y="17" width="4" height="12" className="fill-[#704101] dark:fill-[#915802]" />
      <rect x="6" y="5" width="36" height="12" rx="2" className="fill-[#d49120] dark:fill-[#f7c242]" />
      <rect x="7" y="7" width="7" height="8" rx="1" fill="#fffaf0" />
      <rect x="32" y="5" width="4" height="12" className="fill-[#a66705] dark:fill-[#dfa736]" />
    </svg>
  );
}

/** A mug, with a pencil lying beside it, at the desk's right end. */
function MugAndPencil() {
  return (
    <svg
      viewBox="0 0 60 30"
      className="absolute -right-12 bottom-3 w-12 motion-safe:animate-drop-in sm:-right-20 sm:w-[4.5rem]"
      style={{ animationDelay: "300ms" }}
    >
      <path d="M3 24.5L27 21.5L28 26L4 29Z" className="fill-[#d49120] dark:fill-[#f7c242]" />
      <path d="M27 21.5L32.5 23.2L28 26Z" className="fill-[#f5c34b] dark:fill-[#ffea96]" />
      <path d="M31 22.8L32.5 23.2L31.4 23.9Z" fill="#3a2208" />
      <path d="M3 24.5L6.5 24.1L7.5 28.6L4 29Z" className="fill-[#9e6406] dark:fill-[#e59e38]" />
      <path d="M54 14H56Q60 14 60 18V18.5Q60 22.5 56 22.5H54" fill="none" className="stroke-[#915802] dark:stroke-[#bf7c0f]" strokeWidth="3.5" />
      <path d="M38 10H55V25Q55 29 51 29H42Q38 29 38 25Z" className="fill-[#d49120] dark:fill-[#f9cd57]" />
      <rect x="38" y="15" width="17" height="3.5" className="fill-[#915802] dark:fill-[#bf7c0f]" />
    </svg>
  );
}

/**
 * A 4 of the big "404", dropping onto the desk, after `delay`. In the
 * golden brown of the mascot's own body, so "4 0 4" reads as one piece:
 * the deep brown on light grounds, the yellow of its face on dark ones.
 */
function Four({ delay }: { delay?: string }) {
  return (
    <span
      className="text-[6.5rem] leading-[0.78] font-semibold tracking-tighter text-[#9e6406] motion-safe:animate-drop-in sm:text-[8.5rem] dark:text-[#f5c34b]"
      style={{ animationDelay: delay }}
    >
      4
    </span>
  );
}

/**
 * The mascot's face, the 0 of "404", wide-eyed where the app icon dozes. It
 * peeks up from behind the desk and then looks about now and then; its
 * "?" bubble pops out and sways. Hovered, it shakes its head and the
 * bubble jumps. None of it moves under prefers-reduced-motion. The face
 * and the Desk Amber bubble keep their colours in both themes, as in the
 * app icon.
 */
function WonderingMascot() {
  return (
    <svg viewBox="56 38 128 134" className="h-auto w-24 overflow-visible sm:w-32">
      <defs>
        <radialGradient id="nf-body3D" cx="45%" cy="35%" r="65%" fx="42%" fy="30%">
          <stop offset="0%" stopColor="#d49120" />
          <stop offset="55%" stopColor="#bf7c0f" />
          <stop offset="88%" stopColor="#a66705" />
          <stop offset="100%" stopColor="#915802" />
        </radialGradient>
        <radialGradient id="nf-face3D" cx="48%" cy="40%" r="58%">
          <stop offset="0%" stopColor="#f9cd57" />
          <stop offset="75%" stopColor="#f7c64d" />
          <stop offset="100%" stopColor="#f5c34b" />
        </radialGradient>
        <linearGradient id="nf-eyePatchLeft" x1="0%" y1="0%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#d29020" />
          <stop offset="100%" stopColor="#c28012" />
        </linearGradient>
        <linearGradient id="nf-eyePatchRight" x1="100%" y1="0%" x2="0%" y2="50%">
          <stop offset="0%" stopColor="#cc8a1b" />
          <stop offset="100%" stopColor="#bc7a0e" />
        </linearGradient>
        <clipPath id="nf-faceClip">
          <path d="M 60,172 C 59,144 63,124 67,108 C 71,92 73,78 82,66 C 91,54 104,49 120,49 C 136,49 149,54 158,66 C 167,78 169,92 173,108 C 177,124 181,144 180,172 Z" />
        </clipPath>
      </defs>

      {/* The body runs on below the desk's edge, where it is clipped, so no gap
          shows when the head tilts; it turns about the point where it meets the desk. */}
      <g className="origin-[120px_172px] group-hover:motion-safe:animate-head-shake">
      <g className="origin-[120px_172px] motion-safe:animate-peek">
        <path d="M 60,204 L 60,172 C 59,144 63,124 67,108 C 71,92 73,78 82,66 C 91,54 104,49 120,49 C 136,49 149,54 158,66 C 167,78 169,92 173,108 C 177,124 181,144 180,172 L 180,204 Z" fill="url(#nf-body3D)" />
        <path d="M114 51.5C114 44.5 119 40.5 125 41.5C122 43.5 121 46.5 123 50.5Z" fill="#d49120" />
        <path d="M77 95C77 72 97 63 120 63C143 63 163 72 163 95C163 113 145 122 120 122C95 122 77 113 77 95Z" fill="url(#nf-face3D)" />
        <g clipPath="url(#nf-faceClip)">
          <path d="M 66,86 C 78,81 96,82 103,89 C 107,93 105,100 98,103.5 C 89,107.5 76,110 64,107 Z" fill="url(#nf-eyePatchLeft)" />
          <path d="M 174,86 C 162,81 144,82 137,89 C 133,93 135,100 142,103.5 C 151,107.5 164,110 176,107 Z" fill="url(#nf-eyePatchRight)" />
        </g>
        {/* Bewildered and sweet: the big glinting eyes of public/mascot-chao.svg,
            wide open, with the logo's ω mouth and warm cheeks. */}
        <g fill="#e59e38" opacity="0.55">
          <ellipse cx="83" cy="108" rx="6" ry="3.2" />
          <ellipse cx="157" cy="108" rx="6" ry="3.2" />
        </g>
        <g fill="#3a2208">
          <ellipse cx="89.5" cy="94.5" rx="7.13" ry="7.99" />
          <ellipse cx="150.5" cy="94.5" rx="7.13" ry="7.99" />
        </g>
        <g fill="#ffffff">
          <circle cx="91.9" cy="91.5" r="2.59" />
          <circle cx="152.9" cy="91.5" r="2.59" />
          <circle cx="87.2" cy="97.8" r="1.3" />
          <circle cx="148.2" cy="97.8" r="1.3" />
        </g>
        <path d="M112 97.2C110.9 98.2 110.6 100.2 111.2 102C112.1 104.9 115.6 105.8 117.8 104.2C119.2 103.2 120 101.6 120 100.6C120 101.6 120.8 103.2 122.2 104.2C124.4 105.8 127.9 104.9 128.8 102C129.4 100.2 129.1 98.2 128 97.2" stroke="#4d300b" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
      </g>

      <g className="origin-[164px_62px] group-hover:motion-safe:animate-bubble-jump">
      <g className="origin-[164px_62px] motion-safe:animate-wonder">
        <path
          d="M162 18H202Q212 18 212 28V50Q212 60 202 60H180L168 72V60H162Q152 60 152 50V28Q152 18 162 18Z"
          fill="#906309"
          stroke="#fff3cf"
          strokeWidth="6"
          strokeLinejoin="round"
          paintOrder="stroke"
        />
        <path
          d="M174 32C174 26 189 24 189 33C189 38 182 39 182 44"
          fill="none"
          stroke="#fffaf0"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M182 52h.01" fill="none" stroke="#fffaf0" strokeWidth="6" strokeLinecap="round" />
      </g>
      </g>
    </svg>
  );
}
