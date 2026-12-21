import { exampleParts } from "@flumii/core/grammar-text";
import { BoldText } from "@/components/bold-text";

/** How Learners will see `english`, or a hint when its `**` marks are not paired. */
export function BoldPreview({ english }: { english: string }) {
  if (!english.includes("**")) return null;
  const parts = exampleParts(english);
  if (!parts) {
    return <p className="text-xs text-destructive">Dấu ** chưa đóng: cần ** ở cả đầu và cuối phần tô đậm.</p>;
  }
  return (
    <p className="text-sm text-muted-foreground">
      Người học thấy: <BoldText parts={parts} />
    </p>
  );
}
