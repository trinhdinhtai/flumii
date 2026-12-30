---
name: Flumii
description: Học từ vựng tiếng Anh bằng lặp lại ngắt quãng, cho người Việt
colors:
  amber: "#906309"
  amber-deep: "#6b4807"
  amber-tint: "#f7eedb"
  frost: "#f7f9fa"
  paper: "#ffffff"
  slate-ink: "#1f3038"
  slate-muted: "#55666e"
  mist: "#ecf0f2"
  hairline: "#dde3e6"
  destructive: "#c81e1e"
  night-slate: "#0f1a1f"
  night-paper: "#17242a"
  night-ink: "#e3eaed"
  night-muted: "#9cadb4"
  night-mist: "#223239"
  night-hairline: "#2a3a41"
  night-stroke: "#34464e"
  night-amber: "#f2b12e"
  night-amber-ink: "#2b1a03"
  night-amber-wash: "#3a2a0b"
  night-amber-deep: "#f7d48a"
  night-destructive: "#f87171"
typography:
  display:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "3rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.375
  body:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Be Vietnam Pro, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
  term:
    fontFamily: "Bricolage Grotesque, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  pill: "26px"
spacing:
  card-sm: "12px"
  card: "16px"
  page-x: "16px"
  page-x-sm: "24px"
  page-x-md: "40px"
components:
  button-primary:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.paper}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
    typography: "{typography.body}"
  button-outline:
    backgroundColor: "{colors.frost}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
  button-outline-hover:
    backgroundColor: "{colors.mist}"
  button-secondary:
    backgroundColor: "{colors.mist}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
  button-ghost-hover:
    backgroundColor: "{colors.mist}"
    textColor: "{colors.slate-ink}"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.xl}"
    padding: "{spacing.card}"
  input:
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
    height: "32px"
  badge:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
    height: "20px"
    typography: "{typography.label}"
  nav-item-active:
    backgroundColor: "{colors.amber-tint}"
    textColor: "{colors.amber-deep}"
---

# Design System: Flumii

## Overview

**Creative North Star: "The Quiet Desk"**

Flumii is a clear, bright desk where the Learner sits down, does today's part and leaves. The ground is a cool frost white, the ink is a deep slate, and one amber does every bit of pointing: the next action, the current page, the focus ring. Nothing else competes for attention. Density is moderate and calm: small type, compact controls, generous page margins.

The system is shadcn/ui (base-nova style, base-ui primitives) tuned rather than replaced. Its personality comes from restraint and from the language: every word on screen is Vietnamese, set in Be Vietnam Pro so diacritics sit cleanly at every weight. Depth is flat; surfaces separate by tone and hairlines, never by shadow. The mascot, a golden-brown sloth, lives in the brand mark and the app icon (`apps/web/src/app/icon.svg`: the same drawing, cropped to the face and saying "Hi!" in a Desk Amber bubble, on a pale yellow tile), not in the working interface. The introduction page is the exception: there the sloth is the guide (see Introduction Page).

**Key Characteristics:**
- Cool frost ground, white paper surfaces, slate ink.
- One amber accent for action, selection and focus.
- Flat: hairline rings and tonal steps instead of shadows.
- Compact controls (32px), gently rounded (10px).
- Be Vietnam Pro at 400/500/600 for the interface; the English Word being learned alone in Bricolage Grotesque.
- A light theme and a dark one (the desk at night), chosen per device: Sáng, Tối or Theo thiết bị.

## Colors

A cool, low-chroma slate palette with a single amber voice.

### Primary
- **Desk Amber** (amber): primary buttons, links, focus ring, the sidebar's primary action and the logo's name and speech bubble. The one color that means "do this".
- **Deep Amber** (amber-deep): text on the amber tint, for the active sidebar item.
- **Amber Wash** (amber-tint): background of the current page in the sidebar.

### Neutral
- **Frost** (frost): page background.
- **Paper** (paper): cards, popovers, the sidebar rail.
- **Slate Ink** (slate-ink): all body and heading text.
- **Slate Muted** (slate-muted): secondary text, descriptions, placeholders.
- **Mist** (mist): secondary, muted and accent fills; hover backgrounds.
- **Hairline** (hairline): borders, input strokes, dividers.

### Avatar tints
- **Avatar 1–5** (avatar-1..avatar-5, each with a -foreground): the ground and letter of a Learner's letter avatar when they have no picture: quiet blue, teal, sage, violet and rose, picked by their name so the same person has the same tint everywhere. Never amber or red, which mean action and danger; never used for anything but these avatars. The dark theme has dimmed pairs of the same hues.

### Semantic
- **Destructive** (destructive): errors and dangerous actions, usually as a 10% tint behind destructive-colored text rather than a solid fill.

### Dark theme: the desk at night
The same Quiet Desk with the lamp low. The `.dark` tokens in `globals.css` map role for role onto the light ones:
- **Night Slate** (night-slate): page background, a deep slate from the family of Slate Ink. Also the status bar color when Flumii runs as an app.
- **Night Paper** (night-paper): cards, popovers, the sidebar rail; one step lighter than the ground.
- **Night Ink** (night-ink): all body and heading text, a very pale slate.
- **Night Muted** (night-muted): secondary text, descriptions, placeholders.
- **Night Mist** (night-mist): secondary, muted and accent fills; hover backgrounds.
- **Night Hairline** (night-hairline) and **Night Stroke** (night-stroke): borders and dividers; input strokes one step brighter.
- **Night Amber** (night-amber): Desk Amber brought up so it reads on the dark ground, with **Night Amber Ink** (night-amber-ink) as text on it. Still the only color for action, selection and focus.
- **Night Amber Wash** (night-amber-wash) and **Night Amber Deep** (night-amber-deep): the current page in the sidebar.
- **Night Destructive** (night-destructive): a lighter red that reads on the dark ground.

The app icon, the mascot and the confetti of a finished lesson keep their light-theme colors.

### Named Rules
**The One Amber Rule.** Amber marks action, selection and focus, nothing else. Never use it for decoration, headings or large fills beyond a primary button. The one exception is text that points at itself: the letters typed, in each match of the Dictionary, and the Word underlined in its example.

**The Paired Token Rule.** Every color token exists in both `:root` and `.dark`, and every one but the unset chart tokens is written in hex; and every text-on-ground pair reaches WCAG AA (4.5:1) in both themes. `apps/web/src/app/palette.test.ts` checks both. Use tokens, never named Tailwind colors or white/black, so a component is right in both themes.

**The Night Depth Rule.** In the dark theme, depth is still tone plus hairline: surfaces lift by being one step lighter, never by a shadow or a glow.

Chart tokens (`--chart-1..5`) are also untouched greyscale defaults; treat them as unset.

## Typography

**Display Font:** Be Vietnam Pro (via `next/font`, subsets latin + vietnamese)
**Body Font:** Be Vietnam Pro
**Term Font:** Bricolage Grotesque (via `next/font`, subset latin, `opsz` axis)
**Mono Font:** Google Sans Code (via `next/font`, subset latin)

**Character:** One humanist sans that handles Vietnamese diacritics cleanly; hierarchy comes from size and weight. The one exception is the English Word being learned: set large on a card, it takes a display face so the content to learn stands apart from the Vietnamese interface around it.

### Hierarchy
- **Display** (500, tracking -0.04em): the introduction page only. Its headline is up to 6rem, its section headings 3.75rem / 2.25rem on mobile.
- **Headline** (600, 1.5rem, tracking tight): page titles inside the app.
- **Title** (500, 1rem): card titles, section names.
- **Body** (400, 0.875rem): the workhorse; most UI text and descriptions. Inputs are 1rem on mobile to prevent zoom, 0.875rem from `md`.
- **Label** (500, 0.75rem): badges, meta and counts.
- **Term** (Bricolage Grotesque 700, 3rem / 2.25rem on mobile): the English Word on lesson and review cards (`font-term`), nothing else. Its IPA, example sentence and every smaller English word stay in Be Vietnam Pro, which has the IPA glyphs and reads better small.
- **Code** (Google Sans Code 500 to 600, 1.25rem in the boxes / 2.25rem when shown to copy): the six-digit sign-in code (`font-mono`), nothing else.

### Named Rules
**The Three Weights Rule.** Be Vietnam Pro loads only 400, 500 and 600. Never use 700 or above in it; emphasis comes from 600 at most. The Term face at 700 is the single exception.

## Layout

The Learner area (`/` when signed in, `/hoc`, `/tu-vung`, `/luyen-nghe`, `/ngu-phap`) is an inset frame on wide screens (`md` and up): a white sidebar with the page set into it as a frost panel and a fixed bottom tab bar on phones, with a mobile header carrying the brand, settings and sign-out. Study sessions (Ôn tập, a Passage being translated, a Dictation Lesson) leave the frame and go full screen. The Operator area (`/quan-ly`) has the same frame with its own five places (Khoá học, Bài đọc, Luyện nghe, Ngữ pháp, Đề viết) and Về trang học at the foot of the sidebar; its pages share the parts in `apps/web/src/app/quan-ly/content-parts.tsx`: a heading with the state, facts and actions, then white lists, tables and form panels. On phones a table keeps the name and the state, and the name's cell says the rest. Page content gets 16px side padding on phones, 24px from `sm`, 40px from `md`, and 24px/40px vertical padding. Visitors read `/ngu-phap` and its lessons in a frame of their own (`apps/web/src/app/khach/visitor-frame.tsx`): a sticky top bar with the brand, Ngữ pháp and Đăng nhập, the page at most 80rem wide, and a footer. The introduction page has bars and a width that match that frame. Text blocks cap their width (`max-w-xl`, `max-w-prose`) for readable line lengths. Bottom padding on phones reserves the tab bar height plus the safe-area inset.

## Elevation & Depth

Flat. No component uses a shadow. Cards separate from the frost ground by being white with a 1px ring at 10% ink; the page on wide screens is a frost panel set 8px into the white sidebar frame, with a 14px radius and the same ring; card footers step down to a 50% mist tint.

### Named Rules
**The No-Shadow Rule.** Depth is tone plus hairline. If something needs to stand out, make it white on frost or give it the amber, never a drop shadow.

## Shapes

Gently rounded throughout, from one base radius of 10px (`--radius: 0.625rem`): buttons and inputs 10px, small buttons 8px, cards 14px, badges fully pilled. The logo is the mascot beside the wordmark, with no tile. Borders are always 1px.

## Components

Compact and restrained: controls are small, quiet and consistent; the amber carries the weight.

### Buttons
- **Shape:** gently rounded (10px), 32px tall by default; 24/28/36px for xs/sm/lg.
- **Primary:** amber fill, white text, 500 weight, 10px horizontal padding. Hover fades to 80% amber.
- **Hover / Focus:** focus shows an amber border plus a 3px amber ring at 50%; pressing nudges the button down 1px.
- **Outline:** frost fill, hairline border, mist on hover.
- **Secondary / Ghost:** mist fill, or transparent turning mist on hover. Ghost is used for nav and header actions.
- **Destructive:** destructive text on a 10% destructive tint.
- **Disabled:** 50% opacity, no pointer events.

### Chips (Badges)
- **Style:** pill, 20px tall, 12px label type. Default is amber with white text; secondary is mist; outline is a hairline border.

### Cards / Containers
- **Corner Style:** 14px.
- **Background:** paper on the frost ground.
- **Shadow Strategy:** none; a 1px ring at 10% slate ink.
- **Border:** the ring only; footers add a top hairline and a mist tint.
- **Internal Padding:** 16px, or 12px for the small size.

### Inputs / Fields
- **Style:** 32px tall, 10px radius, hairline stroke, transparent fill.
- **Focus:** amber border plus 3px amber ring at 50%.
- **Error / Disabled:** destructive border and ring at 20%; disabled is a 50% hairline fill at 50% opacity.
- Selects, textareas and toggles follow the same stroke and focus language. Never native form controls.

### Navigation
- **Sidebar (md+):** inset: the sidebar sits flat on the white frame and the page is a frost panel set into it (14px radius, 10% ink ring). Brand at top, the places to study in the middle, Bạn bè apart from them at the bottom, the account menu at the foot behind a hairline. The current page is an amber-wash item with deep-amber text. The panel is as tall as the screen and scrolls by itself, under a bar (the page's trail, the Tra từ button, which opens the Dictionary as a dialog over the page, and the bell) that stays, ruled off by a hairline as wide as the page. A button at the top left of the panel (also Ctrl B) closes it entirely, with no icon rail, and opens it again; a cookie remembers the choice.
- **Tab bar (phones):** fixed to the bottom, clear of the safe-area inset.

### Brand Mark
The Flumii wordmark, 36px tall: the mascot's sleeping face with a speech bubble saying "Hi!", as in the app icon, beside the name in heavy, fully rounded strokes. The face and the Desk Amber bubble, with its pale yellow rim, are the same in both themes; the name is in the accent, so there is one file per theme: `public/logo-flumii.svg` in Desk Amber for light grounds and `public/logo-flumii-dark.svg` in Night Amber for dark ones. The full mascot, a sloth hatching from an egg and lifting the top of its shell, with a little bun beside it, is in `public/mascot.svg`. A second pose, `public/mascot-chao.svg`, leaves out the egg: the sloth sits awake, waves, wears teal headphones and holds an "Aa" flashcard, says "Flumii chào bạn!" in a yellow cloud lettered by hand, and moves a little (the wave, a blink, the bun breathing, its greeting bubble popping up) except under `prefers-reduced-motion`; it greets the Learner on the sign-in page, on a mist panel beside the form from `md` up; phones show the form alone.

### Introduction Page
`/gioi-thieu`, shown at `/` to a Visitor, is the one page that persuades rather than works, so it alone has large type, a drawn scene and the sloth throughout. The parts are in `apps/web/src/app/gioi-thieu`.
- **Scene:** flat hills, ferns and sky, by day in the light theme and by night in the dark one, closing at dusk; one sky runs behind the whole page. Its colors are its own and stay off every other page.
- **Sloth:** the sloth of `mascot-chao.svg` in parts, doing the work of each section: asleep between reviews, listening, writing, and with a flag and a blue pack at the top of the levels. Seen from the front, so what is on its back only shows at the edges.
- **Real parts:** examples are drawn with the app's own components and content, never as pictures of the app.
- **One action:** "Bắt đầu học miễn phí" and "Đăng nhập" are the only amber buttons, and both lead to signing in.
- **Motion:** small and in place, nothing on scroll, and none under `prefers-reduced-motion`.

## Do's and Don'ts

### Do:
- **Do** keep one amber action as the visual focus of each screen.
- **Do** separate surfaces with white-on-frost and a 1px ring or hairline.
- **Do** use the shadcn components in `apps/web/src/components/ui`, added through the shadcn CLI.
- **Do** write every visible word, aria-label and URL path in Vietnamese.
- **Do** keep loading skeletons still under `prefers-reduced-motion`.
- **Do** check a new screen in both themes.

### Don't:
- **Don't** add drop shadows.
- **Don't** use amber for decoration, headings or large background fills.
- **Don't** use font weights above 600 or a second typeface, except Bricolage Grotesque for the Word being learned and Google Sans Code for the sign-in code.
- **Don't** use native `<select>` or other unstyled form controls.
- **Don't** design against the chart tokens; they are unbranded defaults.
- **Don't** hard-code white, black or named Tailwind colors; they break in the dark theme. The drawings of the introduction page are the exception.
- **Don't** join facts with a middle dot "·" in on-screen text. Separate them by layout instead: a line of their own, a label under a figure, a vertical `Separator`, or a breadcrumb above a heading. Browser tab titles are the one exception.
