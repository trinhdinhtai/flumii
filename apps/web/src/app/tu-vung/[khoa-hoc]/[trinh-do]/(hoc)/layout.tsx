import { cookies } from "next/headers";
import { Suspense } from "react";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { bandPath, levelLabel, levelOfSlug } from "@/app/tu-vung-labels";
import { DeckSidebar } from "@/app/tu-vung/deck-sidebar";
import { DECK_SIDEBAR_COOKIE } from "@/app/tu-vung/deck-sidebar-cookie";
import { levelDecks } from "@/app/tu-vung/level-decks";
import { DeckSidebarSkeleton } from "@/components/loading";

/**
 * Around the Learn Sessions of a level, the Deck sidebar: here rather than in
 * the page, so switching to another of the level's Decks loads the session
 * alone while the sidebar stays as it is.
 */
export default function LevelLearnLayout({
  children,
  params,
}: LayoutProps<"/tu-vung/[khoa-hoc]/[trinh-do]">) {
  return (
    <>
      {children}
      <Suspense fallback={<DeckSidebarSkeleton />}>
        <Sidebar params={params} />
      </Suspense>
    </>
  );
}

async function Sidebar({ params }: Pick<LayoutProps<"/tu-vung/[khoa-hoc]/[trinh-do]">, "params">) {
  const { "khoa-hoc": courseSlug, "trinh-do": levelParam } = await params;
  const { learner } = await requireLearner();
  const course = await core.getCourse(courseSlug);
  const level = course && levelOfSlug(course.levels, levelParam);
  if (!course || !level) return null;
  const [decks, jar] = await Promise.all([
    levelDecks(learner.id, { course: course.slug, level }),
    cookies(),
  ]);
  return (
    <DeckSidebar
      level={bandPath(course.slug, level)}
      levelName={levelLabel(course.levelScale, level)}
      decks={decks}
      // Shown unless the Learner put it away.
      defaultOpen={jar.get(DECK_SIDEBAR_COOKIE)?.value !== "dong"}
    />
  );
}
