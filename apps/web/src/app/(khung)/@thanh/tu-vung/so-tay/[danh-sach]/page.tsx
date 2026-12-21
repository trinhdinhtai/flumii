import { Suspense } from "react";
import { requireLearner } from "@/server/session";
import { wordListOf } from "@/app/tu-vung/word-list-of";
import { wordListPath } from "@/app/tu-vung-labels";
import {
  BreadcrumbSkeleton,
  MY_LISTS,
  VOCABULARY,
  PageBar,
  PageTrail,
} from "../../../page-trail";

type Props = PageProps<"/tu-vung/so-tay/[danh-sach]">;

/** Từ vựng › Sổ tay từ vựng › the list. */
export default function WordListBar({ params }: Props) {
  return (
    <PageBar>
      <Suspense fallback={<BreadcrumbSkeleton />}>
        <WordListTrail params={params} />
      </Suspense>
    </PageBar>
  );
}

async function WordListTrail({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const list = await wordListOf(learner.id, (await params)["danh-sach"]);
  // The page itself answers a list that is not the Learner's with its not-found page.
  if (!list) return null;
  return (
    <PageTrail
      trail={[VOCABULARY, MY_LISTS, { label: list.name, href: wordListPath(list) }]}
    />
  );
}
