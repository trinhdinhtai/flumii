import Link from "next/link";
import { Headphones } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

/** No Dictation Collection has this address. */
export default function DictationCollectionNotFound() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Headphones aria-hidden />
        </EmptyMedia>
        <EmptyTitle>Không tìm thấy bộ bài nghe</EmptyTitle>
        <EmptyDescription>Bộ này không có hoặc đã bị xoá.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link href="/luyen-chinh-ta" className={buttonVariants()}>
          Về Luyện nghe
        </Link>
      </EmptyContent>
    </Empty>
  );
}
