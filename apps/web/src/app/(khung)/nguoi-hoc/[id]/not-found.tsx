import Link from "next/link";
import { UserRoundX } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

/** A Profile for a Learner who does not exist. */
export default function ProfileNotFound() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <UserRoundX aria-hidden />
        </EmptyMedia>
        <EmptyTitle>Không tìm thấy người học</EmptyTitle>
        <EmptyDescription>Hồ sơ này không có hoặc đã bị xoá.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Về trang chủ
        </Link>
      </EmptyContent>
    </Empty>
  );
}
