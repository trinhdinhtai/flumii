import { Suspense } from "react";
import { bandPath, levelLabel } from "@/app/tu-vung-labels";
import { deckAt } from "@/app/tu-vung/deck-at";
import {
  BreadcrumbSkeleton,
  courseCrumb,
  VOCABULARY,
  PageBar,
  PageTrail,
} from "../../../../page-trail";

type Props = PageProps<"/tu-vung/[khoa-hoc]/[trinh-do]/[chu-de]">;

/** Từ vựng › the Course › the level › the Topic. */
export default function DeckBar({ params }: Props) {
  return (
    <PageBar>
      <Suspense fallback={<BreadcrumbSkeleton />}>
        <DeckTrail params={params} />
      </Suspense>
    </PageBar>
  );
}

async function DeckTrail({ params }: { params: Props["params"] }) {
  const { "khoa-hoc": course, "trinh-do": level, "chu-de": topic } = await params;
  // Cached for the request, so the page looks the Deck up once.
  const found = await deckAt(course, level, topic);
  // The page itself answers an unknown Deck with its not-found page.
  if (!found) return null;
  const { deck } = found;
  return (
    <PageTrail
      trail={[
        VOCABULARY,
        courseCrumb(found.course),
        {
          label: levelLabel(found.course.levelScale, deck.level),
          href: bandPath(found.course.slug, deck.level),
        },
        { label: deck.topic.name, href: `${bandPath(found.course.slug, deck.level)}/${topic}` },
      ]}
    />
  );
}
