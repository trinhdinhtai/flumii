import Link from "next/link";
import { Headphones } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

/** No published Dictation Lesson has this address: it may be hidden now. */
export default function DictationLessonNotFound() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Headphones aria-hidden />
        </EmptyMedia>
        <EmptyTitle>Không tìm thấy bài nghe</EmptyTitle>
        <EmptyDescription>Bài này không có hoặc không còn được đăng.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link href="/luyen-chinh-ta" className={buttonVariants()}>
          Về Luyện nghe
        </Link>
      </EmptyContent>
    </Empty>
  );
}
