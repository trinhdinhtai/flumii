/** What the grammar path is for, above it for Learners and Visitors alike. */
export function PathHeader() {
  return (
    <header className="flex max-w-2xl flex-col gap-3">
      <h1 className="text-3xl font-semibold tracking-tight text-balance">Ngữ pháp</h1>
      <p className="text-muted-foreground text-pretty">
        Mọi cấu trúc bạn sẽ gặp trong tiếng Anh thực tế, từ cơ bản đến nâng cao — có công thức, câu ví dụ và bài tập
        chấm ngay.
      </p>
    </header>
  );
}

/** In place of the path while no Grammar Lesson is published. */
export function EmptyPath() {
  return (
    <p className="rounded-2xl bg-card p-6 text-muted-foreground ring-1 ring-foreground/10">
      Chưa có bài ngữ pháp nào. Bài mới sẽ hiện ở đây khi được đăng.
    </p>
  );
}
