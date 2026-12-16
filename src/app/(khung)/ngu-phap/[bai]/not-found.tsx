import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

/** A Grammar Lesson that is not there, or not published. */
export default function GrammarLessonNotFound() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchX />
        </EmptyMedia>
        <EmptyTitle>Không tìm thấy bài ngữ pháp</EmptyTitle>
        <EmptyDescription>Bài này không có hoặc chưa được đăng.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link href="/ngu-phap" className={buttonVariants({ variant: "outline" })}>
          Về Ngữ pháp
        </Link>
      </EmptyContent>
    </Empty>
  );
}
