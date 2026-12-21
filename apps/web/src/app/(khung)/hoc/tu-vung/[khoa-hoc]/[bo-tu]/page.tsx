import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { core } from "@/server/core";
import { deckPath } from "@/app/tu-vung-labels";

type Props = PageProps<"/hoc/tu-vung/[khoa-hoc]/[bo-tu]">;

/**
 * A Deck's page from before Từ vựng moved to /tu-vung, named by the Deck's
 * slug: sends the Learner on to the Deck's page there.
 */
export default function OldDeckPage({ params }: Props) {
  return (
    <Suspense>
      <SendOn params={params} />
    </Suspense>
  );
}

async function SendOn({ params }: { params: Props["params"] }): Promise<null> {
  const { "bo-tu": slug } = await params;
  const deck = await core.getCuratedDeck(slug);
  if (!deck) notFound();
  permanentRedirect(deckPath(deck));
}
