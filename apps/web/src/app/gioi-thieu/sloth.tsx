// The sloth of public/mascot-chao.svg, cut into parts so
// each section of the introduction page can show it doing that section's work.
// Its colours stay the same in both themes. Nothing moves under
// prefers-reduced-motion.
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import "./sloth.css";

export type Mood = "awake" | "curious" | "glad" | "caring" | "asleep";

/** Drawn before the arm, so the closed hand covers the pole where it holds it. */
function Flag() {
  return (
    <g strokeLinecap="round">
      <path d="M20 113L40 12" stroke="#7d4a02" strokeWidth="4" />
      <path d="M40 13C51 7 59 19 69 14C74 12 78 11 82 12L76 26L81 40C69 36 63 47 53 42C47 39 42 39 35 41Z" fill="#d9694f" />
      <circle cx="40.3" cy="10.5" r="3.5" fill="#f7c64d" />
    </g>
  );
}

/** The left half of the pack and its straps are the right half turned over. */
const HALVES = [undefined, "matrix(-1 0 0 1 240 0)"];

/** The pack itself, square behind the back. The sloth is seen from the front, so
    only the edges show, the same on both sides: the lid over the shoulders, a
    strap pulling the load in, and a stretch pocket at the hip. */
function Pack() {
  return (
    // Sized to peek out past the shoulders, not to stand wider than the sloth.
    <g strokeLinecap="round" strokeLinejoin="round" transform="translate(120 188) scale(0.92 0.84) translate(-120 -188)">
      {HALVES.map((transform, half) => (
        <g key={half} transform={transform}>
          <path d="M119 78H164C180 78 189 90 192 106L200 160C202 182 194 196 176 196H119Z" fill="#5b7be0" />
          <path d="M184 112L193 112L200 160C202 182 194 196 176 196C188 180 190 150 184 112Z" fill="#4562c4" />
          <path d="M180 150Q193 146 202 151L201 178C200 188 195 193 186 193H180Z" fill="#3650ac" />
          <path d="M181 151Q193 147 201.5 151.5" stroke="#2c3f94" strokeWidth="4" fill="none" />
          <path d="M176 134L194 131" stroke="#2c3f94" strokeWidth="4" />
          <path d="M119 68H160C182 68 194 82 198 108C199 115 195 119 188 119H119Z" fill="#4562c4" />
          <path d="M164 74C179 77 187 88 191 106" stroke="#8ea6f2" strokeWidth="3" fill="none" />
        </g>
      ))}
    </g>
  );
}

/** Its straps: padded over the shoulders, then a narrow webbing that runs back
    under the arms from a buckle. Cut to the body's outline, so they go round it. */
function Straps({ url }: { url: (name: string) => string }) {
  const pad = "M184 104C164 108 150 126 151 148";
  const webbing = "C154 166 170 176 196 178";
  return (
    <g fill="none" clipPath={url("bodyClip")}>
      <path d="M86 141H154" stroke="#2c3f94" strokeWidth="4.5" />
      {HALVES.map((transform, half) => (
        <g key={half} transform={transform}>
          <path d={pad + webbing} stroke="#754502" strokeWidth="13" opacity="0.25" transform="translate(0 3)" />
          <path d={"M151 148" + webbing} stroke="#2c3f94" strokeWidth="6" />
          <path d={pad} stroke="#2c3f94" strokeWidth="16" strokeLinecap="round" />
          <path d={pad} stroke="#5b7be0" strokeWidth="11" strokeLinecap="round" />
          <path d={pad} stroke="#b9c8fa" strokeWidth="1.4" strokeDasharray="3.5 3" />
          {/* The other paw rests on the buckle of the first half. */}
          {transform && (
            <rect x="144" y="150" width="15" height="9" rx="2.5" fill="#fffaf0" stroke="#2c3f94" strokeWidth="2.5" />
          )}
        </g>
      ))}
      <rect x="111" y="135" width="18" height="12" rx="3.5" fill="#fffaf0" stroke="#2c3f94" strokeWidth="2.5" />
      <path d="M120 136V146" stroke="#2c3f94" strokeWidth="2" />
    </g>
  );
}

export function Sloth({
  mood = "awake",
  wave = false,
  headphones = false,
  holding,
  bun = false,
  backpack = false,
  flag = false,
  peek = false,
  say,
  viewBox,
  className,
}: {
  mood?: Mood;
  /** Its left arm raised, waving, rather than resting. */
  wave?: boolean;
  headphones?: boolean;
  holding?: "card" | "pencil";
  bun?: boolean;
  /** A walker's pack on its back. */
  backpack?: boolean;
  /** A guide's flag in the waving hand, so only with `wave`. */
  flag?: boolean;
  /** Only the head and two paws, over the edge of what it is set on. */
  peek?: boolean;
  /** What it says in its cloud: its hand-lettered greeting, or lines of text. */
  say?: "hello" | string[];
  viewBox: string;
  className?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const url = (name: string) => `url(#${id}${name})`;

  const head = (
    <>
      <g>
        <path d="M67 108C71 92 73 78 82 66C91 54 104 49 120 49C136 49 149 54 158 66C167 78 169 92 173 108C177 124 187 146 188 174C189 206 162 222 120 222C78 222 51 206 52 174C53 146 63 124 67 108Z" fill={url('body3D')} />
        <path d="M120 134C145 134 162 152 162 178C162 203 145 215 120 215C95 215 78 203 78 178C78 152 95 134 120 134Z" fill={url('face3D')} />
        <path d="M77 95C77 72 97 63 120 63C143 63 163 72 163 95C163 113 145 122 120 122C95 122 77 113 77 95Z" fill={url('face3D')} />
        <g clipPath={url('faceClip')}>
          <path d="M 66,86 C 78,81 96,82 103,89 C 107,93 105,100 98,103.5 C 89,107.5 76,110 64,107 Z" fill={url('eyePatchLeft')} />
          <path d="M 174,86 C 162,81 144,82 137,89 C 133,93 135,100 142,103.5 C 151,107.5 164,110 176,107 Z" fill={url('eyePatchRight')} />
        </g>
        <g fill="#e59e38" className={cn("transition-opacity duration-300", mood === "glad" ? "opacity-90" : "opacity-0")}>
          <ellipse cx="83" cy="108" rx="6" ry="3.2" />
          <ellipse cx="157" cy="108" rx="6" ry="3.2" />
        </g>
        <Eyes mood={mood} />
        <path d={OMEGA} {...line} />
      </g>
    </>
  );

  const restingArm = (
    <g>
      <path d="M150 131C147 134 143 137 141 139C137 143 136 148 138 153L145 153C144 148 146 144 150 139C152 137 154 134 155 131Z" fill="#704101" opacity="0.42" filter={url('tightShadow')} />
      <path d="M170 100C172 104 172.6 106 173 108C175 116 176.3 126 176 136C177 144 174 153 167 157C161 160.5 149 160.5 143 156C138.5 152.5 139 146 144 141C149 136 154 127 156 117C158 110 163 103 170 100Z" fill={url('rightArm3D')} mask={url('armMask')} />
      <path d="M146.5 150.5Q147.5 154 150 156.5M152.5 152Q153.5 155.5 156 158" stroke="#7d4a02" strokeWidth="1.3" strokeLinecap="round" fill="none" opacity="0.65" />
    </g>
  );

  return (
    <svg aria-hidden viewBox={viewBox} className={cn("h-auto overflow-visible", className)}>
      <defs>
        <radialGradient id={id + 'body3D'} cx="45%" cy="35%" r="65%" fx="42%" fy="30%">
          <stop offset="0%" stopColor="#d49120" />
          <stop offset="55%" stopColor="#bf7c0f" />
          <stop offset="88%" stopColor="#a66705" />
          <stop offset="100%" stopColor="#915802" />
        </radialGradient>
        <radialGradient id={id + 'face3D'} cx="48%" cy="40%" r="58%">
          <stop offset="0%" stopColor="#f9cd57" />
          <stop offset="75%" stopColor="#f7c64d" />
          <stop offset="100%" stopColor="#f5c34b" />
        </radialGradient>
        <linearGradient id={id + 'eyePatchLeft'} x1="0%" y1="0%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#d29020" />
          <stop offset="100%" stopColor="#c28012" />
        </linearGradient>
        <linearGradient id={id + 'eyePatchRight'} x1="100%" y1="0%" x2="0%" y2="50%">
          <stop offset="0%" stopColor="#cc8a1b" />
          <stop offset="100%" stopColor="#bc7a0e" />
        </linearGradient>
        <radialGradient id={id + 'leftArm3D'} cx="35%" cy="35%" r="68%">
          <stop offset="0%" stopColor="#d69422" />
          <stop offset="60%" stopColor="#bc790c" />
          <stop offset="100%" stopColor="#965b03" />
        </radialGradient>
        <radialGradient id={id + 'rightArm3D'} cx="62%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#d49120" />
          <stop offset="65%" stopColor="#b87609" />
          <stop offset="100%" stopColor="#915702" />
        </radialGradient>
        <radialGradient id={id + 'bun3D'} cx="42%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#ffea96" />
          <stop offset="55%" stopColor="#fdd675" />
          <stop offset="88%" stopColor="#f0bd4d" />
          <stop offset="100%" stopColor="#dfa736" />
        </radialGradient>
        <linearGradient id={id + 'band3D'} gradientUnits="userSpaceOnUse" x1="90" y1="42" x2="140" y2="96">
          <stop offset="0%" stopColor="#6fc3c1" />
          <stop offset="55%" stopColor="#3d9b9d" />
          <stop offset="100%" stopColor="#277579" />
        </linearGradient>
        <radialGradient id={id + 'cup3D'} cx="42%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#86d3cf" />
          <stop offset="55%" stopColor="#3f9fa1" />
          <stop offset="100%" stopColor="#246e73" />
        </radialGradient>
        <radialGradient id={id + 'cushion3D'} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#2c5f66" />
          <stop offset="100%" stopColor="#173f46" />
        </radialGradient>
        <radialGradient id={id + 'cloud'} gradientUnits="userSpaceOnUse" cx="135" cy="-20" r="75">
          <stop offset="0%" stopColor="#ffe074" />
          <stop offset="100%" stopColor="#f7c242" />
        </radialGradient>
        <filter id={id + 'softShadow'} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id={id + 'tightShadow'} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
        {/* A slow fade would let the strap of the pack show through the arm. */}
        <linearGradient id={id + 'armFadeG'} gradientUnits="userSpaceOnUse" x1="0" y1={backpack ? 107 : 104} x2="0" y2={backpack ? 111 : 128}>
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="100%" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <mask id={id + 'armMask'} maskUnits="userSpaceOnUse" x="120" y="80" width="80" height="100">
          <rect x="120" y="80" width="80" height="100" fill={url('armFadeG')} />
        </mask>
        <clipPath id={id + "bodyClip"}>
          <path d="M67 108C71 92 73 78 82 66C91 54 104 49 120 49C136 49 149 54 158 66C167 78 169 92 173 108C177 124 187 146 188 174C189 206 162 222 120 222C78 222 51 206 52 174C53 146 63 124 67 108Z" />
        </clipPath>
        <clipPath id={id + 'faceClip'}>
          <path d="M 60,172 C 59,144 63,124 67,108 C 71,92 73,78 82,66 C 91,54 104,49 120,49 C 136,49 149,54 158,66 C 167,78 169,92 173,108 C 177,124 181,144 180,172 Z" />
        </clipPath>
      </defs>
      {peek ? (
        <>
          <clipPath id={id + "edge"}>
            <rect x="20" y="0" width="200" height="134" />
          </clipPath>
          <g clipPath={url("edge")}>
            {head}
            {headphones && <Phones url={url} />}
          </g>
          <Paw x={74} />
          <Paw x={140} />
        </>
      ) : (
        <g key={mood === "glad" ? "glad" : "still"} className={mood === "glad" ? "sloth-cheer" : undefined}>
          {backpack && <Pack />}
          {wave && (
            <g transform="translate(66 114)"><g className="sloth-arm"><g transform="translate(-66 -114)">
              {flag && <Flag />}
              <path d="M76 100L76 137L63 137C45 131.8 29 120 23.5 103C20.5 93 20 84 20 75C20 65 25.5 57.5 33.5 57.5C41.5 57.5 47 64.5 46.5 73.5C46.2 79.5 47.5 83.5 51 88.5C55.5 95 62 102 67.2 106.8Z" fill={url('leftArm3D')} />
              {flag ? (
                // Seen from the back, the fingers closed round the pole.
                <path d="M21 69Q26 67 31 69M20.5 76Q26 74 31.5 76M21.5 83Q26.5 81 31.5 83" stroke="#7d4a02" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.7" />
              ) : (
                <>
                  <ellipse cx="33.4" cy="74.5" rx="6.6" ry="6" fill={url('face3D')} />
                  <path d="M29.6 58.8Q29 62 29.8 65M37.4 58.8Q38 62 37.2 65" stroke="#7d4a02" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.65" />
                </>
              )}
              <path className="sloth-swish" d="M13.5 63Q10.5 69.5 11.5 76.5M7 59.5Q2.5 69 4 79" stroke="#c28012" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            </g></g></g>
          )}
          {head}
          {backpack && <Straps url={url} />}
          <g>
            <ellipse cx="156" cy="212" rx="21" ry="9" fill="#754502" opacity="0.35" filter={url('softShadow')} />
            <path d="M133 217C133 208 143 203 156 203C170 203 180 208.5 180 217C180 224.5 171 228 156.5 228C142 228 133 224.5 133 217Z" fill={url('leftArm3D')} />
            <path d="M60 217C60 208 70 203 84 203C97 203 107 208 107 217C107 224.5 98 228 83.5 228C69 228 60 224.5 60 217Z" fill={url('leftArm3D')} />
            <path d="M150 221.5Q149.4 225 150.4 227M159 221.5Q159.6 225 158.8 227" stroke="#7d4a02" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.65" />
          </g>
          {holding === "card" && (
            <g transform="translate(149 173) rotate(-7)">
              <rect x="-29" y="-18" width="60" height="43" rx="6.5" fill="#9e6406" opacity="0.4" filter={url('softShadow')} />
              <rect x="-30" y="-21" width="60" height="43" rx="6.5" fill="#fffaf0" />
              <g transform="translate(-19.5 -13.5) scale(0.36)" stroke="#906309" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none">
                <path d="M20 70L38 20L56 70M27 53H49" />
                <path d="M93 42V70M93 56C93 47.5 87.5 42 79.5 42C71.5 42 66 48 66 56C66 64 71.5 70 79.5 70C87.5 70 93 64.5 93 56" />
              </g>
            </g>
          )}
          {!wave && <g transform="translate(240 0) scale(-1 1)">{restingArm}</g>}
          {holding === "pencil" && <Pencil />}
          {restingArm}
          {headphones && <Phones url={url} />}
          {bun && (
            <g transform="translate(-10 2)">
              <ellipse cx="98" cy="190" rx="14" ry="24" transform="rotate(-15 98 190)" fill="#9e6406" opacity="0.42" filter={url('softShadow')} />
              <g transform="translate(67 224)"><g className="sloth-bun"><g transform="translate(-67 -224)">
                <path d="M67 154C70 158 76 162 84 166C98 174 106 188 105 204C104 218 90 224 67 224C44 224 30 218 29 204C28 188 36 174 50 166C58 162 64 158 67 154Z" fill={url('bun3D')} />
                <g transform="translate(0 -10)">
                  <path d="M46 197.5Q51 199 56 197.5M78 197.5Q83 199 88 197.5" stroke="#4d300b" strokeWidth="2.4" strokeLinecap="round" fill="none" />
                  <path d="M61.4 202.3C60.6 203.1 60.4 204.5 60.8 205.8C61.5 208 64 208.6 65.4 207.5C66.5 206.7 67 205.6 67 204.9C67 205.6 67.5 206.7 68.6 207.5C70 208.6 72.5 208 73.2 205.8C73.6 204.5 73.4 203.1 72.6 202.3" stroke="#4d300b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  <circle cx="44" cy="208" r="5.5" fill="#e59e38" opacity="0.5" />
                  <circle cx="90" cy="208" r="5.5" fill="#e59e38" opacity="0.5" />
                </g>
              </g></g></g>
            </g>
          )}
        </g>
      )}
      {mood === "asleep" && (
        <g stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" className="text-muted-foreground">
          <path className="sloth-doze" d="M178 62H190L178 76H190" />
          <path className={cn("sloth-doze", "sloth-later")} d="M198 38H214L198 56H214" />
        </g>
      )}
      {say && (
        <g transform="translate(110 41)">
          <g className="max-lg:scale-150">
            <g key={String(say)} className="sloth-bubble">
              <g transform="translate(-110 -41)">
                <g fill={url('cloud')}>
                  <circle cx="110" cy="5" r="15" />
                  <circle cx="129" cy="-3" r="19" />
                  <circle cx="152" cy="-6" r="21" />
                  <circle cx="176" cy="-2" r="19" />
                  <circle cx="193" cy="6" r="15" />
                  <circle cx="167" cy="9" r="18" />
                  <circle cx="141" cy="10" r="18" />
                  <circle cx="121" cy="10" r="14" />
                  <path d="M108 12C111 24 111 34 106 41C118 39 128 33 135 24L135 8Z" />
                </g>
                {say === "hello" ? (
                  <g transform="rotate(-3 151 4)" stroke="#75500f" strokeLinecap="round" strokeLinejoin="round" fill="none">
                    <g transform="translate(104.8 -5.3) scale(0.0372)" strokeWidth="44">
                      <path d="M62 358V162H166M62 262H148M238 162V358M318 237V298C318 336 340 358 372 358C404 358 426 336 426 298V237M426 237V358M518 358V237M518 286C518 256 530 237 557 237C584 237 596 256 596 286V358M596 286C596 256 608 237 635 237C662 237 674 256 674 286V358M758 237V358M833 237V358M758 160H758.1M833 160H833.1" />
                    </g>
                    <path transform="translate(141.3 8) scale(0.5)" strokeWidth="3.2" d="M7.9 -7.4A4.5 4.5 0 1 0 7.9 -1.6M13.5 -14V0M13.5 -4.8C13.5 -7.5 15 -9 17.2 -9C19.4 -9 20.9 -7.6 20.9 -5V0M35.5 -4.5A4.5 4.5 0 1 1 26.5 -4.5A4.5 4.5 0 1 1 35.5 -4.5M35.5 -9V0M29 -16L32.2 -13.6M50.0 -4.5A4.5 4.5 0 1 1 41.0 -4.5A4.5 4.5 0 1 1 50.0 -4.5" />
                    <path transform="translate(142.3 8) scale(0.5)" strokeWidth="3.2" d="M59 -14V0M68.0 -4.5A4.5 4.5 0 1 1 59.0 -4.5A4.5 4.5 0 1 1 68.0 -4.5M82.5 -4.5A4.5 4.5 0 1 1 73.5 -4.5A4.5 4.5 0 1 1 82.5 -4.5M82.5 -9V0M78 5.4H78.01M88.5 -9V0M88.5 -4.8C88.5 -7.5 90 -9 92.2 -9C94.4 -9 95.9 -7.6 95.9 -5V0M102.5 -14V-5.5M102.5 0H102.51" />
                  </g>
                ) : (
                  <text
                    transform="rotate(-3 151 4)"
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="600"
                    fill="#5f3f08"
                  >
                    {(say as string[]).map((text, i, all) => (
                      <tspan key={text} x="152" y={8 + (i - (all.length - 1) / 2) * 14}>
                        {text}
                      </tspan>
                    ))}
                  </text>
                )}
              </g>
            </g>
          </g>
        </g>
      )}
    </svg>
  );
}

const line = { stroke: "#4d300b", strokeWidth: 2.8, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
const ink = "#3a2208";

/** The logo's ω mouth, the same in every mood. */
const OMEGA =
  "M112 97.2C110.9 98.2 110.6 100.2 111.2 102C112.1 104.9 115.6 105.8 117.8 104.2C119.2 103.2 120 101.6 120 100.6C120 101.6 120.8 103.2 122.2 104.2C124.4 105.8 127.9 104.9 128.8 102C129.4 100.2 129.1 98.2 128 97.2";

function Eyes({ mood }: { mood: Mood }): ReactNode {
  if (mood === "glad") {
    return <path d="M81 97Q89.5 86 98 97M142 97Q150.5 86 159 97" {...line} stroke={ink} strokeWidth={3.6} />;
  }
  if (mood === "asleep") {
    return <path d="M81 94Q89.5 100 98 94M142 94Q150.5 100 159 94" {...line} stroke={ink} strokeWidth={3.2} />;
  }
  return (
    <>
      {mood === "caring" && <path d="M80 86Q88 83 96 78M144 78Q152 83 160 86" {...line} />}
      {mood === "curious" && <path d="M143 80Q151 74 159 79" {...line} />}
      {/* Curious, it looks over at the card beside it. */}
      <g transform={mood === "curious" ? "translate(3 -1)" : undefined}>
        <g transform="translate(120 94.5)"><g className="sloth-eyes"><g transform="translate(-120 -94.5)">
          <g fill="#3a2208">
            <ellipse cx="89.5" cy="94.5" rx="6.6" ry="7.4" />
            <ellipse cx="150.5" cy="94.5" rx="6.6" ry="7.4" />
          </g>
          <g fill="#ffffff">
            <circle cx="91.9" cy="91.5" r="2.4" />
            <circle cx="152.9" cy="91.5" r="2.4" />
            <circle cx="87.2" cy="97.8" r="1.2" />
            <circle cx="148.2" cy="97.8" r="1.2" />
          </g>
        </g></g></g>
      </g>
    </>
  );
}

function Phones({ url }: { url: (name: string) => string }) {
  return (
    <g>
      <path d="M58 90C62 62 90 46 120 46C150 46 178 62 182 90" stroke={url('band3D')} strokeWidth="6.5" strokeLinecap="round" fill="none" />
      <path d="M88 51.8C98 47.4 109 45.2 120 45.2" stroke="#d3f1ee" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.75" />
      <g>
        <rect x="64" y="83" width="11" height="31" rx="5.5" fill="#754502" opacity="0.4" filter={url('tightShadow')} />
        <rect x="61" y="81" width="11.5" height="32" rx="5.75" fill={url('cushion3D')} />
        <rect x="49" y="83.5" width="15.5" height="27" rx="7.75" fill={url('cup3D')} />
        <path d="M54 90.5V98" stroke="#d3f1ee" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
      </g>
      <g transform="translate(240 0) scale(-1 1)">
        <rect x="64" y="83" width="11" height="31" rx="5.5" fill="#754502" opacity="0.4" filter={url('tightShadow')} />
        <rect x="61" y="81" width="11.5" height="32" rx="5.75" fill={url('cushion3D')} />
        <rect x="49" y="83.5" width="15.5" height="27" rx="7.75" fill={url('cup3D')} />
        <path d="M54 90.5V98" stroke="#d3f1ee" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
      </g>
    </g>
  );
}

/** Held in its right hand, the tip down to the paper. */
function Pencil() {
  return (
    <g transform="translate(154 146) rotate(28)">
      <path d="M-5.5 30L0 43L5.5 30Z" fill="#fff3cf" />
      <path d="M-2 38L0 43L2 38Z" fill={ink} />
      <rect x="-5.5" y="-34" width="11" height="64" fill="#3d9b9d" />
      <rect x="-5.5" y="-34" width="4" height="64" fill="#6fc3c1" />
      <rect x="-5.5" y="-38" width="11" height="5" fill="#d3f1ee" />
      <rect x="-5.5" y="-46" width="11" height="9" rx="3" fill="#e2725b" />
    </g>
  );
}

function Paw({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 126)`}>
      <rect width="28" height="14" rx="7" fill="#a66705" />
      <path d="M8 8v6M14 8v7M20 8v6" stroke="#fff3cf" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}
