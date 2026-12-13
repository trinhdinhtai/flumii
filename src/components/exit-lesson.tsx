"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useTouchLayout } from "@/hooks/use-touch-layout";
import { cn } from "@/lib/utils";

/** How the mascot feels: pleading at first, glad on Học tiếp, teary on Thoát. */
type Mood = "plead" | "glad" | "sad";

const TITLE = "Rời bàn học sớm vậy sao?";

/**
 * The way out of a lesson under way, asking the Learner first whether they
 * mean it: in a dialog, or on a phone or upright tablet in a drawer from the bottom,
 * as Chọn kiểu học does,, which a
 * swipe down puts away. The mascot peeks over the top edge, its paws on the
 * edge, and pleads; pointed at Học tiếp it beams, pointed at Thoát it cries.
 */
export function ExitLesson({
  open,
  onOpenChange,
  label,
  triggerClassName,
  backHref,
  exitNote,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What the way out says to screen readers. */
  label: string;
  triggerClassName: string;
  backHref: string;
  exitNote: string;
}) {
  const touch = useTouchLayout();
  const [mood, setMood] = useState<Mood>("plead");
  // Học tiếp is focused first, though it stands second, so Enter never leaves by mistake.
  const stayRef = useRef<HTMLButtonElement>(null);
  const moodOn = (next: Mood) => ({
    onPointerEnter: () => setMood(next),
    onPointerLeave: () => setMood("plead"),
  });

  const leave = (
    <Link
      href={backHref}
      className={buttonVariants({
        variant: "outline",
        size: "lg",
        className: "h-11 text-base hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive",
      })}
      {...moodOn("sad")}
    >
      Vẫn thoát
    </Link>
  );
  const stayClass = "h-11 text-base";

  if (touch) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerTrigger aria-label={label} className={triggerClassName}>
          <X />
        </DrawerTrigger>
        <DrawerContent initialFocus={stayRef} className="overflow-visible">
          <PeekingMascot mood={mood} />
          <DrawerHeader className="mx-auto w-full max-w-lg pt-5">
            <DrawerTitle className="text-lg font-semibold tracking-tight text-balance">{TITLE}</DrawerTitle>
            <DrawerDescription className="text-pretty">{exitNote}</DrawerDescription>
          </DrawerHeader>
          <div className="mx-auto grid w-full max-w-lg grid-cols-2 gap-2 p-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {leave}
            <DrawerClose
              ref={stayRef}
              render={<Button size="lg" className={stayClass} />}
              {...moodOn("glad")}
            >
              Học tiếp
            </DrawerClose>
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogTrigger aria-label={label} className={triggerClassName}>
        <X />
      </AlertDialogTrigger>
      <AlertDialogContent
        initialFocus={stayRef}
        className="gap-0 overflow-visible px-6 pt-7 pb-6 text-center data-[size=default]:sm:max-w-sm"
      >
        <PeekingMascot mood={mood} />
        <AlertDialogTitle className="text-lg font-semibold tracking-tight text-balance">{TITLE}</AlertDialogTitle>
        <AlertDialogDescription className="mt-1.5 text-pretty">{exitNote}</AlertDialogDescription>
        <div className="mt-6 grid grid-cols-2 gap-2">
          {leave}
          <AlertDialogCancel ref={stayRef} variant="default" size="lg" className={stayClass} {...moodOn("glad")}>
            Học tiếp
          </AlertDialogCancel>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/*
 * The mascot's face, from src/app/not-found.tsx, cut off at the top edge of
 * the card or drawer so it rises from behind it, with its two paws on the edge.
 * Its face and colours stay the same in both themes, as in the app icon.
 * Nothing moves under prefers-reduced-motion.
 */
function PeekingMascot({ mood }: { mood: Mood }) {
  return (
    // As a drawer closes, the mascot ducks behind its edge and fades, so it is
    // gone before the drawer has slid off the screen; it stands above the
    // drawer's top, so the drawer's own slide would leave it showing.
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 transition-opacity duration-200 group-data-ending-style/drawer-popup:opacity-0"
    >
      {/* Clipped at the edge, so the mascot rises from behind it. */}
      <div className="absolute bottom-0 left-1/2 w-24 -translate-x-1/2 [clip-path:inset(-50%_-50%_0_-50%)]">
        <svg
          viewBox="56 38 128 104"
          className="h-auto w-full overflow-visible transition-transform duration-200 ease-in group-data-ending-style/drawer-popup:translate-y-full"
        >
          <defs>
            <radialGradient id="ex-body" cx="45%" cy="35%" r="65%" fx="42%" fy="30%">
              <stop offset="0%" stopColor="#d49120" />
              <stop offset="55%" stopColor="#bf7c0f" />
              <stop offset="88%" stopColor="#a66705" />
              <stop offset="100%" stopColor="#915802" />
            </radialGradient>
            <radialGradient id="ex-face" cx="48%" cy="40%" r="58%">
              <stop offset="0%" stopColor="#f9cd57" />
              <stop offset="75%" stopColor="#f7c64d" />
              <stop offset="100%" stopColor="#f5c34b" />
            </radialGradient>
            <clipPath id="ex-faceClip">
              <path d="M 60,172 C 59,144 63,124 67,108 C 71,92 73,78 82,66 C 91,54 104,49 120,49 C 136,49 149,54 158,66 C 167,78 169,92 173,108 C 177,124 181,144 180,172 Z" />
            </clipPath>
          </defs>

          <g className="origin-[120px_142px] motion-safe:animate-peek">
            <path
              d="M 60,204 L 60,172 C 59,144 63,124 67,108 C 71,92 73,78 82,66 C 91,54 104,49 120,49 C 136,49 149,54 158,66 C 167,78 169,92 173,108 C 177,124 181,144 180,172 L 180,204 Z"
              fill="url(#ex-body)"
            />
            <path d="M114 51.5C114 44.5 119 40.5 125 41.5C122 43.5 121 46.5 123 50.5Z" fill="#d49120" />
            <path d="M77 95C77 72 97 63 120 63C143 63 163 72 163 95C163 113 145 122 120 122C95 122 77 113 77 95Z" fill="url(#ex-face)" />
            <g clipPath="url(#ex-faceClip)">
              <path d="M 66,86 C 78,81 96,82 103,89 C 107,93 105,100 98,103.5 C 89,107.5 76,110 64,107 Z" fill="#c88616" />
              <path d="M 174,86 C 162,81 144,82 137,89 C 133,93 135,100 142,103.5 C 151,107.5 164,110 176,107 Z" fill="#c28012" />
            </g>
            {/* Cheeks: warmer when it beams. */}
            <g fill="#e59e38" className={cn("transition-opacity duration-300", mood === "glad" ? "opacity-90" : "opacity-55")}>
              <ellipse cx="83" cy="108" rx="6" ry="3.2" />
              <ellipse cx="157" cy="108" rx="6" ry="3.2" />
            </g>
            <Face mood={mood} />
          </g>
        </svg>
      </div>

      {/* Its paws on the edge, holding on. */}
      <Paw className="left-[calc(50%-3.25rem)]" delay="700ms" />
      <Paw className="left-[calc(50%+1.75rem)] -scale-x-100" delay="780ms" />

      {/* A heart floats up when it beams. */}
      {mood === "glad" && (
        <svg
          viewBox="0 0 24 24"
          className="absolute bottom-14 left-[calc(50%+2.5rem)] w-5 fill-rose-400 motion-safe:animate-[heart-float_900ms_ease-out_both]"
        >
          <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.5 1.2 4.3 2.4.8-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21Z" />
        </svg>
      )}
    </div>
  );
}

/** The logo's ω mouth. */
const OMEGA_MOUTH =
  "M112 97.2C110.9 98.2 110.6 100.2 111.2 102C112.1 104.9 115.6 105.8 117.8 104.2C119.2 103.2 120 101.6 120 100.6C120 101.6 120.8 103.2 122.2 104.2C124.4 105.8 127.9 104.9 128.8 102C129.4 100.2 129.1 98.2 128 97.2";

/** Eyes, brows, mouth and tears, as the mascot feels. */
function Face({ mood }: { mood: Mood }) {
  const ink = "#3a2208";
  const line = { stroke: "#4d300b", strokeWidth: 2.8, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;

  if (mood === "glad") {
    return (
      <g>
        {/* Eyes shut in a smile, ^ ^. */}
        <path d="M81 97Q89.5 86 98 97" {...line} stroke={ink} strokeWidth={3.6} />
        <path d="M142 97Q150.5 86 159 97" {...line} stroke={ink} strokeWidth={3.6} />
        {/* The logo's ω mouth, kept as it is. */}
        <path d={OMEGA_MOUTH} {...line} />
      </g>
    );
  }

  if (mood === "sad") {
    return (
      <g>
        {/* Brows pulled steeply up in the middle. */}
        <path d="M78 88Q88 85 98 75" {...line} strokeWidth={3.4} />
        <path d="M142 75Q152 85 162 88" {...line} strokeWidth={3.4} />
        {/* Eyes squeezed shut, crying. */}
        <path d="M81 92Q89.5 100 98 92" {...line} stroke={ink} strokeWidth={3.6} />
        <path d="M142 92Q150.5 100 159 92" {...line} stroke={ink} strokeWidth={3.6} />
        {/* Tears streaming down both cheeks. */}
        <g fill="#7cc4f2" className="motion-safe:animate-[tear-stream_900ms_ease-in-out_infinite]">
          <path d="M83 97Q80 106 82 121H90Q91 106 88 97Z" />
          <path d="M152 97Q149 106 150 121H158Q160 106 157 97Z" />
        </g>
        {/* A wailing mouth, open and turned down. */}
        <path d="M110 110Q110 99 120 99Q130 99 130 110Q125 107 120 107Q115 107 110 110Z" fill="#4d300b" />
        <path d="M115 108.4Q120 105.6 125 108.4Q120 107.4 115 108.4Z" fill="#e2725b" />
      </g>
    );
  }

  return (
    <g>
      {/* Brows raised in the middle: a sad, pleading look. */}
      <path d="M79 87Q88 84 97 77" {...line} strokeWidth={3.2} />
      <path d="M143 77Q152 84 161 87" {...line} strokeWidth={3.2} />
      {/* Big wet eyes, their upper lids drooping at the outer corners. */}
      <g fill={ink}>
        <ellipse cx="89.5" cy="96" rx="7.8" ry="8.6" />
        <ellipse cx="150.5" cy="96" rx="7.8" ry="8.6" />
      </g>
      <path d="M80 92Q84 86 92 87" {...line} stroke="#c88616" strokeWidth={3.4} />
      <path d="M148 87Q156 86 160 92" {...line} stroke="#c28012" strokeWidth={3.4} />
      <g fill="#ffffff">
        <circle cx="92.4" cy="93.2" r="3.3" />
        <circle cx="153.4" cy="93.2" r="3.3" />
        <circle cx="86.8" cy="99.4" r="1.6" />
        <circle cx="147.8" cy="99.4" r="1.6" />
      </g>
      {/* Tears welling on the lower lids, one about to fall. */}
      <path d="M82.5 102Q89.5 106.5 96.5 102" {...line} stroke="#9fd6f7" strokeWidth={2.2} />
      <path d="M143.5 102Q150.5 106.5 157.5 102" {...line} stroke="#9fd6f7" strokeWidth={2.2} />
      <path
        d="M84 104Q81.5 108.5 81.5 110A2.6 2.6 0 0 0 86.5 110Q86.5 108.5 84 104Z"
        fill="#7cc4f2"
        className="motion-safe:animate-[tear-drop_2.4s_ease-in_infinite]"
      />
      {/* A small, wobbly frown. */}
      <path d="M113 107Q116.5 102 120 104.5Q123.5 102 127 107" {...line} />
    </g>
  );
}

/** One paw on the card's edge, with its three claws over it. */
function Paw({ className, delay }: { className: string; delay: string }) {
  return (
    <svg
      viewBox="0 0 24 14"
      className={cn("absolute -top-1.5 w-6 motion-safe:animate-[bubble-pop_320ms_cubic-bezier(0.34,1.56,0.64,1)_both]", className)}
      style={{ animationDelay: delay }}
    >
      <rect x="1" y="1" width="22" height="10" rx="5" fill="#a66705" />
      <g stroke="#fff3cf" strokeWidth="1.6" strokeLinecap="round">
        <path d="M7 7v5.5" />
        <path d="M12 7v6" />
        <path d="M17 7v5.5" />
      </g>
    </svg>
  );
}
