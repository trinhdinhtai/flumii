import { Suspense } from "react";
import { core } from "@/server/core";
import { BreadcrumbSkeleton, DICTATION, PageBar, PageTrail } from "../../page-trail";

type Props = PageProps<"/luyen-chinh-ta/[bo]">;

/** Luyện nghe › the Dictation Collection. */
export default function DictationCollectionBar({ params }: Props) {
  return (
    <PageBar>
      <Suspense fallback={<BreadcrumbSkeleton />}>
        <CollectionTrail params={params} />
      </Suspense>
    </PageBar>
  );
}

async function CollectionTrail({ params }: { params: Props["params"] }) {
  const collection = await core.dictationCollection((await params).bo);
  // The page itself answers an unknown Collection with its not-found page.
  if (!collection) return null;
  return (
    <PageTrail
      trail={[DICTATION, { label: collection.name, href: `/luyen-chinh-ta/${collection.slug}` }]}
    />
  );
}
