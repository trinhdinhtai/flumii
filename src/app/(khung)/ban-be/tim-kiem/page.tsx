import { redirect } from "next/navigation";

type Props = PageProps<"/ban-be/tim-kiem">;

/** The old Tìm bạn tab: searching now happens on the Bạn bè tab. */
export default async function FindFriendsPage({ searchParams }: Props) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim();
  redirect(query ? `/ban-be?q=${encodeURIComponent(query)}` : "/ban-be");
}
